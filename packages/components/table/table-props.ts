import type { ExtractPropTypes, PropType } from 'vue';
import type { TableColumnLayoutInput, TableColumnLayout } from './store/modules/column';
import type {
	TableAllowDragPayload,
	TableAllowDropPayload,
	TableBlockDragEndPayload,
	TableBlockDragPayload,
	TableBlockDropPayload,
	TableCellEventPayload,
	TableColumnDragEndPayload,
	TableColumnDragPayload,
	TableColumnDropPayload,
	TableColumnOption,
	TableColumnResizePayload,
	TableCurrentChangePayload,
	TableExpandChangePayload,
	TableGetSpan,
	TableGetSummary,
	TableHeaderEventPayload,
	TableLoadData,
	TableRange,
	TableRangeChangePayload,
	TableRangeCopyPayload,
	TableRowResizePayload,
	TableSelectAllPayload,
	TableSelectPayload,
	TableSelectionChangePayload,
	TableSortValue
} from './types';
import type { TableRowHeight, TableVirtualized } from './utils';
import type { Props as RecycleListProps } from '../recycle-list/recycle-list-props';
import { valueType } from '../customer/customer-props';
import { defineEvents } from '../_internal/events';
import type { RecycleListLoadState } from '../recycle-list/store/base-watcher';

interface Events {
	'select': [payload: TableSelectPayload];
	'select-all': [payload: TableSelectAllPayload];
	'selection-change': [payload: TableSelectionChangePayload];
	'update:selectedValues': [values: any[]];
	'cell-mouseenter': [payload: TableCellEventPayload];
	'cell-mouseleave': [payload: TableCellEventPayload];
	'cell-click': [payload: TableCellEventPayload];
	'cell-dblclick': [payload: TableCellEventPayload];
	'cell-contextmenu': [payload: TableCellEventPayload];
	'row-click': [payload: TableCellEventPayload];
	'row-contextmenu': [payload: TableCellEventPayload];
	'row-dblclick': [payload: TableCellEventPayload];
	'header-click': [payload: TableHeaderEventPayload];
	'header-contextmenu': [payload: TableHeaderEventPayload];
	'current-change': [payload: TableCurrentChangePayload];
	'column-resize': [payload: TableColumnResizePayload];
	'row-resize': [payload: TableRowResizePayload];
	'expand-change': [payload: TableExpandChangePayload];
	'sort-change': [sort: TableSortValue];
	'update:sort': [sort: TableSortValue];
	'update:columnLayout': [layout: TableColumnLayout[]];
	'load-change': [state: RecycleListLoadState];
	'update:data': [data: any[]];
	'block-dragstart': [payload: TableBlockDragPayload];
	'block-drop': [payload: TableBlockDropPayload];
	'block-dragend': [payload: TableBlockDragEndPayload];
	'column-dragstart': [payload: TableColumnDragPayload];
	'column-drop': [payload: TableColumnDropPayload];
	'column-dragend': [payload: TableColumnDragEndPayload];
	'update:ranges': [ranges: TableRange[]];
	'range-change': [payload: TableRangeChangePayload];
	'range-copy': [payload: TableRangeCopyPayload];
}

export const emits = defineEvents<Events>({
	'select': null,
	'select-all': null,
	'selection-change': null,
	'update:selectedValues': null,
	'cell-mouseenter': null,
	'cell-mouseleave': null,
	'cell-click': null,
	'cell-dblclick': null,
	'cell-contextmenu': null,
	'row-click': null,
	'row-contextmenu': null,
	'row-dblclick': null,
	'header-click': null,
	'header-contextmenu': null,
	'current-change': null,
	'column-resize': null,
	'row-resize': null,
	'expand-change': null,
	'sort-change': null,
	'update:sort': null,
	'update:columnLayout': null,
	'load-change': null,
	'update:data': null,
	'block-dragstart': null,
	'block-drop': null,
	'block-dragend': null,
	'column-dragstart': null,
	'column-drop': null,
	'column-dragend': null,
	'update:ranges': null,
	'range-change': null,
	'range-copy': null
});

// Table 自己要用到的 RecycleList 属性（以及 style、class 和事件）：recycleListOptions 里的同名项被忽略
export const RECYCLE_LIST_RESERVED_KEYS = [
	'data',
	'store',
	'animated',
	'primaryKey',
	'disabled',
	'fill',
	'vertical',
	'inverted',
	'columns',
	'gap',
	'pullable',
	'loadData',
	'lazyTail',
	'scrollerOptions',
	'estimateSize',
	'style',
	'class'
] as const;

// 具名类型：声明文件内联 props 类型时引用这个名字，避免 `typeof` 被 API Extractor 丢掉
export type TableRecycleListOptions = Partial<Omit<RecycleListProps, typeof RECYCLE_LIST_RESERVED_KEYS[number]>>;

export const props = {
	data: {
		type: Array,
		default: () => ([]),
	},
	width: [String, Number],
	height: [String, Number],
	maxHeight: [String, Number],
	/**
	 * 虚拟化：[行, 列]，true 等于 [true, false]。
	 * 行：无 height/max-height 时启用外部视口行虚拟化（有 height 时行始终虚拟化）；
	 * 列：只渲染视区附近的非固定列（固定列始终渲染），与纵向的三种模式都可叠加
	 */
	virtualized: {
		type: [Boolean, Array] as PropType<TableVirtualized>,
		default: false
	},
	// 延迟展示 append slot，直到数据全部进入虚拟列表；普通表格一次渲染完，视为已到末尾
	lazyTail: {
		type: Boolean,
		default: false
	},
	// 行高：固定值，或按行给出的函数（返回 undefined 的行由内容撑开）；虚拟化时每行尺寸按它直接算出，跳过隐藏测量并一次构建全部行
	rowHeight: [String, Number, Function] as PropType<TableRowHeight>,
	/**
	 * 触底加载下一页根行，参数与返回值同 RecycleList 的 loadData；传入后表体始终是虚拟列表。
	 * 新行追加在 data 之后并经 update:data 发出，不绑定 v-model:data 也生效；子行的懒加载见 loadExpand
	 */
	loadData: Function as PropType<TableLoadData>,
	// 透传给内部 RecycleList 的属性（仅 height、virtualized 或 loadData 走虚拟列表时生效），Table 自己要用的键被忽略
	recycleListOptions: Object as PropType<TableRecycleListOptions>,
	// 列的宽度是否自撑开
	fit: {
		type: Boolean,
		default: true
	},
	// 尺寸：调整字号与单元格上下内边距
	size: {
		type: String as PropType<'large' | 'medium' | 'small' | 'mini'>,
		default: 'medium'
	},
	// 是否为斑马纹 table
	stripe: Boolean,
	// 是否带有纵向边框
	border: Boolean,
	// 是否分割线
	divider: Boolean,
	primaryKey: [String, Function],
	// 增删、排序、过滤、展开后，行从原处滑到新的位置，移除的淡出、新增的淡入；换位、显隐的列同样过渡。
	// 按 primaryKey 认行（没有设置时按行对象），整页换掉、触底加载时不播放。
	// 未传时读全局配置 Table.animated，仍缺省为 false
	animated: {
		type: Boolean,
		default: void 0
	},
	// 是否显示表头
	showHeader: {
		type: Boolean,
		default: true
	},
	showSummary: Boolean,
	// 自定义合计：返回合计行，一项为一行，按列的 prop 取值
	getSummary: Function as PropType<TableGetSummary>,
	// 合计行的合并，参数与返回值同 getSpan，rowIndex 为合计行自己的行号
	getSummarySpan: Function as PropType<TableGetSpan>,
	rowClass: [String, Function],
	rowStyle: [Object, Function],
	cellClass: [String, Function],
	cellStyle: [Object, Function],
	headerRowClass: [String, Function],
	headerRowStyle: [Object, Function],
	headerCellClass: [String, Function],
	headerCellStyle: [Object, Function],
	// 当前对应的currentRow是否可高亮
	highlight: Boolean,
	// TODO: 支持数组
	currentRowValue: [String, Number],
	emptyText: valueType,
	expandedValues: Array,
	/**
	 * v-model:selected-values：已选行的 key（primaryKey 的值，严格比较），需设置 primaryKey。
	 * 不在当前数据中的 key 原样保留，换页后按 key 勾回；传入后 reserveSelection 不起作用
	 */
	selectedValues: Array as PropType<any[]>,
	defaultExpandAll: Boolean,
	/**
	 * 在多选表格中，当仅有部分行被选中时，点击表头的多选框时的行为。
	 * 若为 true，则选中所有行；若为 false，则取消选择所有行
	 */
	indeterminate: {
		type: Boolean,
		default: true
	},
	// 树形数据的子节点是否懒加载（配合 loadExpand）
	lazyTree: Boolean,
	// 展示树形数据时，树节点的缩进
	indent: {
		type: Number,
		default: 16
	},
	keyValue: {
		type: Object,
		default: () => {
			return {
				hasChildren: 'hasChildren',
				children: 'children'
			};
		}
	},
	// 树形表格子集是否需要显示选择按钮
	expandSelectable: {
		type: Boolean,
		default: true
	},
	loadExpand: Function,
	getSpan: Function as PropType<TableGetSpan>,
	placeholder: {
		type: [String, Function],
		default: '-'
	},
	/**
	 * 排序条件：对象为单列排序，列与列之间互斥；数组（含空数组）为多列排序，顺序即优先级。
	 * 传了即为受控，不传时由表格记录单列（默认值须为 undefined，见 useControlled）。
	 * 是否由表格排序取决于列的 sortable
	 */
	sort: [Object, Array] as PropType<TableSortValue>,

	/**
	 * 拖动调整尺寸：[行高, 列宽]，缺省都不开启；boolean 只作用于列宽（列宽最常用）。
	 * 行高拖动表体单元格的下缘，列宽拖动表头的右缘（还需列本身 resizable）；触屏不支持
	 */
	resizable: {
		type: [Boolean, Array] as PropType<boolean | [boolean, boolean]>,
		default: false
	},
	/**
	 * 流式高度下（未设置 height/max-height）表头吸顶、合计行吸底
	 * boolean 时同时作用于表头与合计行；
	 * array 为 [top, bottom]，每项可为 boolean 或 affix 配置对象；
	 * object 时同时作用于两端
	 */
	affix: {
		type: [Boolean, Array, Object],
		default: false
	},
	/**
	 * 列配置：与 TableColumn 等价的配置写法，每项的字段与 TableColumn 的属性同名，children 为分组表头的子列；
	 * 与模板中的 TableColumn 同时使用时，配置的列在前
	 */
	columns: {
		type: Array as PropType<TableColumnOption[]>,
		default: () => ([])
	},
	/**
	 * v-model:column-layout：全部叶子列的显隐、固定、列宽与顺序，按 key（prop，结构列为 type）匹配，可持久化。
	 * 写回时省略的字段不改，空数组恢复默认（顺序跟随模板，其余回到 TableColumn 的属性）。
	 */
	columnLayout: {
		type: Array as PropType<TableColumnLayoutInput[]>,
		default: () => ([])
	},
	/**
	 * 拖拽排序：[整行拖拽, 列拖拽]，true 等于 [true, false]。
	 * 整行拖拽按住行内任意位置拖动（以块为单位，getSpan 纵向合并的行整体移动），只从把手拖动时使用 type="drag" 的列（不受第一项影响），
	 * 新顺序在表格内部生效并经 update:data 发出；列拖拽拖动表头，新顺序在表格内部生效并经 update:columnLayout 发出
	 */
	draggable: {
		type: [Boolean, Array] as PropType<boolean | [boolean, boolean]>,
		default: false
	},
	/**
	 * 区域选择：按下单元格拖动框选，Shift 扩展、Ctrl / Cmd 追加区域，键盘移动，复制为 TSV + HTML。
	 * 移动端（MTable）不支持；与整行拖拽（draggable 第一项）同时开启时，整行拖拽只能从 type="drag" 的把手列发起
	 */
	rangeSelectable: Boolean,
	// v-model:ranges
	ranges: Array as PropType<TableRange[]>,
	// 块 / 列能否被拖动（type 区分）
	allowDrag: Function as PropType<(data: TableAllowDragPayload) => boolean>,
	// 能否放到落点（type 区分块与列）
	allowDrop: Function as PropType<(data: TableAllowDropPayload) => boolean>
};
export type Props = ExtractPropTypes<typeof props>;

export type TableProps = Props;
