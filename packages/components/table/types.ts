import type { ComputedRef, ExtractPublicPropTypes, Ref } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import type { Affix } from '../affix';
import type { Checkbox } from '../checkbox';
import type { Popover } from '../popover';
import type { RecycleList } from '../recycle-list';
import type { Scroller } from '../scroller/scroller';
import type { Spin } from '../spin';
import type { Store } from './store/store';
import type { Props as TableProps } from './table-props';
import type { TableColumnNode, TableColumnStates } from './table-column/table-column-node';
import type { tableColumnProps } from './table-column/table-column-props';
import type { TableColumnDropPosition, TableDropPlace, TableDropPosition } from './store/modules/drag';
import type { TableColumnLayout } from './store/modules/column';
import type { TableFilter } from './table-header/table-filter';

/**
 * columns 的项（配置写法）：字段与 TableColumn 的属性同名，children 为分组表头的子列
 */
export type TableColumnOption = ExtractPublicPropTypes<typeof tableColumnProps> & {
	children?: TableColumnOption[];
	class?: any;
	style?: any;
};

/**
 * 应用注册的列类型（VcInstance 的 TableColumn.types）：type 为该名称的列的缺省配置，列上的同名属性优先，class 为追加。
 * 	- formatter 的文字参与复制、导出；renderCell 只用于界面，两者都有时界面取 renderCell；
 * 	- 数字的 width / minWidth 在移动端按 750 稿换算，与列上的写法一致。
 */
export type TableColumnTypeOptions = Pick<
	ExtractPublicPropTypes<typeof tableColumnProps>,
	'width' | 'minWidth' | 'align' | 'headerAlign' | 'line' | 'formatter' | 'renderCell'
> & { class?: string };

/**
 * vc-table-column provide 的上下文（多级表头时子列消费）。
 */
export interface TableColumnProvide {
	columnId: ComputedRef<string>;
	columnNode: TableColumnNode;
}

/**
 * Table 内部用到的、两端各有一个版本的组件：类型取桌面端的，移动端的版本共用同一份 props
 */
export interface TableComponents {
	Affix: typeof Affix;
	Checkbox: typeof Checkbox;
	// 表头筛选：桌面端为下拉面板，移动端为底部弹层
	Filter: typeof TableFilter;
	// 省略提示、表头说明的浮层：只用到 open
	Popover: Pick<typeof Popover, 'open'>;
	RecycleList: typeof RecycleList;
	Scroller: typeof Scroller;
	Spin: typeof Spin;
}

/**
 * vc-table provide 的上下文（即 table.tsx 的 exposed）。
 * 仅声明列路径消费到的字段，其余字段按需补充。
 */
export interface TableProvide {
	tableId: string;
	// 是否为移动端（MTable）
	mobile: boolean;
	// 内部用到的组件（MTable 为移动端的版本）
	components: TableComponents;
	store: Store;
	props: TableProps;
	emit: (event: string, ...args: unknown[]) => void;
	hiddenColumns: Ref<Nullable<HTMLElement>>;
	isReady: Ref<boolean>;
	tableWrapper: Ref<Nullable<HTMLElement>>;
	// 表体的滚动容器（横向、纵向为同一个元素）
	bodyXWrapper: Ref<Nullable<HTMLElement>>;
}

/**
 * 拖拽排序：block-dragstart 的参数
 */
export interface TableBlockDragPayload {
	// 被拖动块的行（普通表格长度为 1，getSpan 纵向合并的块为多行）
	rows: any[];
	// 块首行的行号
	rowIndex: number;
}

/**
 * 拖拽排序：block-dragend 的参数
 */
export interface TableBlockDragEndPayload extends TableBlockDragPayload {
	// 是否按新顺序放下（取消、落点不变、不允许放置时为 false）
	dropped: boolean;
}

/**
 * 拖拽排序：block-drop 的参数
 */
export interface TableBlockDropPayload {
	rows: any[];
	// 落点行：非树形表格为落点块的行；树形表格为 before / after 所相对的行，inner 时为新的父行
	targetRows: any[];
	// 相对落点行的位置；inner（成为子行）仅树形表格
	position: TableDropPosition;
	// 移动前 / 后的位置：parent 为 null 表示根级；index 非树形表格为块首行在 data 中的下标，树形表格为在兄弟行中的下标
	from: TableDropPlace;
	to: TableDropPlace;
	// 新的 data（与 update:data 相同），元素为外部数组中存放的原始行；树形表格为原地修改后根数组的副本
	rawData: any[];
}

/**
 * cell-mouseenter / cell-mouseleave / cell-click / cell-dblclick / cell-contextmenu 与
 * row-click / row-dblclick / row-contextmenu 的参数（同一次操作的单元格事件与行事件为同一个对象）
 */
export interface TableCellEventPayload {
	row: any;
	// 行号（树形表格为可见行的下标），与 getSpan / cellClass 的 rowIndex 一致
	rowIndex: number;
	column: TableColumnStates;
	columnIndex: number;
	// 单元格元素
	cell: HTMLElement;
	event: MouseEvent;
}

/**
 * 单元格坐标：rowIndex 为渲染行（树形表格为可见行的下标），columnIndex 为叶子列的下标，与 cell-* 事件一致
 */
export interface TableCellPosition {
	rowIndex: number;
	columnIndex: number;
}

/**
 * 区域（v-model:ranges 的一项）：start 为锚点一侧的角，end 为对角，保留拖动方向。
 * 与合并格相交时已扩展到包住整个合并块，start / end 即扩展后矩形的两个对角
 */
export interface TableRange {
	start: TableCellPosition;
	end: TableCellPosition;
}

/**
 * range-change 的参数：按下、松开、键盘、表头点击等提交时触发，拖动过程中不触发
 */
export interface TableRangeChangePayload {
	ranges: TableRange[];
}

/**
 * range-copy 的参数：原生 copy 事件里写入 text/plain（TSV）与 text/html 之后触发，
 * 要改写内容时在监听里调用 event.clipboardData.setData
 */
export interface TableRangeCopyPayload {
	ranges: TableRange[];
	// 复制的单元格文本，按行
	data: string[][];
	event: ClipboardEvent;
}

/**
 * 一行合计：键为列的 prop（支持嵌套，没有 prop 的特殊列用 type），值为单元格内容（文本、数字或 VNode）
 */
export type TableSummaryRow = Record<string, any>;

/**
 * getSummary：返回合计行，一项为一行，空数组为没有合计行；sum 为各列的默认合计
 */
export type TableGetSummary = (context: {
	data: any[];
	columns: TableColumnStates[];
	sum: TableSummaryRow;
}) => TableSummaryRow[];

/**
 * 排序条件；order 为空字符串时不排序
 */
export type TableSortState = { prop?: string; order?: string };

/**
 * sort 的值：对象为单列排序，数组为多列排序（顺序即优先级）
 */
export type TableSortValue = TableSortState | TableSortState[];

/**
 * 列的 sortable：true 只做交互，由外部排序；'local' 由表格按内置规则排序；
 * 函数为自定义的比较规则，只写升序，参数为两行原始数据
 */
export type TableSortable = boolean | 'local' | ((a: any, b: any) => number);

/**
 * getSpan / getSummarySpan：单元格的跨行、跨列。
 * rows 为当前显示的行（rows[rowIndex] 即 row），用来与相邻的行比较。
 * getSummarySpan 的 row 为 getSummary 返回的那一行，rowIndex 为合计行自己的行号，rows 为全部合计行
 */
export type TableGetSpan = (context: {
	row: any;
	column: TableColumnStates;
	rowIndex: number;
	columnIndex: number;
	rows: any[];
}) => number[] | { rowspan?: number; colspan?: number } | undefined;

/**
 * 触底加载（loadData）的返回：行数组，或 { data, finished }；不给 finished 时空页即结束
 */
export type TableLoadDataResponse = any[] | { data: any[]; finished?: boolean };

/**
 * 触底加载下一页；page 从 1 开始，loaded 为已有的行数（树形表格为根行数）
 */
export type TableLoadData = (context: { page: number; loaded: number }) => TableLoadDataResponse | Promise<TableLoadDataResponse>;

/**
 * getSheet 导出的范围：visible 当前可见行；all 含树形表格折叠的子行；selected 勾选的行；range 选中区域（行列都裁剪，不含合计行）
 */
export type TableSheetScope = 'visible' | 'all' | 'selected' | 'range';

/**
 * getSheet 的 formatter 参数
 */
export interface TableSheetFormatterContext {
	row: any;
	column: TableColumnStates;
	// 行在导出来源中的下标：visible / range 为渲染行（同 cell-* 事件）；all / selected 为全部展开后的行
	rowIndex: number;
	// 叶子列号（同 cell-* 事件）
	columnIndex: number;
	// 树形层级，根为 0；非树形表格为 0
	level: number;
	// 字段原值；序号列为序号
	value: any;
	// 默认文本：列 formatter 返回字符串或数字时为其结果，否则为 value 转成的文本
	label: string;
}

/**
 * getSheet 的选项
 */
export interface TableSheetOptions {
	// 导出范围，缺省 'visible'
	scope?: TableSheetScope;
	// 带上序号列（type="index"），缺省 false：与复制一致只导出普通列
	index?: boolean;
	// 改写单元格文本：返回字符串或数字时使用，否则用 label
	formatter?: (context: TableSheetFormatterContext) => string | number | undefined | void;
}

/**
 * getSheet 导出的列
 */
export interface TableSheetColumn {
	prop?: string;
	label?: string;
	type: string;
	// 实际列宽（px）
	width?: number;
	align?: string;
}

/**
 * getSheet 的合并：行号按 [...header, ...body, ...footer] 叠在一起计（即电子表格里的位置）
 */
export interface TableSheetMerge {
	rowIndex: number;
	columnIndex: number;
	rowspan: number;
	colspan: number;
}

/**
 * getSheet 的返回值：表头、表体、合计行均为单元格文本，按行；被合并覆盖的格子为空字符串
 */
export interface TableSheet {
	columns: TableSheetColumn[];
	header: string[][];
	body: string[][];
	footer: string[][];
	merges: TableSheetMerge[];
}

/**
 * header-click / header-contextmenu 的参数
 */
export interface TableHeaderEventPayload {
	column: TableColumnStates;
	event: MouseEvent;
}

/**
 * select 的参数
 */
export interface TableSelectPayload {
	row: any;
	// 勾选后该行是否选中
	selected: boolean;
	selection: any[];
}

/**
 * select-all 的参数
 */
export interface TableSelectAllPayload {
	// 全选（true）或取消全选（false）
	selected: boolean;
	selection: any[];
}

/**
 * selection-change 的参数
 */
export interface TableSelectionChangePayload {
	// 选中的行；受控（selectedValues）时含其它页勾选过的行，不含从未加载过的行
	selection: any[];
	// 全部已选行的 key，未设置 primaryKey 时为 undefined
	values?: any[];
}

/**
 * current-change 的参数
 */
export interface TableCurrentChangePayload {
	row: any;
	oldRow: any;
}

/**
 * column-resize 的参数：拖动表头边缘改变列宽，松开且列宽有变化时触发
 */
export interface TableColumnResizePayload {
	column: TableColumnStates;
	width: number;
	oldWidth: number;
}

/**
 * row-resize 的参数：拖动行的下缘改变行高，松开且行高有变化时触发
 */
export interface TableRowResizePayload {
	row: any;
	rowIndex: number;
	height: number;
	oldHeight: number;
}

/**
 * expand-change 的参数：type 区分展开行（type="expand" 列）与树形节点
 */
export type TableExpandChangePayload = {
	type: 'expand';
	row: any;
	expanded: boolean;
	// 当前已展开的行，按渲染顺序
	expandedRows: any[];
} | {
	type: 'tree';
	row: any;
	expanded: boolean;
	// 当前可见行的最大层级（根为 0）
	maxLevel: number;
};

/**
 * 列拖拽：column-dragstart 的参数
 */
export interface TableColumnDragPayload {
	// 被拖动的列；拖动分组表头时为分组本身
	column: TableColumnStates;
	// 列（分组时为它的第一个可见叶子）在可见叶子列中的下标，与 cell 事件的 columnIndex 一致
	columnIndex: number;
}

/**
 * 列拖拽：column-dragend 的参数
 */
export interface TableColumnDragEndPayload extends TableColumnDragPayload {
	// 是否按新顺序放下（取消、落点不变、不允许放置时为 false）
	dropped: boolean;
}

/**
 * 列的位置：parent 为父分组，顶层为 null；index 为兄弟列（含隐藏列）中的下标
 */
export interface TableColumnDropPlace {
	parent: Nullable<TableColumnStates>;
	index: number;
}

/**
 * 列拖拽：column-drop 的参数
 */
export interface TableColumnDropPayload {
	column: TableColumnStates;
	// 落点列：与被拖列同一父级
	targetColumn: TableColumnStates;
	position: TableColumnDropPosition;
	// 移动前 / 后的位置，to.index 为移除被拖列之后的下标
	from: TableColumnDropPlace;
	to: TableColumnDropPlace;
	// 新的列布局（与 update:columnLayout 相同）
	columnLayout: TableColumnLayout[];
}

/**
 * allowDrag 的参数：type 区分行（块）与列
 */
export type TableAllowDragPayload = ({ type: 'block' } & TableBlockDragPayload) | ({ type: 'column' } & TableColumnDragPayload);

/**
 * allowDrop 的参数：type 区分行（块）与列
 */
export type TableAllowDropPayload = ({ type: 'block' } & Pick<TableBlockDropPayload, 'rows' | 'targetRows' | 'position' | 'from' | 'to'>)
	| ({ type: 'column' } & Omit<TableColumnDropPayload, 'columnLayout'>);
