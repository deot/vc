import { defineComponent, ref, getCurrentInstance, computed, inject } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import { IS_SERVER } from '@deot/vc-shared';
import { useDrag } from '@deot/vc-hooks';
import type { DragPoint } from '@deot/vc-hooks';
import { Icon } from '../../icon';
import { useStates } from '../store';
import { TableGrid } from '../table-grid';
import { TableSort } from './table-sort';
import { getColumnLine } from '../table-column/table-column-config';
import { useTextLineTooltip } from '../hooks/use-text-line-tooltip';
import type { TableColumnResizePayload, TableHeaderEventPayload, TableProvide } from '../types';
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
		},
		resizable: {
			type: Boolean,
			default: void 0
		}
	},

	setup(props) {
		const table = inject<TableProvide>('vc-table')!;
		const instance = getCurrentInstance()!;
		const { mobile } = table;
		const { Filter, Popover } = table.components;

		const draggingColumn = ref<Nullable<TableColumnNode>>(null);
		const dragging = ref(false);
		const dragState = ref<Record<string, number>>({});
		// 按下的表头列
		let resizeColumn: Nullable<TableColumnNode> = null;

		// 触屏不支持拖动调整列宽：表头右缘的拖拽区太窄，且与横向滚动冲突
		const allowDrag = computed(() => {
			if (mobile) return false;
			return typeof props.resizable === 'boolean' ? props.resizable : props.border;
		});

		const dragLineClass = computed(() => {
			if (mobile || props.border || !props.resizable) return;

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

		// 列宽拖动结束：隐藏辅助线并复位
		const resetResize = () => {
			document.body.style.cursor = '';
			dragging.value = false;
			draggingColumn.value = null;
			dragState.value = {};

			table.resizeProxyVisible.value = false;
			table.store.states.dragging = false;
		};

		const handleResizeStart = (e: DragPoint) => {
			const column = resizeColumn!;
			if (column.childNodes.length > 0) return false;
			if (!draggingColumn.value || !allowDrag.value) return false;

			dragging.value = true;

			table.resizeProxyVisible.value = true;
			// 调整中不做 hover 高亮、不弹出提示，也不发起列拖拽（根节点的按下处理在表头之后）
			table.store.states.dragging = true;

			const tableEl = table.tableWrapper.value!;
			const tableLeft = tableEl.getBoundingClientRect().left;
			const columnEl: HTMLElement = instance.vnode.el!.querySelector(`.vc-table__th.${column.states.id}`);
			const columnRect = columnEl.getBoundingClientRect();

			dragState.value = {
				startMouseLeft: e.clientX,
				startLeft: columnRect.right - tableLeft,
				startColumnLeft: columnRect.left - tableLeft,
				minLeft: columnRect.left - tableLeft + 30
			};

			table.resizeProxy.value!.style.left = dragState.value.startLeft + 'px';
			return true;
		};

		const handleResizeMove = (e: DragPoint) => {
			const { startMouseLeft, startLeft, minLeft } = dragState.value;
			const proxyLeft = startLeft + e.clientX - startMouseLeft;

			table.resizeProxy.value!.style.left = Math.max(minLeft, proxyLeft) + 'px';
		};

		const handleResizeEnd = () => {
			const column = resizeColumn!;
			const {
				startColumnLeft,
				startLeft
			} = dragState.value;
			const finalLeft = parseInt(table.resizeProxy.value!.style.left, 10);
			const columnWidth = finalLeft - startColumnLeft;
			column.states.width = column.states.minWidth = column.states.realWidth = columnWidth;
			column.states.resized = true;
			table.emit('column-resize', {
				column: column.states,
				width: columnWidth,
				oldWidth: startLeft - startColumnLeft
			} satisfies TableColumnResizePayload);

			table.store.scheduleLayout();
			resetResize();
		};

		// 列宽只用鼠标拖动；mouseup 丢失时的指针位置不作数，放弃这次调整
		const drag = useDrag({
			selectable: false,
			start: (_, point) => handleResizeStart(point),
			move: (_, point) => handleResizeMove(point),
			end: handleResizeEnd,
			cancel: resetResize
		});

		const handleMouseDown = (e: MouseEvent, column: TableColumnNode) => {
			// 拖动中不受理新的按下（如按住主键时又按了右键）
			if (dragging.value) return;

			resizeColumn = column;
			drag.listeners.onMousedown(e);
		};

		const handleMouseMove = (event: MouseEvent, column: TableColumnNode) => {
			if (column.childNodes.length > 0) return;
			let target = event.target as Nullable<HTMLElement>;
			while (target && !target.classList?.contains?.('vc-table__th')) {
				target = target.parentNode as Nullable<HTMLElement>;
			}

			if (!column || !column.states.resizable || !target) return;

			if (!dragging.value && allowDrag.value) {
				const rect = target.getBoundingClientRect();

				const bodyStyle = document.body.style;
				// rect 为视口坐标，须与 clientX 比较（pageX 含页面滚动）
				// 列宽拖拽区：单元格自身的光标（如可拖动列的 move）由 is-resize-zone 改为 col-resize
				const zone = rect.width > 12 && rect.right - event.clientX < 8;
				target.classList.toggle('is-resize-zone', zone);
				bodyStyle.cursor = zone ? 'col-resize' : '';
				draggingColumn.value = zone ? column : null;
			}
		};

		// 离开表头单元格时复位光标；调整列宽中指针常会移出单元格，光标保持 col-resize 到松开
		const handleMouseOut = () => {
			if (IS_SERVER || dragging.value) return;
			document.body.style.cursor = '';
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
			// 拖动中（拖拽排序、调整列宽）不弹出提示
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
							'vc-table__th'
						],
						style: [
							getHeaderCellStyle(rowIndex, columnIndex, columns, column),
							column.states.stickyStyle
						],
						attrs: {
							// 列宽拖拽的鼠标监听：移动端不绑定
							...(mobile
								? null
								: {
										onMousemove: (e: MouseEvent) => handleMouseMove(e, column),
										onMouseout: handleMouseOut,
										onMousedown: (e: MouseEvent) => handleMouseDown(e, column)
									}),
							onClick: (e: MouseEvent) => handleHeaderClick(e, column),
							onContextmenu: (e: MouseEvent) => handleHeaderContextMenu(e, column)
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
