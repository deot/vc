/** @jsxImportSource vue */

import { toRaw } from 'vue';
import type { VNodeChild } from 'vue';
import { hasOwn } from '@deot/helper-utils';
import { toPx, toRem } from '@deot/vc-shared';
import { Icon } from '../../icon';
import { VcError, VcInstance } from '../../vc';
import type { TableColumnRenderData, TableColumnStates } from './table-column-node';
import type { Store } from '../store/store';
import type { TableColumnTypeOptions, TableProvide } from '../types';
import { getIndexNumber } from '../utils';

// Table 提供的上下文（即 provide('vc-table') 的内容）：渲染回调只拿得到 store
const getContext = (store: Store): TableProvide => store.table.exposed;

// 特殊列的预设宽度（桌面端 px；移动端见 table-column-node 的 PRESET_WIDTH）
export const cellStarts: Record<string, Partial<TableColumnStates>> = {
	default: {},
	selection: {
		width: 60,
		minWidth: 60
	},
	expand: {
		width: 60,
		minWidth: 60
	},
	index: {
		width: 60,
		minWidth: 60
	},
	drag: {
		width: 60,
		minWidth: 60,
		align: 'center'
	}
};

// 这些选项不应该被覆盖
export const cellForced: Record<string, Partial<TableColumnStates>> = {
	selection: {
		renderHeader({ store }) {
			const { Checkbox } = getContext(store).components;
			return (
				<Checkbox
					modelValue={store.states.isAllSelected}
					disabled={store.states.data && store.states.data.length === 0}
					indeterminate={store.states.selection.length > 0 && !store.states.isAllSelected}
					onClick={(e: MouseEvent) => {
						e.stopPropagation();
						store.selection.toggleAll();
					}}
				/>
			);
		},
		renderCell({ row, column, store, level, selected }: TableColumnRenderData) {
			const { Checkbox } = getContext(store).components;
			return (
				<Checkbox
					// 树形子行按 expandSelectable 决定是否可选择
					vShow={store.table.props.expandSelectable || !level}
					modelValue={selected}
					disabled={
						// 与表头全选一致：第二个参数为行在可选择行中的下标（树形表格与展开状态无关）
						column.selectable
							? !column.selectable.call(null, row, store.selection.getIndex(row))
							: false
					}
					onChange={() => store.selection.rowChanged(row)}
					onClick={(e: MouseEvent) => e.stopPropagation()}
				/>
			);
		},
		sortable: false,
		resizable: false,
		class: 'vc-table__selection-column'
	},
	index: {
		renderHeader({ column }) {
			return column.label || '#';
		},
		renderCell({ rowIndex, column }: TableColumnRenderData) {
			return (<div>{ getIndexNumber(column.index, rowIndex) }</div>);
		},
		sortable: false
	},
	expand: {
		renderHeader({ column }) {
			return column.label || '';
		},
		renderCell({ row, store }: TableColumnRenderData) {
			const handleClick = (e: MouseEvent) => {
				e.stopPropagation();
				store.expand.toggle(row);
			};
			return (
				<div
					class={['vc-table__expand-icon vc-drag-ignore', { 'is-expand': store.expand.isExpanded(row) }]}
					onClick={handleClick}
				>
					<Icon type="triangle-up" />
				</div>
			);
		},
		sortable: false,
		resizable: false,
		class: 'vc-table__expand-column'
	},
	// 拖拽排序的把手：从把手按下拖动所在的块；块不可拖动（allowDrag、树形表格）时置灰
	drag: {
		renderHeader({ column }) {
			return column.label || '';
		},
		renderCell({ rowIndex, store }: TableColumnRenderData) {
			const block = store.block.getBlockByRowIndex(rowIndex);
			return (
				<span class={['vc-table__drag-handle', { 'is-disabled': !block || !store.drag.canDrag(block) }]}>
					<Icon type="drag" />
				</span>
			);
		},
		sortable: false,
		resizable: false,
		class: 'vc-table__drag-column'
	}
};

/**
 * 是否为普通列（显示行数据的字段）：cellForced 中的结构列（selection / index / expand / drag）之外都是，含未内置的类型
 * @param type 列的 type；列不存在时为 undefined，不算普通列
 * @returns 是否为普通列
 */
export const isPlainType = (type?: string) => !!type && !hasOwn(cellForced, type);

// 提示过的类型名：同一名称只提示一次
const warnedTypes = new Set<string>();

const warnType = (type: string, message: string) => {
	if (process.env.NODE_ENV !== 'development' || warnedTypes.has(type)) return;
	warnedTypes.add(type);
	new VcError('table', message);
};

/**
 * 应用注册的列类型（VcInstance 的 TableColumn.types）；内置类型不能覆盖
 * @param type 列的 type
 * @returns 该类型的配置；内置类型与未注册的类型为 undefined
 */
export const getColumnType = (type?: string): TableColumnTypeOptions | undefined => {
	if (!type) return;
	const types = VcInstance.options.TableColumn?.types;
	const registered = !!types && hasOwn(types, type);
	if (type === 'default' || !isPlainType(type)) {
		registered && warnType(type, `TableColumn.types 中的「${type}」是内置类型，不能覆盖，已忽略`);
		return;
	}
	if (registered) return toRaw(types[type]);
	warnType(type, `列类型「${type}」没有在 TableColumn.types 中注册，按普通列显示`);
};

// 列与全局均未设置时的行数：表体不截断，表头单行
const LINE_DEFAULTS = {
	line: void 0,
	headerLine: 1
};

/**
 * 文本行数：列上的值 > 全局配置 VcInstance.options.TableColumn > 默认值（LINE_DEFAULTS）
 * @param column 列
 * @param key 表体 line / 表头 headerLine
 * @returns 行数，0 为不限行数
 */
export const getColumnLine = (column: TableColumnStates, key: keyof typeof LINE_DEFAULTS): number | undefined => {
	return column[key] ?? VcInstance.options.TableColumn?.[key] ?? LINE_DEFAULTS[key];
};

// 多行省略：line 为 0 时不限行数
export const renderTextLine = (content: VNodeChild, line?: number) => {
	return (<div class="vc-table__text-line" style={{ '-webkit-line-clamp': line || 'none' }}>{ content }</div>);
};

// Cell默认渲染 formatter 的结果或字段值；文字按 line 截断，formatter 返回的 VNode 原样渲染
export const defaultRenderCell = (rowData: TableColumnRenderData) => {
	const { column } = rowData;
	const { formatter } = column;
	const value = formatter ? formatter(rowData) : rowData.value;
	if (!value || (formatter && typeof value !== 'string' && typeof value !== 'number')) return value;

	const line = getColumnLine(column, 'line');
	return line ? renderTextLine(value, line) : value;
};

// 表头默认渲染 label（header-line）
export const defaultRenderHeader = ({ column }: Pick<TableColumnRenderData, 'column'>) => {
	const { label } = column;
	if (!label) return label;
	return renderTextLine(label, getColumnLine(column, 'headerLine'));
};

// 树形列前缀：按层级缩进，可展开的节点显示展开图标（加载中为 Spin），叶子行以同宽占位对齐
export const treeCellPrefix = ({ row, treeNode, store }: Pick<TableColumnRenderData, 'row' | 'treeNode' | 'store'>) => {
	if (!treeNode) return null;
	const handleClick = (e: MouseEvent) => {
		e.stopPropagation();
		store.tree.toggle(row);
	};
	const { mobile, components: { Spin } } = getContext(store);
	return [
		treeNode.indent
			? <span class="vc-table__indent" style={{ paddingLeft: (mobile ? toRem : toPx)(treeNode.indent) }} />
			: null,
		treeNode.expandable
			? (
					<span
						class={['vc-table__expand-icon vc-table__tree-icon vc-drag-ignore', { 'is-expand': treeNode.expanded }]}
						onClick={handleClick}
					>
						{ treeNode.loading ? <Spin size={mobile ? 24 : 12} /> : <Icon type="triangle-up" /> }
					</span>
				)
			: <span class="vc-table__placeholder" />
	];
};
