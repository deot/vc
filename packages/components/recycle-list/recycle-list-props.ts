import type { ExtractPropTypes, PropType } from 'vue';
import { renderType } from '../customer/customer-props';
import type { GridSpanResult } from '../grid/types';
import type { Props as ScrollerProps } from '../scroller/scroller-props';
import type { Store } from './store';
import type { PrimaryKey } from '../_internal/row-key';

export const props = {
	data: {
		type: Array,
		default: () => ([])
	},
	store: Object as PropType<Store>,
	disabled: {
		type: Boolean,
		default: false
	},

	// 每条数据的唯一标识：字段名（可用 . 取嵌套的字段）或函数。换了数据后按它认出同一条，尺寸、行内组件的状态与动画跟着数据走；
	// 不设置时按数据对象本身认，重新请求后对象全是新的，就认不出
	primaryKey: [String, Function] as PropType<PrimaryKey>,

	// data 增删、排序后，行从原处滑到新的位置，移除的淡出、新增的淡入；整批换掉（没有共同的行）、loadData 追加、刷新时不播放。
	// 未传时读全局配置 RecycleList.animated，仍缺省为 false
	animated: {
		type: Boolean,
		default: void 0
	},

	// 每次构建/测量的节点批次大小；有 placeholder 时亦作为预分配占位节点数
	batchCount: {
		type: Number,
		default: 20
	},

	bufferCount: {
		type: Number,
		default: 0
	},

	// 预估尺寸（px）：给出尺寸的项不进隐藏池测量，本地数据一次构建完；渲染后按实际尺寸校正。
	// 函数入参与默认插槽一致：row 为 data 中的一项，index 为它的下标；返回 undefined 的项照常测量。
	// 函数在构建、重估时调用，不在响应式上下文中：函数里读取的响应式数据不会被订阅，变化后不重估（换一个函数才会）
	estimateSize: [Number, Function] as PropType<number | ((data: { row: any; index: number }) => number | undefined)>,

	// 视口外额外预渲染距离（px）；默认原生滚动时 scroll 事件晚于实际滚动，留出余量避免快速滚动时边缘露白
	overscan: {
		type: Number,
		default: 300
	},

	// 距离加载边缘小于等于该值时触发加载（px）
	threshold: {
		type: Number,
		default: 100
	},

	loadData: {
		type: Function,
		default: () => false
	},

	columns: {
		type: Number,
		default: 1
	},

	gap: {
		type: Number,
		default: 0
	},

	// 多列时每项跨几列，返回值同 Table、Grid 的 getSpan：colspan 超过列数时按列数（整行写 [1, Infinity]），忽略 rowspan。
	// 放在这几列都空出来的最靠前的位置，跨部分列时下方可能留空隙。调用时机同 estimateSize
	getSpan: Function as PropType<(e: { row: any; index: number }) => GridSpanResult>,

	inverted: {
		type: Boolean,
		default: false
	},

	// 哪些行吸顶：滚过去后停在 stickyOffset 处，下一个吸顶的行到来时被顶出。
	// 'end' 为内部使用：顶出上一个标题，自己不吸顶（SelectList 分组之后的选项）
	sticky: Function as PropType<(e: { row: any; index: number }) => boolean | 'end'>,

	// 吸顶的位置离滚动区域起点的距离，数字为 px（MRecycleList 为 750 稿长度）
	stickyOffset: {
		type: [Number, String],
		default: 0
	},

	pullable: {
		type: Boolean,
		default: false
	},

	// 默认纵向滚动
	vertical: {
		type: Boolean,
		default: true
	},

	// 是否由内部 Scroller 承载虚拟主轴滚动
	fill: {
		type: Boolean,
		default: true
	},

	// 是否延迟展示加载方向末端的 slot（正序 footer / inverted header），直到列表到达末尾（disabled 时为本地数据构建完）
	lazyTail: {
		type: Boolean,
		default: false
	},

	scrollerOptions: Object as PropType<ScrollerProps>,

	renderEmpty: renderType,
	renderComplete: renderType,
	// 远程请求失败，参数含 retry（重试）
	renderError: renderType,
	renderLoading: renderType,
	renderPlaceholder: renderType,
	renderRefresh: renderType
};
export type Props = ExtractPropTypes<typeof props>;
