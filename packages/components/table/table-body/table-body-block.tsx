/** @jsxImportSource vue */

import { defineComponent, inject, Fragment } from 'vue';
import type { PropType } from 'vue';
import { TableGrid } from '../table-grid';
import { TableExpand } from './table-expand';
import { getCellSticky, getCellValue, getRowValue, parseHeight } from '../utils';
import { useMeasuring } from '../../measuring';
import type { TableBlock } from '../store/modules';
import type { TableProvide } from '../types';
import type { TableColumnStates } from '../table-column/table-column-node';

type RowData = Record<string, unknown>;

// ---------------------------------------------------------------------
// 样式与类名
// ---------------------------------------------------------------------
// 以下取值每格都要用：props 由块在渲染开头读一次后传入，不在每格里重复经响应式代理读取
type CellProps = Pick<TableProvide['props'], 'cellStyle' | 'cellClass'>;

const getCellStyle = (cellStyle: CellProps['cellStyle'], rowIndex: number, columnIndex: number, row: RowData, column: TableColumnStates) => {
	if (typeof cellStyle === 'function') {
		return cellStyle.call(null, { rowIndex, columnIndex, row, column });
	}
	// 没有表级样式时直接用列样式，不必每格新建对象
	return cellStyle ? { ...cellStyle, ...column.style } : column.style;
};

const getCellClass = (cellClass: CellProps['cellClass'], rowIndex: number, columnIndex: number, row: RowData, column: TableColumnStates) => {
	const classes = [column.realAlign, column.class];

	if (typeof cellClass === 'string') {
		classes.push(cellClass);
	} else if (typeof cellClass === 'function') {
		classes.push(cellClass.call(null, { rowIndex, columnIndex, row, column }));
	}

	return classes.join(' ');
};

// 内部行态按行求值，统一挂到该行的 cell 上；level 仅树形表格传入
const getInternalCellClass = (table: TableProvide, row: RowData, rowIndex: number, level: number | null, expanded: boolean, selected: boolean) => {
	const classes: string[] = [];
	if (level !== null) {
		classes.push(`vc-table__row--level-${level}`);
	}
	// 未开启 highlight 时不读 currentRow：选中行变化不会让所有块重渲染
	if (table.props.highlight && row === table.store.states.currentRow) {
		classes.push('current-row');
	}
	if (table.props.stripe && rowIndex % 2 === 1) {
		classes.push('vc-table__row--striped', 'is-striped');
	}
	if (expanded) {
		classes.push('expanded');
	}
	if (selected) {
		classes.push('is-selected');
	}
	return classes;
};

const getAriaExpanded = (table: TableProvide, row: RowData, expanded: boolean) => {
	const { tree } = table.store;
	const id = tree.isTree ? tree.getKey(row) : void 0;
	if (id != null && tree.nodes[id]) return tree.isExpanded(id);
	return table.store.states.expandColumn ? expanded : void 0;
};

const getUserRowClass = (table: TableProvide, row: RowData, rowIndex: number) => {
	const { rowClass } = table.props;
	if (typeof rowClass === 'string') {
		return rowClass;
	}
	if (typeof rowClass === 'function') {
		return rowClass.call(null, { row, rowIndex });
	}
	return '';
};

const getUserRowStyle = (table: TableProvide, row: RowData, rowIndex: number) => {
	const { rowStyle } = table.props;
	if (typeof rowStyle === 'function') {
		return rowStyle.call(null, { row, rowIndex });
	}
	return rowStyle || null;
};

/**
 * 块渲染（虚拟化最小单位）：
 * 	- 单行块（无合并，绝大多数场景）：容器即 `vc-table__tr`（行语义 + grid 容器 + cells 直接父级）；
 * 	- 多行合并块：容器为 `vc-table__tr-group`；用户 row-class/row-style 无效；
 * 	- stripe / highlight / expand / 树形层级等内部行态统一挂 cell；用户 row-class/row-style 仍仅挂单行块 `vc-table__tr`；
 * 	- 只负责渲染：cells 只带 data-row / data-column，事件、悬停高亮与省略提示由 TableBody 在表体根节点统一处理；
 * 	- 展开行以 `<TableGrid /> + <TableExpand />` 兄弟结构渲染在块内。
 */
export const TableBodyBlock = defineComponent({
	name: 'vc-table-body-block',
	props: {
		store: { type: Object as PropType<TableBlock>, required: true }
	},
	setup(props) {
		const table = inject<TableProvide>('vc-table')!;
		// 虚拟列表测量池里的块只用来量尺寸，不参与拖拽与悬停的块查找
		const measuring = useMeasuring();

		return () => {
			const block = props.store;
			// 直接读 store（本身是响应式的）：不必每个块各建一组 computed
			const { columns, expandColumn, treeColumnIndex } = table.store.states;
			const rows = block.rows;
			const isSingleRow = rows.length === 1;
			const maxColumnIndex = columns.length - 1;
			const rowStart = block.rowStart;

			const layoutCells = table.store.block.getCells(block);

			// 选中、展开、层级按行求值；用户 row-class/row-style 仅单行块挂 tr，合并块无效
			// isTree 取自按 data 规整的结构，块随之订阅 data：在响应式之外改了行、再传入新数组时才会更新
			const isTree = table.store.tree.isTree;
			const { primaryKey, cellStyle, cellClass, rowHeight } = table.props;
			const { layout, range } = table.store;
			const { unit } = table.store.states;
			const rowStates = rows.map(({ data, level }, i) => {
				const index = rowStart + i;
				const expanded = !!expandColumn && table.store.expand.isExpanded(data);
				const selected = table.store.selection.isSelected(data);
				return {
					data,
					// 行的 key：每行算一次，该行的格子共用
					key: primaryKey ? getRowValue(data, primaryKey) : index,
					level,
					expanded,
					selected,
					class: getInternalCellClass(table, data, index, isTree ? level : null, expanded, selected)
				};
			});
			const singleState = isSingleRow ? rowStates[0] : null;

			const cells = layoutCells.reduce((pre: Record<string, unknown>[], cell) => {
				const rowState = rowStates[cell.rowIndex - rowStart];
				const columnNode = columns[cell.columnIndex];
				if (!rowState || !columnNode) return pre;
				const column = columnNode.states;
				const row = rowState.data;
				const { stickyClass, stickyStyle } = getCellSticky(columns, cell.columnIndex, cell.colspan);
				// 区域选择：不订阅区域（变化时由 use-range-paint 直接刷新已渲染的格子），这里给出渲染时的状态
				const rangeClass = range.getCellClass(cell.rowIndex, cell.columnIndex, cell.rowspan, cell.colspan);

				pre.push({
					key: `${rowState.key}-${column.id}`,
					rowIndex: cell.rowIndex,
					columnIndex: cell.columnIndex,
					rowspan: cell.rowspan,
					colspan: cell.colspan,
					class: [
						rowState.class,
						getCellClass(cellClass, cell.rowIndex, cell.columnIndex, row, column),
						stickyClass,
						rangeClass,
						'vc-table__td'
					],
					style: [
						getCellStyle(cellStyle, cell.rowIndex, cell.columnIndex, row, column),
						stickyStyle
					],
					attrs: {
						'data-row': cell.rowIndex,
						'data-column': cell.columnIndex,
						'aria-selected': rangeClass[0] === 'is-range' ? 'true' : void 0
					},
					render: () => column.renderCell!({
						row,
						// 直接取值而不用 getter：每格都新建这个对象，带 getter 的字面量创建更慢（实测挂载多 4%～8%）
						value: getCellValue(row, column.prop),
						mobile: table.mobile,
						rowIndex: cell.rowIndex,
						column,
						columnIndex: cell.columnIndex,
						selected: rowState.selected,
						store: table.store,
						level: rowState.level,
						// 树形列：缩进、展开图标与加载状态
						treeNode: isTree && cell.columnIndex === treeColumnIndex
							? table.store.tree.getTreeNode(row, rowState.level)
							: void 0,
						isHead: cell.columnIndex === 0,
						isTail: cell.columnIndex + (cell.colspan || 1) - 1 === maxColumnIndex
					})
				});
				return pre;
			}, []);

			const grid = (
				<TableGrid
					class={[
						isSingleRow ? 'vc-table__tr' : 'vc-table__tr-group',
						singleState && getUserRowClass(table, singleState.data, rowStart),
						{
							// 拖拽排序中被拖动的块（标记写在块上，拖拽开始 / 结束只有该块重渲染）
							'is-dragging': !!block.dragging,
							// 整行拖拽（无把手列时）：整行 move 光标
							'is-draggable': table.store.drag.rowCursor.value
						}
					]}
					style={singleState ? getUserRowStyle(table, singleState.data, rowStart) : null}
					data-row={isSingleRow ? rowStart : void 0}
					// 块的起始行号：拖拽排序与悬停高亮按块命中（测量池里的块不带）
					data-row-start={measuring ? void 0 : rowStart}
					role={isSingleRow ? 'row' : 'rowgroup'}
					// 树形表格、区域选择为 grid 语义（单元格可选中）
					cellRole={isTree || range.enabled ? 'gridcell' : 'cell'}
					// 无障碍：树形行的层级，以及可展开行的展开状态（树节点优先，其次为展开行）
					aria-level={singleState && isTree ? singleState.level + 1 : void 0}
					aria-expanded={singleState ? getAriaExpanded(table, singleState.data, singleState.expanded) : void 0}
					columns={columns}
					rowStart={rowStart}
					// 行高是函数或有拖动调整过的行时逐行给出（合并块里各行可以不等高）
					rowHeight={layout.rowHeightVaries.value
						? rows.map((row, i) => layout.getRowHeight(row.data, rowStart + i))
						// 单值时 rowHeight 不是函数（rowHeightVaries 已判定）
						: (parseHeight(rowHeight as Exclude<typeof rowHeight, Function>, unit) ?? void 0)}
					cells={cells}
				/>
			);

			// 展开行仅支持单行块（多行合并块内的展开行语义未定义，留作扩展点：
			// 可用 colspan = 全列的附加 grid 行实现块内展开）
			const renderExpand = singleState?.expanded ? expandColumn!.states.renderExpand : void 0;

			// 根节点结构保持不变：展开 / 收起只增删展开内容，grid 原地更新，cell 不会被重建
			return (
				<Fragment>
					{ grid }
					{
						renderExpand && (
							<TableExpand
								key={`expand-${singleState!.key}`}
								row={singleState!.data}
								rowIndex={rowStart}
								render={renderExpand}
							/>
						)
					}
				</Fragment>
			);
		};
	}
});
