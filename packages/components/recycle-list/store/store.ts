import { reactive, toRaw } from 'vue';
import { hasOwn } from '@deot/helper-utils';
import { props } from '../recycle-list-props';
import type { Props } from '../recycle-list-props';
import { BaseWatcher } from './base-watcher';
import { Layout } from './layout';
import { Position } from './position';
import { Local } from './local';
import { Nodes } from './nodes';
import { Scroll } from './scroll';
import { createRowKeyGetter } from '../../_internal/row-key';
import type { ListMotion } from '../../transition/hooks/use-list-motion';

/**
 * 被 store 接管的 props：共享同一 Store 的多个实例以 store.props 为准，而非各自的组件 props
 */
export const STORE_PROP_KEYS = [
	'primaryKey', 'batchCount', 'bufferCount', 'estimateSize', 'inverted', 'columns', 'gap', 'getSpan', 'loadData'
] as const;

/**
 * 按组件 props 定义生成带默认值的响应式 store.props
 * @returns 响应式 props
 */
const createStoreProps = () => {
	return STORE_PROP_KEYS.reduce((pre, key) => {
		const definition: any = props[key];
		// 非函数类型的函数默认值是工厂，需要执行；Function 类型的默认值就是函数本身
		pre[key] = definition.type !== Function && typeof definition.default === 'function'
			? definition.default()
			: (definition.type ? definition.default : undefined);
		return pre;
	}, reactive({} as Record<string, any>)) as Props;
};

/**
 * 响应归一化为 { data, finished }：裸数组视为 { data }；
 * 未显式给 finished 时按内容推断，空页（data.length 为 0）才结束
 * @param response loadData 的返回值
 * @returns 归一化后的响应；无效响应原样返回
 */
export const normalizeResponse = (response: any) => {
	if (Array.isArray(response)) {
		response = { data: response };
	}
	if (response && response.data && typeof response.finished === 'undefined') {
		response = { ...response, finished: !(response.data.length > 0) };
	}
	return response;
};

/**
 * RecycleList 的数据与布局中枢；可在多个实例间共享（props.store）
 *
 * - local：本地数据源与模拟分页
 * - nodes：节点池（创建 / 复用 / 回收）
 * - layout：增量重排
 * - position：列索引与可见范围
 * - scroll：多实例滚动联动
 */
export class Store extends BaseWatcher {
	/**
	 * 每页远程请求的 Promise 栈，长度即已发起次数
	 */
	promiseStack: Promise<any>[] = [];
	/**
	 * 失败的那次请求（isError）是否为静默刷新：重试时仍按刷新处理，旧内容保留到新数据到达
	 */
	isRefreshFailed = false;
	layout = new Layout(this);
	position = new Position(this);
	local = new Local(this);
	nodes = new Nodes(this);
	scroll = new Scroll();
	/**
	 * 使用这个 store 的各个列表的动画（animated）
	 */
	motions = new Set<ListMotion>();
	/**
	 * 使用这个 store 的各个列表：重排前记下锚点，返回值在重排后补偿自己的滚动位置（见 useAnchor）
	 */
	anchors = new Set<(type: 'change' | 'resize') => () => void>();

	props = createStoreProps();

	/**
	 * 逐行循环里读取用：每次 toRaw 也要经过一次代理
	 */
	rawProps = toRaw(this.props);
	rawStates = toRaw(this.states);

	constructor(options: Partial<Props>) {
		super();
		// 只取被 store 接管的属性：组件直接传入整份 props 时其中含 data，深度合并会把每条数据拷贝进响应式的 store.props。
		// 与原先的 merge 一致，值为 undefined 的键不覆盖默认值
		STORE_PROP_KEYS.forEach((key) => {
			const value = options[key];
			value !== undefined && ((this.props as any)[key] = value);
		});
	}

	/**
	 * 绑定本地数据源并重建已构建区间的节点
	 *
	 * 先更新 local 游标，再按 builtBase / buildCount 重建节点池
	 * @param data 外部 data 数组
	 * @returns 是否发生了变更（同引用返回 false）
	 */
	setData(data: any[]): boolean {
		const { originalData } = this.local;
		// 清空后换上的可能是另一种内容：重新实测
		!data.length && this.nodes.resample([]);
		if (!this.local.setData(data)) return false;
		const isAligned = this.nodes.isAligned();
		let isAnimated = false;
		// 清空、刷新、加载中追加的数据不播放
		if (!data.length || this.states.isSilentRefresh) {
			this.motions.forEach(motion => motion.stop());
		} else if (!isAligned || !this.states.isLoading) {
			this.motions.forEach(motion => motion.capture(originalData) && (isAnimated = true));
		}
		isAligned ? this.nodes.extend() : this.nodes.rebuild(isAnimated ? originalData : undefined);
		// 沿用尺寸的节点跟着数据项换了位置：立即按已知尺寸重排，等待新项测量期间它们也在正确的位置上
		this.layout.refresh();
		return true;
	}

	/**
	 * 重排，各个列表的画面保持不动
	 * @param type 增删了行，还是只有尺寸变了
	 * @param update 改变布局的操作（同步），返回是否有变化；不传时按现有的尺寸重排
	 * @returns update 的返回值
	 */
	relayout(type: 'change' | 'resize', update: () => boolean | void = () => this.layout.refresh()) {
		const restores = [...this.anchors].map(capture => capture(type));
		const result = update();
		restores.forEach(restore => restore());
		return result;
	}

	/**
	 * 取数据项标识的函数，见 createRowKeyGetter
	 * @returns 取标识的函数
	 */
	get getKey() {
		return createRowKeyGetter(this.rawProps.primaryKey);
	}

	/**
	 * 同步被 store 接管的属性；只覆盖传入的键
	 *
	 * 组件自建 store 时由组件属性驱动；共享 store 时以 store.props 为准，由使用方直接改。
	 * 传入的键即使值为 undefined 也会写入：estimateSize 没有默认值，撤掉时要能回到默认的预估方式
	 * @param next 待同步的属性
	 */
	syncProps(next: Partial<Props>) {
		STORE_PROP_KEYS.forEach((key) => {
			if (hasOwn(next, key) && this.props[key] !== next[key]) {
				(this.props as any)[key] = next[key];
			}
		});
	}

	/**
	 * 拉取下一页远程数据，数据写入 originalData
	 *
	 * loadData 入参为 { page, loaded }：page 为第 N 次请求(从 1 开始)；loaded 为已加载总条数(可作偏移)。
	 * 请求失败时错误原样抛出，页码退回，重试仍是同一页
	 * @param onBeforeCommit 存在说明是静默刷新，从头写入；响应到达后、写入 states/originalData 之前调用，用于清空旧列表；原参数名 onBeforeResponse
	 * @returns 响应及数据写入的区间 [start, end)；请求期间列表被重置（reset）时为 null，响应作废
	 */
	async fetchPage(onBeforeCommit?: () => unknown) {
		const { promiseStack } = this;
		const page = promiseStack.length + 1;
		const start = onBeforeCommit ? 0 : this.local.originalData.length;
		this.states.loadings.push('pending');

		let response: any;
		try {
			const promiseFetch = this.props.loadData({ page, loaded: start });
			promiseStack.push(promiseFetch);
			response = normalizeResponse(await promiseFetch);
		} catch (e) {
			if (promiseStack === this.promiseStack) {
				promiseStack.length = page - 1;
				this.states.loadings.pop();
				this.states.isSilentRefresh = false;
				this.states.isError = true;
				this.isRefreshFailed = !!onBeforeCommit;
			}
			throw e;
		}
		if (promiseStack !== this.promiseStack) return null;

		onBeforeCommit && onBeforeCommit();
		this.states.isSilentRefresh = false;
		this.states.loadings.pop();
		if (response && response.data) {
			this.local.write(start, response.data);
		}
		return { page, response, start, end: start + (response?.data?.length || 0) };
	}

	/**
	 * 回收没有数据落地的占位并重排；inverted 的占位在头部，收回后滚动位置随之退回
	 * @returns 是否有占位被回收
	 */
	trim() {
		return this.relayout('change', () => {
			if (!this.nodes.trimPlaceholders()) return false;
			this.layout.refresh();
			return true;
		});
	}

	/**
	 * 终止加载，回收无效占位
	 */
	stop() {
		this.states.isEnd = true;
		this.trim();
	}

	/**
	 * 重置加载状态与数据栈
	 * @param silent 静默刷新：旧数据保留到新数据到达（见 fetchPage 的 onBeforeCommit），失败时仍可用
	 */
	reset(silent = false) {
		this.states.isEnd = false;
		this.states.isError = false;
		this.states.isSilentRefresh = silent;
		this.states.loadings = [];
		!silent && this.local.clear();
		this.promiseStack = [];
	}

	/**
	 * 清空列表内容
	 */
	clear() {
		this.setData([]);
		this.states.loaded = 0;
		this.states.contentMaxSize = 0;
		this.states.firstItemIndex = 0;
		this.states.lastItemIndex = 0;
	}
}
