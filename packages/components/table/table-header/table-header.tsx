import { defineComponent, computed, inject } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import { Icon } from '../../icon';
import { useStates } from '../store';
import { TableGrid } from '../table-grid';
import { TableSort } from './table-sort';
import { getColumnLine } from '../table-column/table-column-config';
import { useTextLineTooltip } from '../hooks/use-text-line-tooltip';
import type { TableHeaderEventPayload, TableProvide } from '../types';
import type { TableColumnNode, TableColumnStates } from '../table-column/table-column-node';
import type { PortalLeaf } from '../../portal/portal-leaf';

export const TableHeader = defineComponent({
	name: 'vc-table-header',
	props: {
		border: Boolean,
		// 排序全部交给外部处理，内部不处理数据，只做交互
		sort: {
			type: Object,
			default: () => ({})
		}
	},

	setup(props) {
		const table = inject<TableProvide>('vc-table')!;
		const { mobile } = table;
		const { Filter, Popover } = table.components;

		// 可拖动列宽（resizable 第二项，触屏不支持）且没有纵向边框时，表头用拖拽提示线标出可拖动的右缘；拖动见 useResize
		const dragLineClass = computed(() => {
			if (!table.store.layout.resizable.value[1] || props.border) return;

			return 'has-drag-line';
		});

		const states = useStates({
			columns: 'columns',
			isGroup: 'isGroup',
			headerRows: 'headerRows'
		});

		const getHeaderRowStyle = () => {
			const { headerRowStyle } = table.props;
			if (typeof headerRowStyle === 'function') {
				return headerRowStyle.call(null);
			}
			return headerRowStyle;
		};

		const getHeaderRowClass = () => {
			const { headerRowClass } = table.props;
			if (typeof headerRowClass === 'string') {
				return headerRowClass;
			}
			if (typeof headerRowClass === 'function') {
				return headerRowClass.call(null);
			}
			return '';
		};

		const getHeaderCellStyle = (rowIndex: number, columnIndex: number, row: TableColumnNode[], column: TableColumnNode) => {
			const { headerCellStyle } = table.props;
			if (typeof headerCellStyle === 'function') {
				return headerCellStyle.call(null, {
					rowIndex,
					columnIndex,
					row,
					column: column.states
				});
			}
			return {
				...headerCellStyle,
				...column.states.style
			};
		};

		const getHeaderCellClass = (rowIndex: number, columnIndex: number, row: TableColumnNode[], column: TableColumnNode) => {
			const { states: columnStates } = column;
			const classes = [columnStates.id, columnStates.realHeaderAlign, columnStates.class, columnStates.labelClass];

			if (!column.childNodes.length) {
				classes.push('is-leaf');
			}

			const { headerCellClass } = table.props;
			if (typeof headerCellClass === 'string') {
				classes.push(headerCellClass);
			} else if (typeof headerCellClass === 'function') {
				classes.push(headerCellClass.call(null, {
					rowIndex,
					columnIndex,
					row,
					column: columnStates
				}));
			}

			return classes.join(' ');
		};

		// 可拖动（列拖拽）的列：分组表头为克隆节点，按原列节点判断
		const isColumnDraggable = (column: TableColumnNode) => {
			const { drag } = table.store;
			return drag.draggable.value[1] && drag.canDragColumn(column.origin ?? column);
		};

		const handleHeaderClick = (e: MouseEvent, column: TableColumnNode) => {
			// 触屏点不准上下两个三角：点整个表头单元格，按 升序 → 降序 → 取消 循环；点筛选、说明图标另有含义，不排序
			mobile && !(e.target as Element).closest?.('.vc-table-filter, .vc-table__tooltip') && toggleSort(column.states);
			table.emit('header-click', { column: column.states, event: e } satisfies TableHeaderEventPayload);
		};

		const handleHeaderContextMenu = (e: MouseEvent, column: TableColumnNode) => {
			table.emit('header-contextmenu', { column: column.states, event: e } satisfies TableHeaderEventPayload);
		};

		const handleSort = (prop: string, order: string) => {
			const v = { prop, order };

			table.emit('update:sort', v);
			table.emit('sort-change', v);
		};

		const SORT_ORDERS = ['', 'ascending', 'descending'];
		const getSortOrder = (column: TableColumnStates) => (column.prop === props.sort.prop ? props.sort.order : '');
		const toggleSort = (column: TableColumnStates) => {
			if (!column.sortable || !column.prop) return;
			const index = SORT_ORDERS.indexOf(getSortOrder(column) || '');
			handleSort(column.prop, SORT_ORDERS[(index + 1) % SORT_ORDERS.length]);
		};

		// 移动端：说明弹层与它的触发图标，用来识别「再点同一个图标」
		let tooltipLeaf: Nullable<PortalLeaf> = null;
		let tooltipTrigger: Nullable<EventTarget> = null;

		// 表头说明（tooltip）：桌面端悬停图标弹出；移动端点图标弹出，再点图标或点别处关闭
		const handleTooltip = (e: MouseEvent, column: TableColumnStates) => {
			// 拖动中（拖拽排序、调整行高 / 列宽）不弹出提示
			if (table.store.states.dragging) return;
			const trigger = e.currentTarget;
			// 再点同一个图标：这次点按已把弹层关掉（弹层按外部点击处理），不再重新打开
			if (mobile && tooltipTrigger === trigger && !tooltipLeaf?.wrapper?.isActive) {
				tooltipTrigger = null;
				return;
			}
			const { tooltip } = column;
			const leaf: PortalLeaf = Popover.open({
				name: 'vc-table-header-popover', // 确保不重复创建
				triggerElement: trigger,
				hover: !mobile,
				theme: 'dark',
				placement: 'top',
				// 函数由这里调用：弹层只拿得到内容，拿不到列
				content: typeof tooltip === 'function' ? () => tooltip({ column, store: table.store }) : tooltip,
				alone: true,
				...(mobile && {
					onDestroyed: () => {
						if (tooltipLeaf !== leaf) return;
						tooltipLeaf = null;
						tooltipTrigger = null;
					}
				})
			});
			if (mobile) {
				tooltipLeaf = leaf;
				tooltipTrigger = trigger;
			}
		};

		const textLineTooltip = useTextLineTooltip({ mobile, open: Popover.open });

		// 默认 label 为多行省略（header-line），被截断时展示完整内容（桌面端悬停、移动端点按）；自定义表头内没有 text-line，不处理
		const handleLabelTooltip = (e: MouseEvent, column: TableColumnStates) => {
			if (table.store.states.dragging) return;
			const label = e.currentTarget as HTMLElement;
			textLineTooltip.open(label.querySelector(':scope > .vc-table__text-line'), getColumnLine(column, 'headerLine'), label);
		};

		/**
		 * label 与图标（tooltip / 排序 / 筛选）横向排列：label 可收缩，图标始终可见
		 * @param column 列
		 * @param columnIndex 列在当前表头行的下标
		 * @returns cell 内容
		 */
		const renderCellContent = (column: TableColumnNode, columnIndex: number) => {
			const { states: columnStates } = column;
			return (
				<div
					class={['vc-table__cell', columnStates.labelClass]}
				>
					<div
						class="vc-table__th-label"
						{...{ [mobile ? 'onClick' : 'onMouseenter']: (e: MouseEvent) => handleLabelTooltip(e, columnStates) }}
					>
						{
							columnStates.renderHeader
								? columnStates.renderHeader(
										{
											column: columnStates,
											columnIndex,
											store: table.store,
										}
									)
								: columnStates.label
						}
					</div>
					{
						columnStates.tooltip
							? (
									<Icon
										type="o-info"
										class="vc-table__tooltip vc-drag-ignore"
										{...{ [mobile ? 'onClick' : 'onMouseenter']: (e: MouseEvent) => handleTooltip(e, columnStates) }}
									/>
								)
							: null
					}
					{
						columnStates.sortable
							? (
									<TableSort
										order={getSortOrder(columnStates)}
										onClick={(order: string) => handleSort(columnStates.prop!, order)}
									/>
								)
							: null
					}
					{
						// filter-options 原样透传（含 onChange / onUpdate:modelValue 监听）
						columnStates.filterOptions
							? <Filter {...columnStates.filterOptions} {...(mobile ? { title: columnStates.label } : null)} />
							: null
					}
				</div>
			);
		};

		/**
		 * 多级表头的占位：每个表头格的起始叶子列号（grid 列坐标），只随 headerRows 变化。
		 * 多级表头本质就是 rowspan/colspan（columnsToRowsEffect 已写在 column.states 上），
		 * 跨行（rowspan）的格子会占用后续行的列位
		 */
		const gridColumnStarts = computed(() => {
			const rows = states.headerRows;
			const taken: boolean[][] = rows.map(() => []);
			return rows.map((columns, rowIndex) => {
				let gridColumnIndex = 0;
				return columns.map((column) => {
					while (taken[rowIndex][gridColumnIndex]) gridColumnIndex++;
					const start = gridColumnIndex;
					const rowspan = column.states.rowspan || 1;
					const colspan = column.states.colspan || 1;
					for (let i = rowIndex; i < rowIndex + rowspan && i < rows.length; i++) {
						for (let j = start; j < start + colspan; j++) {
							taken[i][j] = true;
						}
					}
					gridColumnIndex += colspan;
					return start;
				});
			});
		});

		/**
		 * 把 states.headerRows（二维，多级表头）推导为 TableGrid 的 cells[]。
		 * 横向虚拟化时只输出与列窗口相交的格子（分组表头相交即整格渲染）。
		 * 注意：headerRowStyle/Class 挂在 thead 内唯一 vc-table__tr 上，不再合并到 th。
		 * @returns 表头 cells
		 */
		const buildHeaderCells = () => {
			const starts = gridColumnStarts.value;
			const { layout } = table.store;
			const cells: Record<string, unknown>[] = [];

			states.headerRows.forEach((columns, rowIndex) => {
				columns.forEach((column, columnIndex) => {
					const gridColumnIndex = starts[rowIndex][columnIndex];
					const rowspan = column.states.rowspan || 1;
					const colspan = column.states.colspan || 1;
					if (!layout.isColumnRendered(gridColumnIndex, colspan)) return;

					cells.push({
						key: column.states.id,
						rowIndex,
						columnIndex: gridColumnIndex,
						rowspan,
						colspan,
						class: [
							getHeaderCellClass(rowIndex, columnIndex, columns, column),
							column.states.resizable && dragLineClass.value,
							column.states.stickyClass,
							isColumnDraggable(column) && 'is-column-draggable',
							// 区域选择：与区域的列相交时高亮（非响应式读取，区域变化时由 useRangePaint 局部刷新）
							table.store.range.getHeaderCellClass(gridColumnIndex, colspan),
							'vc-table__th'
						],
						style: [
							getHeaderCellStyle(rowIndex, columnIndex, columns, column),
							column.states.stickyStyle
						],
						attrs: {
							// 起始叶子列：区域选择据此刷新表头的高亮
							'data-column': gridColumnIndex,
							'onClick': (e: MouseEvent) => handleHeaderClick(e, column),
							'onContextmenu': (e: MouseEvent) => handleHeaderContextMenu(e, column)
						},
						render: () => renderCellContent(column, columnIndex)
					});
				});
			});
			return cells;
		};

		return () => {
			return (
				<div class={[{ 'is-group': states.isGroup }, 'vc-table__thead']}>
					<TableGrid
						class={[getHeaderRowClass(), 'vc-table__tr']}
						style={getHeaderRowStyle()}
						role="row"
						columns={states.columns}
						cells={buildHeaderCells()}
						cellRole="columnheader"
					/>
				</div>
			);
		};
	}
});
