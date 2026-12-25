import { reactive, computed } from 'vue';
import type { Raw } from 'vue';
import type { Props } from '../recycle-list-props';
import type { RecycleListItemNode } from './node';
import type { Nodes } from './nodes';

export type RecycleListItemNodeRaw = Raw<RecycleListItemNode>;

export type RecycleListStates = {
	/**
	 * 封装后的数据，包含位置信息
	 */
	rebuildData: RecycleListItemNodeRaw[];
	/**
	 * 进行中的请求占位栈，仅消费数量
	 */
	loadings: string[];
	/**
	 * 内容最大高度（主轴方向）
	 */
	contentMaxSize: number;
	/**
	 * 各列相对最高列的填充高度；inverted 下用于对齐视觉底部
	 */
	columnFillSize: number[];
	/**
	 * 远程数据已全部加载
	 */
	isEnd: boolean;
	/**
	 * 静默刷新中：跳过 loadData 的常规入口，避免与刷新流程打架
	 */
	isSilentRefresh: boolean;
	/**
	 * 最近一次远程请求失败，等待重试
	 */
	isError: boolean;
	/**
	 * 是否有进行中的远程请求（loadings.length > 0）
	 */
	isLoading: boolean;
	/**
	 * 本地数据已全部构建并完成布局；由组件在每次布局结束时写入
	 *
	 * 不能由 rebuildData / pending 派生：数据整体替换（如 Table 排序）会把节点重置为待测量，
	 * 派生值会短暂变 false，使依赖它的尾部内容闪烁
	 */
	isBuilt: boolean;
	/**
	 * 已构建并完成布局的条数（不含骨架占位）；与 isBuilt 同时写入
	 */
	loaded: number;
	/**
	 * 每个长度单位对应的 px：gap / estimateSize 按它换算。
	 * 桌面端为 1（即 px）；移动端（MRecycleList）这两个属性是 750 稿长度，由组件写入 --vc-rem 当前的 px 值
	 */
	unit: number;
	/**
	 * 列间距（px）：props.gap * unit
	 */
	gap: number;
	/**
	 * 每列交叉轴尺寸（百分比）；单列时不设
	 */
	columnSize: string | undefined;
	/**
	 * 每列为 gap 让出的交叉轴总量
	 */
	columnOffsetGap: number;
	/**
	 * 各列的 [头, 尾] padding，使列间距为 gap 而首尾贴边
	 */
	columns: { index: number; offset: number[] }[];
	/**
	 * 可见范围（rebuildData 下标，闭区间）
	 */
	firstItemIndex: number;
	lastItemIndex: number;
	/**
	 * 待测量集合的变更计数，用于驱动 preData 重算
	 */
	pendingVersion: number;
	/**
	 * 节点几何（column / position）的变更计数：几何经 raw 写入不触发响应式，重排有变化时加一，驱动 data 与列的 translate
	 */
	layoutVersion: number;
	/**
	 * 按列分组的可见节点（含缓冲），供模板渲染
	 */
	data: RecycleListItemNodeRaw[][];
	/**
	 * 已有数据、既未测量也没有预估尺寸的节点，喂给 Defer 预渲染测高
	 */
	preData: RecycleListItemNodeRaw[];
};

/**
 * Store 的响应式状态容器；派生状态以 computed 内联在 reactive 中
 */
export class BaseWatcher {
	declare props: Props;
	declare nodes: Nodes;

	states: RecycleListStates = reactive({
		rebuildData: [],

		loadings: [],

		contentMaxSize: 0,
		columnFillSize: [],

		isEnd: false,
		isSilentRefresh: false,
		isError: false,
		isBuilt: false,
		loaded: 0,
		isLoading: computed(() => {
			return this.states.loadings.length > 0;
		}),

		unit: 1,

		gap: computed(() => {
			return this.props.gap * this.states.unit;
		}),

		columnSize: computed(() => {
			if (this.props.columns === 1) return;
			return `${100 / this.props.columns}%`;
		}),

		columnOffsetGap: computed(() => {
			return this.states.gap * (this.props.columns - 1) / this.props.columns;
		}),

		// 每列的 padding 之和恒为 columnOffsetGap，相邻两列"前尾 + 后头"恰为 gap
		columns: computed(() => {
			const v = Array.from({ length: this.props.columns }).map((_, index) => ({ index, offset: [0, 0] }));
			v[0].offset = [0, this.states.columnOffsetGap];
			for (let i = 1; i < v.length; i++) {
				const pre = v[i - 1].offset;

				v[i].offset = [this.states.gap - pre[1], this.states.columnOffsetGap - this.states.gap + pre[1]];
			}

			return v;
		}),

		firstItemIndex: 0,
		lastItemIndex: 0,
		data: computed(() => {
			void this.states.layoutVersion;
			const base = Array.from({ length: this.props.columns }).map(() => [] as RecycleListItemNodeRaw[]);
			return this.states.rebuildData
				.slice(
					Math.max(0, this.states.firstItemIndex - this.props.bufferCount),
					Math.min(this.states.rebuildData.length, this.states.lastItemIndex + this.props.bufferCount + 1)
				).reduce((pre, cur) => {
					cur && cur.raw.column >= 0 && pre[cur.raw.column].push(cur);
					return pre;
				}, base);
		}),

		pendingVersion: 0,
		layoutVersion: 0,
		// pending 是普通 Set，靠 pendingVersion 建立依赖
		preData: computed(() => {
			void this.states.pendingVersion;
			return Array.from(this.nodes.pending);
		})
	});
}

/**
 * 列表的加载状态快照：load-change 的载荷，也是 lazyTail 与 ScrollState 的判断依据
 */
export type RecycleListLoadState = {
	/**
	 * 列表已到末尾：远程数据已全部加载；disabled 时为本地数据已全部构建并完成布局
	 */
	isEnd: boolean;
	/**
	 * 是否有进行中的远程请求
	 */
	isLoading: boolean;
	/**
	 * 静默刷新中（下拉刷新，旧内容保留到新数据到达）
	 */
	isSilentRefresh: boolean;
	/**
	 * 最近一次远程请求失败：不再自动请求，重试（error 插槽的 retry）或 reset 后恢复
	 */
	isError: boolean;
	/**
	 * 已到末尾且没有任何数据
	 */
	isEmpty: boolean;
	/**
	 * 已构建并完成布局的条数（不含骨架占位）；每批数据进入列表后更新，与 loadData 收到的 loaded 同义
	 */
	loaded: number;
};
