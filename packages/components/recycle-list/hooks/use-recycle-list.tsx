/** @jsxImportSource vue */

import {
	ref,
	computed,
	onMounted,
	onBeforeMount,
	onBeforeUnmount,
	nextTick,
	watch,
	Fragment,
	getCurrentInstance,
	shallowRef
} from 'vue';
import type { SetupContext, VNode, SlotsType } from 'vue';
import { throttle } from '@deot/helper-utils';
import { Resize } from '@deot/helper-resize';
import { Interrupter } from '@deot/helper-scheduler';
import { useRem } from '@deot/vc-hooks';
import type { Props } from '../recycle-list-props';
import { Defer } from '../../defer';
import { Customer } from '../../customer';
import { Scroller as DesktopScroller } from '../../scroller';
import type { MScroller } from '../../scroller/mobile/scroller';
import { ScrollState } from '../scroll-state';
import { Container } from '../container';
import { useListMotion } from '../../transition/hooks/use-list-motion';
import { useAlignment } from './use-alignment';
import { useDirectionKeys } from './use-direction-keys';
import { useMeasure } from './use-measure';
import { useRenderer } from './use-renderer';
import { useScrollLeaf } from './use-scroll-leaf';
import { useScrollLock } from './use-scroll-lock';
import { useLoadEmitter, useLoadState } from './use-load-state';
import { Store } from '../store';
import type { RecycleListItemNodeRaw } from '../store';
import { Viewport } from '../viewport';
import { Measuring } from '../../measuring';
import { getPortalElement } from '../../portal/utils';
import { VcInstance } from '../../vc';
import { useHydrating } from '../../vc/hydration';
import { defineEvents } from '../../vc/events';
import type { ScrollerScrollEvent } from '../../scroller/types';
import type { RecycleListLoadState } from '../store/base-watcher';

export type Slots = SlotsType<{
	default?: (e: { row: any; index: number }) => any;
	placeholder?: (e: { mobile: boolean }) => any;
	loading?: (e: { mobile: boolean }) => any;
	complete?: (e: { mobile: boolean }) => any;
	empty?: (e: { mobile: boolean }) => any;
	error?: (e: { mobile: boolean; retry: () => void }) => any;
	header?: () => any;
	footer?: () => any;
}>;

interface Events {
	'scroll': [e: ScrollerScrollEvent];
	'row-resize': [rows: { size: number; index: number }[]];
	'load-change': [state: RecycleListLoadState];
}

export const emits = defineEvents<Events>({ 'scroll': null, 'row-resize': null, 'load-change': null });

// useRem 在服务端的读数（375 宽）
const SERVER_REM = 0.5;

export interface ScrollToIndexOptions {
	offset?: number;
	align?: 'start' | 'center' | 'nearest';
	ifNeeded?: boolean;
}

export type RecycleListOptions = {
	// 移动端（MRecycleList）：根节点加标记类 vcm-recycle-list，尺寸由 mobile/style.scss 覆盖局部变量；
	// gap / estimateSize 的数字为 750 稿长度（随 --vc-rem 换算成 px），render* 的参数 mobile 为 true
	mobile?: boolean;
	// 内部的滚动容器，MRecycleList 传入 MScroller（桌面端入口不引入移动端代码）
	Scroller?: typeof DesktopScroller | typeof MScroller;
};

/**
 * 虚拟列表的全部状态与渲染，RecycleList / MRecycleList 共用
 * @param props ~
 * @param context ~
 * @param options ~
 * @param options.mobile 见 RecycleListOptions
 * @param options.Scroller 见 RecycleListOptions
 * @returns 渲染函数
 */
export const useRecycleList = (
	props: Props,
	context: SetupContext<typeof emits, Slots>,
	{ mobile = false, Scroller = DesktopScroller }: RecycleListOptions = {}
) => {
	const { slots, expose, emit } = context;

	const instance = getCurrentInstance()!;
	const store = props.store || new Store(props);
	// 移动端的 gap / estimateSize 是 750 稿长度：store 按 unit（1 个单位的 px）换算
	const rem = mobile ? useRem({ element: getPortalElement() }) : undefined;
	// 列间距在首次渲染时就写进样式：水合时先用服务端的读数（375 宽），挂载后再按实际宽度换算
	const isHydrating = useHydrating();
	const getUnit = () => (isHydrating.value ? SERVER_REM : rem!.value);
	rem && (store.states.unit = getUnit());
	const K = useDirectionKeys();
	const isMounted = ref(false);

	// ---------------------------------------------------------------------
	// 元素引用
	// ---------------------------------------------------------------------
	const scroller = shallowRef();
	const content = shallowRef();
	const wrapper = computed(() => scroller.value?.wrapper);
	const getRoot = () => instance.vnode.el as HTMLElement | undefined;

	// ---------------------------------------------------------------------
	// 渲染与测量
	// ---------------------------------------------------------------------

	// 加载状态：lazyTail、ScrollState、load-change 共用
	const loadState = useLoadState(props, store);

	const { renderer, hasPlaceholder, renderEdgeSlot } = useRenderer(props, slots, store, loadState);
	const { placeholder, visibleEls, observeRow, unobserveRow, trackPooled, isPooled, measure, remeasureVisible } = useMeasure(
		store,
		K,
		hasPlaceholder,
		node => handleRowResize(node)
	);

	// 默认原生滚动；需要虚拟内容与滚动位置在同一帧更新时由调用方传 wheel（Table 即如此）
	// fill=false 时主轴交给外部承载者：内部 wrapper 沿主轴随内容展开，不能再被 scrollerOptions 限高/限宽
	const resolvedScrollerOptions = computed(() => {
		const options: any = props.scrollerOptions || {};
		if (props.fill) return options;
		const mainStyle = props.vertical
			? { height: 'auto', maxHeight: 'none' }
			: { width: 'max-content' };
		return {
			...options,
			...(props.vertical ? { height: '', maxHeight: '' } : {}),
			wrapperStyle: [options.wrapperStyle, mainStyle]
		};
	});

	// ---------------------------------------------------------------------
	// 动画（animated）
	// ---------------------------------------------------------------------

	// 行的元素；行里标了 data-motion-part 的一块（如表格行的展开内容）与同级的其他元素各自动画
	const getMotionEls = (el: HTMLElement) => (
		el.lastElementChild?.hasAttribute('data-motion-part') ? [...el.children] as HTMLElement[] : [el]
	);
	const motion = useListMotion({
		isEnabled: () => props.animated ?? VcInstance.options.RecycleList?.animated ?? false,
		isVertical: () => props.vertical,
		getContainer: () => content.value,
		getItems: () => [...visibleEls]
			.sort(([a], [b]) => a.raw.index - b.raw.index)
			.map(([node, el]) => ({ row: node.raw.data, els: getMotionEls(el) })),
		getList: () => store.local.originalData,
		getPrimaryKey: () => store.props.primaryKey,
		// 高度由内容撑开（fill=false）或只由 max-height 限制时，行变少滚动容器跟着变矮
		getFrame: () => (props.vertical ? wrapper.value : undefined)
	});
	// 重排之前并入正在进行的动画，重排并渲染之后播放；共用 store 的各个列表一起
	const followMotion = () => store.motions.forEach(item => item.follow());
	const settleMotion = () => store.motions.forEach(item => item.settle());

	// ---------------------------------------------------------------------
	// 滚动源：fill=true 为内部 Scroller，fill=false 为外部承载者
	// ---------------------------------------------------------------------

	// 最近一次有效的视口尺寸；元素被隐藏（clientSize 读到 0）时作为兜底
	let lastClientSize = 0;
	const viewport = new Viewport(
		{
			root: getRoot,
			wrapper: () => wrapper.value,
			content: () => content.value,
			contentSize: () => store.states.contentMaxSize,
			fallbackClientSize: () => lastClientSize
		},
		{
			onScroll: () => handleExternalScroll(),
			onResize: () => handleViewportResize(),
			onShift: () => handleViewportShift(),
			onDisplace: delta => handleDisplace(delta),
			onShow: () => handleViewportShow()
		},
		K
	);

	// 程序化滚动期间屏蔽滚动处理，避免误触发 loadData / 广播
	const { isLocked, isRunning, lock, unlock } = useScrollLock();

	const hasRealNodes = () => store.nodes.real.size > 0;

	// ---------------------------------------------------------------------
	// 可见范围
	// ---------------------------------------------------------------------
	/**
	 * 按视口位置刷新可见范围
	 * @param isLayout 布局完成或绑定视口时为 true：此时只有骨架占位就全部展示，骨架撑起首屏；之后的滚动仍按视口裁剪
	 */
	const setVisibleItemRange = (isLayout = false) => {
		const { length } = store.states.rebuildData;
		if (isLayout && length && !hasRealNodes()) {
			store.states.firstItemIndex = 0;
			store.states.lastItemIndex = length - 1;
			return;
		}
		const state = viewport.state();
		if (!state) return;
		const overscan = Math.max(0, props.overscan);
		// 换算到 content 坐标系（item.position 的原点）
		store.position.updateVisibleRange(
			state.viewportStart - state.contentStart - overscan,
			state.viewportEnd - state.contentStart + overscan
		);
	};

	/**
	 * 几何缓存失效后重算可见范围
	 * @param settle 外部滚动源下额外等一次 patch 再算：本 tick 内 DOM 尺寸可能还没更新
	 */
	const syncVisibleRange = async (settle = false) => {
		viewport.invalidate();
		setVisibleItemRange();
		if (!settle || !viewport.deferred) return;
		const rebound = viewport.mark();
		await nextTick();
		// 期间卸载、切回 fill 或重新绑定了滚动源，则放弃这次补算
		if (!isMounted.value || props.fill || rebound()) return;
		viewport.invalidate();
		setVisibleItemRange();
	};

	// 是否滚动到接近触发加载的边缘（inverted 为列表头部，否则为尾部）
	const isNearLoadEdge = () => {
		const state = viewport.state();
		if (!state) return false;
		const { threshold } = props;
		// 外部滚动源里列表只是页面的一段：视口尚未与列表相交时不加载
		if (!viewport.intersects(state, threshold)) return false;
		if (store.props.inverted) {
			return state.viewportStart - threshold <= state.listStart;
		}
		// 距尾部阈值线的剩余距离；两种滚动源的边界判定松紧不同
		const remain = state.listEnd - threshold - state.viewportEnd;
		return viewport.reachedEnd(remain);
	};

	// 内容是否不足一屏：不足时无法通过滚动触发加载，需要主动继续
	const isContentUnderfilled = () => {
		const size = viewport.fillSize;
		return store.states.contentMaxSize > 0
			&& store.states.contentMaxSize <= size;
	};

	/**
	 * 一批加载完成时视口是否仍停在加载边缘
	 *
	 * 例如请求返回前已滚到底，或骨架被等高内容替换后位置不变：此后不会再有滚动事件触发加载，需要主动续载。
	 * 列表不可见时（wrapper 尺寸为 0）不续载：此时几何全为 0，贴边判断恒为真，会在后台把数据一次拉完；
	 * 不用 viewport.clientSize 判断可见性，因为内部滚动源读到 0 时会回退到上一次的有效尺寸
	 * @returns 是否仍停在加载边缘
	 */
	const isStillAtLoadEdge = () => {
		const el = wrapper.value;
		return !!el
			&& el.offsetWidth > 0
			&& el.offsetHeight > 0
			&& store.states.contentMaxSize > 0
			&& isNearLoadEdge();
	};

	// ---------------------------------------------------------------------
	// 滚动
	// ---------------------------------------------------------------------
	// 定位之后保持：scrollToIndex 保持一小段时间，inverted 停在末端时一直跟随
	const alignment = useAlignment({ store, viewport, keys: K, onAlign: () => setVisibleItemRange() });

	/**
	 * 写入滚动位置
	 * @param options 数字视为主轴位置；对象为 { x, y }，缺省轴归零
	 * @param force 外部滚动源：相同值也写入
	 */
	const writeScroll = (options: any, force?: boolean) => {
		const target = { x: 0, y: 0 };
		if (typeof options === 'number') {
			target[K.axis] = options;
		} else if (typeof options === 'object') {
			Object.assign(target, options);
		}

		if (!wrapper.value) return;

		// Scroller 写入后立即通知：先记下位置
		viewport.markWritten({ main: target[K.axis], cross: target[K.crossAxis] });
		if (!viewport.external) {
			// 只由 Scroller 写入：先直接写位置，它认不出随后的 scroll 事件是自己引起的，会重复通知
			scroller.value.scrollTo(target);
			return;
		}

		// 外部滚动源：交叉轴仍在内部 wrapper 上，主轴交给承载者
		viewport.scrollTo(target[K.axis], force);
		scroller.value.scrollTo({ [K.crossAxis]: target[K.crossAxis] });
	};

	// 共用 store 的列表之间的滚动联动；对外的滚动方法先让本列表成为活动列表
	const { activate, isFollowing } = useScrollLeaf({
		store,
		viewport,
		scrollTo: (position) => {
			alignment.release();
			writeScroll(position);
			alignment.pinIfAtEnd();
		}
	});

	/**
	 * 滚动到指定位置；参数见 writeScroll
	 * @param options ~
	 * @param force ~
	 */
	const scrollTo = (options: any, force?: boolean) => {
		activate();
		alignment.release();
		writeScroll(options, force);
		alignment.pinIfAtEnd();
	};

	/**
	 * 把第 index 项按 align 定位到视口（scrollToIndex 的定位部分）
	 * @param index 数据索引，与默认插槽的 index 相同（inverted 下不是 rebuildData 的下标）
	 * @param align ~
	 * @param offset ~
	 * @param ifNeeded 已完整可见时不动（nearest 始终如此）
	 * @returns 是否定位了
	 */
	const alignToIndex = (index: number, align: ScrollToIndexOptions['align'], offset: number, ifNeeded: boolean) => {
		const raw = store.nodes.get(index)?.raw;
		if (!raw || !(raw.position >= 0)) return false;
		const state = viewport.state();
		if (!state) return false;
		// position 以 content 为原点，换算成滚动坐标：content 之前可能有 header、加载状态，或外部容器的前置内容
		const start = state.contentStart + raw.position;
		const end = start + raw.size;
		const isBelowStart = start >= state.viewportStart;
		if ((ifNeeded || align === 'nearest') && isBelowStart && end <= state.viewportEnd) return false;
		let target = start;
		if (raw.size <= state.clientSize) {
			align === 'nearest' && isBelowStart && (target = end - state.clientSize);
			align === 'center' && (target = Math.max(0, start - (state.clientSize - raw.size) / 2));
		}
		// 交叉轴保持原位（如表格横向滚动后定位某一行，不把横向滚动拉回开头）
		writeScroll({ [K.axis]: target + offset, [K.crossAxis]: viewport.crossOffset });
		return true;
	};

	/**
	 * 滚动到第 index 项；交叉轴保持原位
	 * @param index 数据索引，与默认插槽的 index 相同
	 * @param options 数字视为 offset；对象：
	 * 	- offset：额外偏移，加在滚动目标上
	 * 	- align：start（默认）置顶；center 居中（比视口大时置顶）；nearest 贴近离得近的一边（比视口大时置顶）
	 * 	- ifNeeded：已完整可见时不动（主轴与交叉轴都不动）；nearest 始终如此
	 */
	const scrollToIndex = (index: number, options: number | ScrollToIndexOptions = 0) => {
		activate();
		const { offset = 0, align = 'start', ifNeeded = false } = typeof options === 'number' ? { offset: options } : options;
		if (!alignToIndex(index, align, offset, ifNeeded)) return;
		alignment.hold(() => alignToIndex(index, align, offset, false));
		alignment.pinIfAtEnd();
	};

	// ---------------------------------------------------------------------
	// 布局
	// ---------------------------------------------------------------------

	// 进行中的 layoutRange 数量：会并发（例如分批构建期间替换数据），归零才算全部结束
	let runningLayouts = 0;
	const layoutInterrupter = Interrupter.of();
	const waitForLayouts = async () => {
		while (runningLayouts > 0) {
			await layoutInterrupter;
		}
	};

	/**
	 * 隐藏池每渲染完一片就放行一次等待中的测量
	 *
	 * 待测集合每次变化 Defer 都会重新渲染一轮（once=false），因此用 next 反复放行；
	 * progress 与 complete 接同一个处理：整轮没有任何分片可提交时只有 complete，不能漏掉放行
	 */
	const deferInterrupter = Interrupter.of();
	const handlePoolRendered = () => deferInterrupter.next();

	/**
	 * 隐藏池的数据：一波构建里只增不减，没有待测节点时整批清空
	 *
	 * 待测集合是「尚未测量」的节点，测完一批它就少掉一截前缀；直接拿它当池的数据，
	 * Defer 已渲染的前缀会整体作废，还在排队的下一批被卸载后又重新渲染一遍。
	 * 改成追加后，已测量的节点留在池里直到这一波结束，下一批始终是已渲染前缀的延续
	 */
	let poolNodes: RecycleListItemNodeRaw[] = [];
	const poolData = computed(() => {
		const pending = store.states.preData;
		if (!pending.length) {
			poolNodes = poolNodes.length ? [] : poolNodes;
			return poolNodes;
		}
		const known = new Set(poolNodes);
		const added = pending.filter(node => !known.has(node));
		if (added.length) poolNodes = poolNodes.concat(added);
		return poolNodes;
	});

	/**
	 * 所有并发布局结束时按当时的实际状态写入构建进度：重排期间保持原值，数据整体替换时尾部不会闪；
	 * 挂载时首批与下一批并发构建，先结束的一批不能把另一批还没测量的节点算进来
	 */
	const commitBuildState = () => {
		if (runningLayouts > 0) return;
		store.states.isBuilt = !store.local.hasMore;
		store.states.loaded = store.nodes.real.size;
	};

	/**
	 * 构建 [start, end) 区间的节点，测量后重排并刷新可见范围
	 * @param start 区间起点（含）
	 * @param end 区间终点（不含）
	 * @param options 构建选项，透传给 nodes.build
	 * @param options.reversed inverted 本地翻页时逆序补建更早的数据
	 * @param options.force 已测量的节点也重新构建，用于整体重测
	 * @param options.keep force 时仍然跳过的节点（正在渲染的行）
	 */
	const layoutRange = async (
		start: number,
		end: number,
		options: { reversed?: boolean; force?: boolean; keep?: Set<RecycleListItemNodeRaw> } = {}
	) => {
		if (start === end) {
			commitBuildState();
			syncVisibleRange();
			return;
		}
		// 还没有内容：inverted 从末端开始展示
		store.states.contentMaxSize === 0 && alignment.pin();
		runningLayouts++;
		const nodes = store.nodes.build(start, end, options);
		// 只等自己这批节点进隐藏池：并发构建（挂载时的首批与懒构建的下一批）不该互相拖住，
		// 谁的节点先进池谁先排版。尺寸一直读到 0 的节点已经在池里，条件为假不会空等；
		// 骨架占位不进待测集合，同样不必等
		while (nodes.some(node => store.nodes.pending.has(node) && !isPooled(node))) {
			await deferInterrupter;
		}
		await nextTick();
		const measured = nodes
			.map(measure)
			.filter(Boolean) as RecycleListItemNodeRaw[];
		measured.length > 0 && followMotion();
		store.layout.refresh();

		// 外部滚动源的边界依赖真实 DOM 尺寸，等 patch 完成后再量
		await viewport.settle();
		viewport.invalidate();

		// fill 刚变、还没换成对应的滚动源时不写
		props.fill !== viewport.external && alignment.realignEnd();
		setVisibleItemRange(true);
		settleMotion();
		measured.length > 0 && emit(
			'row-resize',
			measured.map(node => ({ size: node.raw.size, index: node.raw.index }))
		);

		// 仍有并发的布局时不写入进度、不放行等待者
		if (--runningLayouts > 0) return;
		commitBuildState();
		layoutInterrupter.next();
	};

	/**
	 * 整体重新测量已构建的节点并重排
	 *
	 * 正在渲染的行保留几何、按 DOM 重测（不进隐藏池，画面不空）；其余已构建的行清空后在隐藏池分片重测，
	 * 包括渲染着但还没有尺寸的（在隐藏的容器里打开，量到的都是 0）
	 */
	const refreshLayout = async () => {
		viewport.invalidate();
		const rendered = new Set(store.states.data.flat().filter(node => node.raw.size));
		const [start, end] = store.local.builtRange;
		await layoutRange(start, end, { force: true, keep: rendered });
		rendered.forEach(handleRowResize);
	};

	/**
	 * 构建加载方向末端的一批：骨架、远程的一页、本地数据的下一批
	 *
	 * inverted 下内容向上撑开：构建期间锁定滚动，结束后补偿滚动距离，视口保持不跳动；贴住末端时在 layoutRange 里已经贴好
	 * @param start 区间起点
	 * @param end 区间终点
	 * @param options 构建选项
	 * @param options.reversed 逆序补建
	 */
	const layoutPage = async (start: number, end: number, options?: { reversed?: boolean }) => {
		if (!store.props.inverted) {
			await layoutRange(start, end);
			return;
		}
		lock();
		const originalSize = store.states.contentMaxSize;
		const originalState = viewport.state();
		await layoutRange(start, end, options);
		const state = viewport.state();
		// 外部滚动源下隐藏过则没有可比的位置，不动承载者
		if (!alignment.isPinned() && state && originalState) {
			// 外部滚动源还要叠加 content 起点的平移
			const shift = viewport.external ? state.contentStart - originalState.contentStart : 0;
			viewport.scrollTo(Math.max(0, viewport.offset + store.states.contentMaxSize - originalSize + shift));
		}
		setVisibleItemRange();
		unlock();
	};

	// ---------------------------------------------------------------------
	// 数据加载
	// ---------------------------------------------------------------------

	// 本地数据(data)懒构建下一批：每批凑满 batchCount 个需要测量的项，有预估尺寸的项不占批次
	let isBuildingLocal = false;
	const buildLocalPage = async () => {
		if (isBuildingLocal || !store.local.hasMore) return false;
		isBuildingLocal = true;
		const { start, end, reversed } = store.local.consumePage()!;
		await layoutPage(start, end, { reversed });
		isBuildingLocal = false;
		return true;
	};

	const stopScroll = () => {
		store.stop();
		syncVisibleRange(true);
	};

	// 请求期间先渲染一批骨架占位
	const allocatePlaceholders = async () => {
		const { start, end } = store.nodes.allocatePlaceholders();
		await layoutPage(start, end);
	};

	// 回收没有数据落地的骨架占位
	const discardPlaceholders = async () => {
		if (!store.nodes.trimPlaceholders()) return;
		store.layout.refresh();
		await syncVisibleRange(true);
	};

	/**
	 * 请求失败：收回为它预分配的骨架；inverted 的骨架在头部，收回后滚动位置随之退回
	 * @returns 收回完成
	 */
	const handleLoadError = async () => {
		if (!store.props.inverted) return discardPlaceholders();
		const { contentMaxSize } = store.states;
		const { offset } = viewport;
		lock();
		await discardPlaceholders();
		viewport.scrollTo(Math.max(0, offset - (contentMaxSize - store.states.contentMaxSize)));
		unlock();
	};

	/**
	 * 记录当前的加载流程，用于在等待之后判断列表是否已被重置（reset 会换掉 promiseStack）
	 * @returns 是否已被重置
	 */
	const trackReset = () => {
		const { promiseStack } = store;
		return () => store.promiseStack !== promiseStack;
	};

	/**
	 * 请求并落地一页
	 * @param onBeforeCommit 见 loadData
	 * @returns 是否可以继续加载；列表在此期间被重置时为 false，由新的流程负责
	 */
	const loadRemoteData = async (onBeforeCommit?: () => unknown) => {
		const isStale = trackReset();
		let result: Awaited<ReturnType<typeof store.fetchPage>>;
		try {
			result = await store.fetchPage(onBeforeCommit);
		} catch (e) {
			!isStale() && await handleLoadError();
			throw e;
		}
		if (!result) return false;

		// loadData 里可能直接改了外部的 data（如 Table 自己追加行）：等它进入列表并排好版，
		// 否则下面按旧的内容尺寸判断，会多请求一页，或在不足一屏时停住
		await nextTick();
		await waitForLayouts();
		if (isStale()) return false;

		const { response, start, end } = result;
		if (!response || !response.data) {
			stopScroll();
			return false;
		}
		await layoutPage(start, end);

		// 响应条数少于预分配的占位时，回收多余骨架，避免后续 id 漂移
		await discardPlaceholders();
		if (isStale()) return false;

		if (response.finished) {
			stopScroll();
		}
		return !store.states.isEnd;
	};

	/**
	 * 加载下一批：本地未构建完先懒构建，否则请求远程
	 * @param onBeforeCommit 存在说明是刷新流程（reset silent），直接走远程；响应到达后、写入前调用
	 */
	const loadData = async (onBeforeCommit?: () => unknown) => {
		if (store.states.isSilentRefresh && !onBeforeCommit) return;
		let canContinue: boolean;

		// 本地数据已在手上，懒构建不受 disabled / isEnd 约束
		if (!onBeforeCommit && store.local.hasMore) {
			canContinue = await buildLocalPage();
		} else {
			const { isEnd, isLoading, isError } = store.states;
			// 失败后不再自动请求，等 retry / reset
			if (props.disabled || isEnd || isLoading || isError) return;
			if (hasPlaceholder.value) {
				const isStale = trackReset();
				await allocatePlaceholders();
				// 骨架排版期间列表被重置：由新的流程负责请求
				if (isStale()) return;
			}
			canContinue = await loadRemoteData(onBeforeCommit);
		}

		// 本次构建/加载完成后，内容不足一屏或视口仍停在加载边缘时，继续处理下一批；
		// loadData 里更新的 data 正在构建时，由那一次构建完成后判断
		if (canContinue && !isBuildingLocal && (isContentUnderfilled() || isStillAtLoadEdge())) {
			loadData();
		}
	};

	/**
	 * 重置并重新加载
	 * @param silent 为 true 时保留旧内容直到新数据到达（下拉 / inverted 上拉刷新）
	 */
	const reset = async (silent = false) => {
		activate();
		store.reset(silent);
		// inverted 的起点在尾部：不回到 0，旧内容保持原位直到新数据到达，由首批数据落地时贴到列表尾部
		if (!store.props.inverted) {
			alignment.release();
			viewport.scrollTo(0);
		}

		if (!silent) {
			store.clear();
			await loadData();
		} else {
			const { source } = store.local;
			// 请求期间外部换了 data：新数据就是这次刷新的结果，不清空
			await loadData(() => source === store.local.source && store.clear());
		}
	};

	// 失败后重试同一页
	const retry = () => {
		if (!store.states.isError) return;
		store.states.isError = false;
		return store.isRefreshFailed ? reset(true) : loadData();
	};

	// 触发下拉（inverted 为上拉）刷新
	const handleRefresh = async () => {
		await reset(true);
	};

	// 只有主轴停在刷新一侧的端点才允许拉动：正序为起点，inverted 为终点
	const canPull = () => (store.props.inverted ? viewport.isAtEnd : viewport.offset === 0);

	// ---------------------------------------------------------------------
	// 事件
	// ---------------------------------------------------------------------
	/**
	 * 滚动处理；共用 store 时只有活动列表响应，其余列表跟随它的位置（见 useScrollLeaf）
	 * @param e FakeUIEvent，避免读取 DOM 属性，该值是提前计算出来的
	 */
	const handleScroll = (e: any) => {
		alignment.track();
		if (isLocked() || isFollowing()) return;
		// 隐藏的列表不响应承载者的滚动：不加载、不广播、不触发 scroll
		if (viewport.external && !viewport.state()) return;
		activate();

		isNearLoadEdge() && loadData();
		setVisibleItemRange();
		store.scroll.broadcast(e);
		emit('scroll', e);
	};

	// 内部 Scroller 的滚动：外部滚动源下换成合并了主轴与交叉轴的假事件
	const handleInnerScroll = (e: any) => {
		handleScroll(viewport.createScrollEvent() ?? e);
	};

	const handleExternalScroll = () => {
		const e = viewport.createScrollEvent();
		e && handleScroll(e);
	};

	/**
	 * 滚动补偿的锚点：渲染范围内第一个起点不早于视口起点的项，找不到时取首个渲染项
	 *
	 * 首个渲染项常在视口上方的 overscan 区：它自身变高时位置不变，视口里的内容却被推走，拿它当锚点就补偿不到
	 * @returns 锚点在 rebuildData 中的下标
	 */
	const getAnchorIndex = () => {
		const { firstItemIndex, lastItemIndex, rebuildData } = store.states;
		viewport.invalidate();
		const state = viewport.state();
		if (!state) return firstItemIndex;
		const start = state.viewportStart - state.contentStart;
		for (let i = firstItemIndex; i <= lastItemIndex; i++) {
			const position = rebuildData[i]?.raw.position;
			if (typeof position === 'number' && position >= start) return i;
		}
		return firstItemIndex;
	};

	/**
	 * 执行会改变布局的操作，并按锚点的位移补偿滚动，画面保持不动
	 * @param update 改变布局的操作
	 */
	const preserveAnchor = async (update: () => unknown) => {
		// 刚定位过、停在末端：重排后重新定位，见 useAlignment
		if (alignment.isHeld()) {
			await update();
			alignment.realign();
			return;
		}
		const anchorIndex = getAnchorIndex();
		const oldPosition = store.states.rebuildData[anchorIndex]?.raw.position;
		await update();
		const newPosition = store.states.rebuildData[anchorIndex]?.raw.position;

		// item 尚未完成初始定位（position = -1000）时不补偿
		if (typeof oldPosition === 'number' && oldPosition >= 0 && typeof newPosition === 'number') {
			viewport.scrollTo(viewport.offset + (newPosition - oldPosition));
		}
	};

	// 视口尺寸变了：记下新的主轴尺寸，几何缓存作废
	const syncClientSize = () => {
		lastClientSize = viewport.state()?.clientSize || wrapper.value[K.clientSize];
		viewport.invalidate();
	};

	// 列表由隐藏变为可见：隐藏期间量到的尺寸不可信，节流结束后整体重测并保持首个可见项不跳动
	const handleResize = throttle(async () => {
		if (!wrapper.value) return;
		syncClientSize();
		if (!hasRealNodes()) return;

		await preserveAnchor(refreshLayout);
	}, 50, {
		leading: false,
		trailing: true
	});

	/**
	 * 行的实测尺寸与记录不一致时只修正这些行（增量重排，不重建节点）
	 *
	 * 两种来源：行渲染出来时的首次测量（如在原对象上改了视口外某行影响尺寸的字段，渲染出来才能读到真实尺寸），
	 * 以及已渲染的行自身内容变化（展开、编辑、图片撑开等）。
	 * 同一个微任务内的变化合并处理，只重排一次；变化的行在锚点之前时补偿滚动
	 */
	const renderedRows = new Set<RecycleListItemNodeRaw>();
	const correctRenderedRows = async () => {
		while (runningLayouts > 0) {
			await layoutInterrupter;
		}
		const nodes = [...renderedRows];
		renderedRows.clear();
		if (!isMounted.value) return;

		const changed = nodes
			.map(remeasureVisible)
			.filter(Boolean) as RecycleListItemNodeRaw[];
		// 常见情况是尺寸一致，什么都不做（也不写滚动位置）
		if (!changed.length) return;

		followMotion();
		// 写回尺寸不改位置，锚点的原位置在重排前读取仍然有效
		await preserveAnchor(() => store.layout.refresh());
		syncVisibleRange();
		settleMotion();
		emit('row-resize', changed.map(node => ({ size: node.raw.size, index: node.raw.index })));
	};

	/**
	 * 行尺寸变化（渲染出来时的首次测量或内容变化）时登记，留待同一个微任务内统一校正
	 * @param node 尺寸变化的节点
	 */
	const handleRowResize = (node: RecycleListItemNodeRaw) => {
		renderedRows.size === 0 && Promise.resolve().then(correctRenderedRows);
		renderedRows.add(node);
	};

	// 按 DOM 校正正在渲染的行：记录的尺寸可能只是估计值，而 DOM 尺寸没变时行监听不会回调
	const correctRendered = () => store.states.data.flat().forEach(handleRowResize);

	/**
	 * 刷新视口几何与可见范围，并按已渲染行的实际尺寸校正一次
	 *
	 * 代价只与当前渲染的行数相关；要重新测量全部已构建的行时用 refreshLayout()
	 */
	const refreshViewport = async () => {
		scroller.value?.refresh?.();
		correctRendered();
		await syncVisibleRange(true);
	};

	/**
	 * 列表 wrapper 自身尺寸变化
	 *
	 * 节点尺寸只受交叉轴（纵向列表为宽度）影响，主轴尺寸变化不会改变任何节点的大小。
	 * fill=false 时 wrapper 沿主轴随内容增长，每构建一批都会触发这里，交叉轴未变时只刷新几何缓存与可见范围。
	 * 交叉轴变化时已有的尺寸都只是估计值：只按 DOM 重测正在渲染的行，其余行等渲染出来再校正，
	 * 不必把全部已构建的行放回隐藏池；从隐藏（尺寸为 0）变为可见时才整体重测。
	 * 基准在绑定视口时取当前值（见 rebindViewport），挂载后的首次回调不算变化
	 */
	let lastCrossSize = -1;
	const handleCrossResize = throttle(() => {
		if (!wrapper.value) return;
		syncClientSize();
		hasRealNodes() && refreshViewport();
	}, 50, {
		leading: false,
		trailing: true
	});
	const handleWrapperResize = () => {
		const el = wrapper.value;
		if (!el) return;
		const crossSize = el[K.crossClientSize];
		if (crossSize !== lastCrossSize) {
			const wasHidden = lastCrossSize <= 0;
			lastCrossSize = crossSize;
			wasHidden ? handleResize() : handleCrossResize();
			alignment.realignEnd();
			return;
		}
		syncClientSize();
		alignment.realignEnd();
		setVisibleItemRange();
	};

	/**
	 * 外部承载者尺寸变化
	 *
	 * 只影响视口几何，不影响节点尺寸：节点尺寸取决于列表自身的交叉轴，由 handleWrapperResize 负责
	 */
	const handleViewportResize = () => {
		viewport.invalidate();
		lastClientSize = viewport.clientSize;
		alignment.realignEnd();
		setVisibleItemRange();
		isContentUnderfilled() && loadData();
	};

	/**
	 * 列表在外部承载者里的位置变了：列表之前的内容变高或变矮，把列表整体推走
	 *
	 * 视口与节点的尺寸都没变，只按新位置重算可见范围；是否不足一屏与位置无关，不在这里续载。
	 * 列表自身增长也会经祖先的尺寸变化走到这里，与 handleWrapperResize 交叉轴未变时的处理等价
	 */
	const handleViewportShift = () => {
		viewport.invalidate();
		setVisibleItemRange();
	};

	/**
	 * 列表在外部承载者里由隐藏变为显示（切换到所在的标签面板等）
	 *
	 * 隐藏期间没有跟随滚动，也没有贴底、续载：等本次测量与切换面板的流程结束后，按当前位置补上
	 */
	const handleViewportShow = async () => {
		await nextTick();
		if (!isMounted.value || props.fill) return;
		alignment.realignEnd();
		syncVisibleRange();
		isNearLoadEdge() && loadData();
	};

	/**
	 * 列表被之前的内容整体推走、视口原本在列表里（见 ExternalViewport.refreshBounds）：滚动位置随之平移，列表在视口中保持不动
	 *
	 * 例如倒序列表刚贴到末尾，前置内容随即收起：不平移的话视口会越过列表末端。
	 * 程序化滚动的流程进行中不处理：倒序补建、贴底等流程已按 content 起点的变化换算目标位置，再平移会重复；
	 * 流程结束后屏蔽 scroll 事件的那一帧照常处理，贴底后紧接着的平移就落在这一帧里。
	 *
	 * 滚动位置写入后会被取整：不足 1px 的部分留到下一次一起补，连续的小平移（如前置内容的展开动画）不会越积越偏，
	 * 来回的亚像素抖动相互抵消，不写滚动位置
	 * @param delta 列表起点的平移量
	 */
	let displaceRemainder = 0;
	const handleDisplace = (delta: number) => {
		if (isRunning()) return;
		const offset = viewport.offset;
		const target = offset + delta + displaceRemainder;
		if (Math.abs(target - offset) < 1) {
			displaceRemainder += delta;
			return;
		}
		viewport.scrollTo(target);
		// 写入被夹到边界时差值会很大，不再累计
		const rest = target - viewport.offset;
		displaceRemainder = Math.abs(rest) < 1 ? rest : 0;
	};

	/**
	 * 按当前 fill 重建滚动源；挂载、fill / vertical 变化时调用
	 * 原 bindExternalViewport / unbindExternalViewport
	 */
	const rebindViewport = () => {
		// 换轴/换承载者后旧的兜底尺寸不再可信
		lastClientSize = 0;
		viewport.rebind(!props.fill, getRoot());
		lastCrossSize = wrapper.value?.[K.crossClientSize] ?? -1;
		if (viewport.external) {
			// 主轴交给外部承载者后，内部 wrapper 的主轴归零，避免残留偏移叠加到位置计算
			wrapper.value && (wrapper.value[K.scrollAxis] = 0);
			lastClientSize = viewport.clientSize;
		}
		// inverted 从末端开始展示
		alignment.pin();
		alignment.realignEnd();
		// 换了滚动源就按新的几何重算可见范围；挂载前已排好版的节点（有预估尺寸时不必等隐藏池）也在这里第一次按视口展示
		setVisibleItemRange(true);
	};

	// 设置初始数据（模拟分页，只构建已构建区间，剩余部分随滚动构建；全部有预估尺寸时一次构建完）
	const setDataSource = async (v: any, oldV: any) => {
		if (!Array.isArray(v) || oldV === v) return;

		const previous = [...visibleEls.keys()].map(node => ({ node, data: node.raw.data }));
		if (!store.setData(v)) return;

		// 有新的行要先在隐藏池里测量：不等它们，已有的行先动
		store.nodes.pending.size && settleMotion();
		await layoutRange(...store.local.builtRange);
		// 元素沿用、数据换了的行，尺寸只是估计值，而 DOM 尺寸没变时行监听不会回调：按 DOM 校正一次。
		// 数据没换的行尺寸仍然有效，新渲染的行由行监听测量，都不必在这里再读一次布局
		previous.forEach(({ node, data }) => node.raw.data !== data && handleRowResize(node));

		// 追加数据时若已停在加载阈值内（如列表底部），无需再滚动即继续构建
		wrapper.value && store.local.hasMore && isNearLoadEdge() && loadData();
	};

	/**
	 * 方向变化后按新方向从头重建列表
	 *
	 * 本地数据与远程分页在 inverted 下的排列方式不同，无法原地翻转：保留 data 属性按新方向重建，
	 * 已请求的远程页丢弃并从第 1 页重新请求
	 */
	const rebuildList = async () => {
		if (!isMounted.value) return;
		lock();
		store.reset();
		store.clear();
		// 同一个 data 数组也要能重新构建
		store.local.source = null;
		alignment.release();
		viewport.scrollTo(0);
		unlock();

		await setDataSource(props.data, undefined);
		await loadData();
	};

	// ---------------------------------------------------------------------
	// 生命周期
	// ---------------------------------------------------------------------
	onBeforeMount(() => {
		store.motions.add(motion);
	});

	onMounted(() => {
		Resize.on(wrapper.value, handleWrapperResize);
		Resize.on(scroller.value.content, alignment.realign);
		rebindViewport();
		loadData();
		isMounted.value = true;
	});

	onBeforeUnmount(() => {
		isMounted.value = false;
		viewport.unbind();
		Resize.off(wrapper.value, handleWrapperResize);
		Resize.off(scroller.value.content, alignment.realign);
		store.motions.delete(motion);
	});

	watch(
		() => props.data,
		setDataSource,
		{ immediate: true }
	);

	watch(
		() => [props.fill, props.vertical],
		async () => {
			if (!isMounted.value) return;
			await nextTick();
			if (!isMounted.value) return;
			rebindViewport();
			await refreshLayout();
		},
		{ flush: 'post' }
	);

	// 列宽变了（列数 / 列间距）：先按已有尺寸同步重排并刷新可见范围，再按新列宽重测
	const relayoutColumns = async () => {
		if (!isMounted.value) return void store.layout.refresh();
		// 尺寸整体变化（rem 变了等）：两步都保持首个可见项不动
		await preserveAnchor(() => store.layout.refresh());
		syncVisibleRange();
		await nextTick();
		isMounted.value && preserveAnchor(refreshLayout);
	};

	// 1 个单位的 px 变了（旋转屏幕、视口跨过封顶宽度、业务调整 --rem）：预估尺寸与列间距都按新值换算，再走列宽变化的流程
	rem && watch(getUnit, (v) => {
		store.states.unit = v;
		store.nodes.reestimate();
		return relayoutColumns();
	});

	// 组件自建 store 时，被 store 接管的属性随组件属性同步；传入共享 store 时以 store.props 为准
	if (!props.store) {
		watch(
			() => [props.primaryKey, props.batchCount, props.bufferCount, props.loadData],
			() => {
				const { primaryKey, batchCount, bufferCount, loadData: load } = props;
				store.syncProps({ primaryKey, batchCount, bufferCount, loadData: load });
			}
		);

		// 预估尺寸变化：预估值变了的已构建节点换用新值（撤掉时保留原尺寸，同样当作估计值），渲染中的行按 DOM 校正，
		// 剩余的本地数据按新规则构建；视口上方的行随之变高变矮时保持首个可见项不动（如刚定位到远处的一项）。
		// 预估值没变时什么都不做：模板里的内联函数每次渲染都是新引用，不该因此丢掉已测的尺寸或整体重排
		watch(
			() => props.estimateSize,
			async (v) => {
				store.syncProps({ estimateSize: v });
				if (!isMounted.value) return;
				let changed = false;
				await preserveAnchor(() => (changed = store.nodes.reestimate()) && store.layout.refresh());
				if (!changed || !isMounted.value) return;
				await refreshViewport();
				isMounted.value && store.local.hasMore && loadData();
			}
		);

		// 列数 / 列间距变化会改变列宽，行高要重新测量。
		// 新列数在本轮渲染前就已生效，而已排版节点的 column 还是旧值（列数变少时可能已不存在）：
		// 先按已有尺寸（作估计值）同步重排并刷新可见范围，渲染中的行直接落到新列里，不留空白帧；
		// 新列宽下的实际尺寸随后由 refreshLayout 重测
		watch(
			() => [props.columns, props.gap],
			() => {
				store.syncProps({ columns: props.columns, gap: props.gap });
				return relayoutColumns();
			}
		);

		watch(
			() => props.inverted,
			(v) => {
				store.syncProps({ inverted: v });
				rebuildList();
			}
		);
	}

	// 从禁用切回启用时，只有内容为空或不足一屏才自动加载
	watch(
		() => props.disabled,
		async (v, oldV) => {
			if (!isMounted.value || oldV !== true || v !== false) return;
			await waitForLayouts();
			if (!isMounted.value) return;
			if (store.states.contentMaxSize === 0 || isContentUnderfilled()) {
				loadData();
			}
		}
	);

	// 加载状态快照，单向对外
	useLoadEmitter(loadState, emit);

	expose({
		scroller,
		store,
		hasPlaceholder,
		renderer,
		// 内部使用：行的内容引起的位移（如表格行展开）由使用方记录并播放
		motion,
		// methods
		reset,
		scrollTo,
		scrollToIndex,
		refreshViewport,
		refreshLayout
	});

	// ---------------------------------------------------------------------
	// 渲染
	// ---------------------------------------------------------------------
	const renderPlaceholder = () => {
		const render = slots.placeholder || renderer.value.placeholder;
		return render && (<Customer render={render} mobile={mobile} />);
	};

	// ScrollState 自身没有数据来源，状态与 loading / complete / empty / error 四个 slot 都由外层传入
	const renderScrollState = () => (
		<ScrollState
			loadState={loadState}
			disabled={props.disabled}
			hasPlaceholder={!!hasPlaceholder.value}
			mobile={mobile}
			renderer={renderer.value}
			onRetry={retry}
		>
			{{
				loading: slots.loading,
				complete: slots.complete,
				empty: slots.empty,
				error: slots.error
			}}
		</ScrollState>
	);

	const renderItem = (item: RecycleListItemNodeRaw) => (
		<Fragment key={item.id}>
			{
				item.states.isPlaceholder && hasPlaceholder.value && (
					<div class="vc-recycle-list__placeholder">{ renderPlaceholder() }</div>
				)
			}
			{
				!item.states.isPlaceholder && (
					// 行只是普通元素：尺寸经 Resize 的共用模式监听，单行变化只校正该行（见 use-measure）
					<div
						class="vc-recycle-list__item"
						// vnode 钩子不在元素的 JSX 类型里：经展开传入
						{...{
							onVnodeMounted: (vnode: VNode) => observeRow(item, vnode.el as HTMLElement),
							onVnodeBeforeUnmount: (vnode: VNode) => unobserveRow(item, vnode.el as HTMLElement)
						}}
					>
						{ slots.default?.({ row: item.states.data || {}, index: item.states.index }) }
					</div>
				)
			}
		</Fragment>
	);

	// 每列一个容器，用 translate 定位到该列首个可见项的位置；列内元素按流式排布
	const renderColumn = (column: { index: number; offset: number[] }, columnIndex: number) => (
		<Fragment key={columnIndex}>
			<div
				style={{
					[K.columnSize]: store.states.columnSize,
					[K.paddingColumnHead]: `${column.offset[0]}px`,
					[K.paddingColumnTail]: `${column.offset[1]}px`,
					transform: `${K.translateAxis}(${store.states.data[columnIndex][0]?.raw.position || 0}px)`
				}}
				class={[{ 'is-inverted': store.props.inverted }, 'vc-recycle-list__column']}
			>
				{ store.states.data[columnIndex].map(renderItem) }
			</div>
			{ !props.vertical && columnIndex < store.props.columns - 1 && (<br />) }
		</Fragment>
	);

	// 隐藏测量池：待测量节点与骨架在这里先渲染一次以读取真实尺寸
	// 隐藏池只为量尺寸而渲染：整个池包在一个 Measuring 里，池里的组件可据此跳过图片请求等与尺寸无关的副作用
	const renderPool = () => (
		<div
			class="vc-recycle-list__pool"
			style={{ [K.columnSize]: store.states.columnSize, [K.paddingColumnHead]: `${store.states.columnOffsetGap}px` }}
		>
			<Measuring>
				<Defer
					data={poolData.value}
					once={false}
					onProgress={handlePoolRendered}
					onComplete={handlePoolRendered}
				>
					{{
						default: ({ row: item }) => (
							<div
								ref={v => trackPooled(item, v)}
								class="vc-recycle-list__hidden"
							>
								{ slots.default?.({ row: item.states.data || {}, index: item.states.index }) }
							</div>
						)
					}}
				</Defer>
				<div ref={placeholder} class="vc-recycle-list__hidden">
					{ renderPlaceholder() }
				</div>
			</Measuring>
		</div>
	);

	return () => (
		<Container
			class={['vc-recycle-list', {
				'vcm-recycle-list': mobile,
				'is-horizontal': !props.vertical,
				'is-external': !props.fill,
				'is-inverted': store.props.inverted
			}]}
			pullable={props.pullable}
			inverted={store.props.inverted}
			vertical={props.vertical}
			canPull={canPull}
			mobile={mobile}
			render={renderer.value.refresh}
			onRefresh={handleRefresh}
		>
			<Scroller
				ref={scroller}
				class="vc-recycle-list__wrapper"
				{
					...resolvedScrollerOptions.value
				}
				// 只有 inverted 跟随末端
				{...(store.props.inverted && { onWheelPassive: alignment.handleWheel })}
				onScroll={handleInnerScroll}
			>
				{ store.props.inverted && renderScrollState() }
				{ renderEdgeSlot('header') }
				<div
					ref={content}
					class="vc-recycle-list__content"
					style={{ [K.contentSize]: store.states.contentMaxSize + 'px' }}
				>
					{ store.states.columns.map(renderColumn) }
					{ renderPool() }
				</div>
				{ renderEdgeSlot('footer') }
				{ !store.props.inverted && renderScrollState() }
			</Scroller>
		</Container>
	);
};
