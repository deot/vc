import type { ExtractPropTypes, PropType } from 'vue';
import type { TableColumnStates } from './table-column-node';
import type { TableFilterOptions } from '../table-header/table-filter';
import type { TableSortable } from '../types';

// 内置类型，或 VcInstance 的 TableColumn.types 中注册的名称（保留内置名称的补全）
export type TableColumnType = 'default' | 'selection' | 'index' | 'expand' | 'drag' | (string & {});

export const tableColumnProps = {
	type: {
		type: String as PropType<TableColumnType>,
		default: 'default'
	},
	// 传给列类型的参数，渲染时从 column.options 读取
	options: Object as PropType<Record<string, any>>,
	line: Number,
	// 表头文本行数：不设 default，未设置时取全局配置，再兜底为 1
	headerLine: Number,
	label: String,
	labelClass: String,
	prop: String,
	// 数字或 '120' / '120px'
	width: [String, Number],
	minWidth: [String, Number],
	// 渲染函数，分别等同 header 插槽、默认插槽、展开列（type="expand"）的默认插槽；插槽优先
	renderHeader: Function as PropType<TableColumnStates['renderHeader']>,
	renderCell: Function as PropType<TableColumnStates['renderCell']>,
	renderExpand: Function as PropType<TableColumnStates['renderExpand']>,
	resizable: {
		type: Boolean,
		default: true
	},
	align: String,
	headerAlign: String,
	fixed: [Boolean, String] as PropType<boolean | string>,
	// 隐藏列：与 v-if 不同，列仍被收集，出现在 column-layout 中，可由列布局再显示
	hidden: Boolean,
	formatter: Function as PropType<TableColumnStates['formatter']>,
	selectable: Function as PropType<TableColumnStates['selectable']>,
	reserveSelection: Boolean,
	index: [Number, Function] as PropType<number | ((rowIndex: number) => number)>,
	// 排序：true 只做交互，由外部排序；'local' 或比较函数由表格排序。Boolean 在 String 之前，无值写法才是 true
	sortable: [Boolean, String, Function] as PropType<TableSortable>,
	// 表头筛选：原样传给 TableFilter（data / max / icon / portalClass / modelValue / onChange 等）
	filterOptions: Object as PropType<TableFilterOptions>,

	tooltip: [String, Function, Object] as PropType<TableColumnStates['tooltip']>
};

export type TableColumnProps = ExtractPropTypes<typeof tableColumnProps>;
