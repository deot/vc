import { defineComponent, ref, getCurrentInstance, computed, inject, camelize, watch, Fragment } from 'vue';
import type { Nullable } from '@deot/helper-shared';

import { useStates } from '../store';
import { parseHeight } from '../utils';
import { Customer } from '../../customer';
import { RECYCLE_LIST_RESERVED_KEYS } from '../table-props';
import { getColumnLine } from '../table-column/table-column-config';
import { useRowHover, resolveCellEl } from '../hooks/use-row-hover';
import { useTextLineTooltip } from '../hooks/use-text-line-tooltip';
import { TableBodyBlock } from './table-body-block';
import type { TableBlock } from '../store/modules';
import type { TableCellEventPayload, TableComponents } from '../types';
import { useVNodeListMotion } from '../../transition/hooks/use-vnode-list-motion';
import type { ListMotion } from '../../transition/hooks/use-list-motion';
import { defineEvents } from '../../_internal/events';
import type { ScrollerScrollEvent } from '../../scroller/types';
import type { RecycleListLoadState } from '../../recycle-list/store/base-watcher';

interface Events {
	'scroll': [e: ScrollerScrollEvent];
	'load-change': [state: RecycleListLoadState];
}

const emits = defineEvents<Events>({ 'scroll': null, 'load-change': null });

export const TableBody = defineComponent({
	name: 'vc-table-body',
	props: {
		heightStyle: [Object, Array, String]
	},
	emits,
	setup(props, { emit, expose, slots }) {
		const instance = getCurrentInstance()!;
		const table: any = inject('vc-table');
		const { Scroller, RecycleList } = table.components as TableComponents;

		const states = useStates({
			list: 'list'
		});

		const target = ref();

		// ---------------------------------------------------------------------
		// 表体级事件委托：整个表体只挂一组监听，块（TableBodyBlock）只负责渲染
		// ---------------------------------------------------------------------
		const getRoot = () => {
			const el = instance.vnode.el;
			return el?.nodeType === 1 ? el as HTMLElement : null;
		};
		const hover = useRowHover(table, getRoot);
		const textLineTooltip = useTextLineTooltip({ mobile: table.mobile, open: table.components.Popover.open });

		/**
		 * 单元格事件的参数（同一次操作的 cell-* 与 row-* 共用一个对象）
		 *
		 * 行号、列号取自单元格的 data-row / data-column：行号即 renderData 的下标（树形表格为铺平后的可见行）
		 * @param cell 单元格元素
		 * @param e 委托在表体根节点上的事件
		 * @returns 事件参数；行或列已不存在时为 null
		 */
		const toPayload = (cell: Nullable<HTMLElement>, e: MouseEvent): Nullable<TableCellEventPayload> => {
			if (!cell) return null;
			const rowIndex = Number(cell.dataset.row);
			const columnIndex = Number(cell.dataset.column);
			const row = table.store.states.renderData[rowIndex];
			const column = table.store.states.columns[columnIndex]?.states;
			return row && column ? { row, rowIndex, column, columnIndex, cell, event: e } : null;
		};
		const resolveCell = (e: MouseEvent) => toPayload(resolveCellEl(e.target as Element, e.currentTarget as Element), e);

		// mouseover 冒泡 + 前后 cell 比较，合成 enter/leave 语义
		let activeCell: Nullable<TableCellEventPayload> = null;
		const leaveCell = (e: MouseEvent) => {
			if (!activeCell) return;
			table.emit('cell-mouseleave', { ...activeCell, event: e });
			activeCell = null;
		};

		const handleMouseOver = (e: MouseEvent) => {
			// 拖动中（拖拽排序、调整行高 / 列宽）不做 hover 高亮，也不弹出省略提示
			if (table.store.states.dragging) return;
			const cellEl = resolveCellEl(e.target as Element, e.currentTarget as Element);
			if (cellEl && cellEl === activeCell?.cell) return;
			leaveCell(e);
			const cell = toPayload(cellEl, e);
			// 移到单元格以外（展开行的内容、空白处）
			if (!cell) return hover.leave();
			activeCell = cell;
			hover.enter(cell.cell);
			table.emit('cell-mouseenter', cell);
			// 多行省略被截断时展示完整内容（移动端在点按时，见 handleEvent）
			table.mobile || showTextLine(cell);
		};

		const handleMouseLeave = (e: MouseEvent) => {
			leaveCell(e);
			hover.leave(true);
		};

		const showTextLine = (cell: TableCellEventPayload) => {
			textLineTooltip.open(cell.cell.querySelector('.vc-table__text-line'), getColumnLine(cell.column, 'line'), cell.cell);
		};

		const handleEvent = (e: MouseEvent, name: string) => {
			const cell = resolveCell(e);
			if (!cell) return;
			name === 'click' && table.store.row.set(cell.row);
			name === 'click' && table.mobile && showTextLine(cell);
			table.emit(`cell-${name}`, cell);
			table.emit(`row-${name}`, cell);
		};

		const listeners = {
			onClick: (e: MouseEvent) => handleEvent(e, 'click'),
			onDblclick: (e: MouseEvent) => handleEvent(e, 'dblclick'),
			onContextmenu: (e: MouseEvent) => handleEvent(e, 'contextmenu'),
			onMouseover: handleMouseOver,
			onMouseleave: handleMouseLeave,
			onMousemove: hover.track
		};

		const layout = table.layout;

		const scrollerOptions = computed(() => {
			// 流式高度下表体没有纵向溢出：横向滚动条挂到底部 dock 的锚点，随 dock 吸底
			// 传元素而非 selector：dock 随 affix 切换重建时跟随新锚点，也不会匹配到嵌套表格的锚点
			const fluid = !table.props.height && !table.props.maxHeight;
			const barAnchor = table.barAnchor.value;
			// 固定高度下轨道挂在表格根节点：横向轨道上移到合计行上方（合计行有 -1px 的上外边距），与流式高度一致
			const { footerHeight } = layout.states;
			return {
				trackOffsetX: [0, 0, fluid ? 0 : Math.max(footerHeight - 1, 0), 0],
				barTo: fluid ? barAnchor : `.${table.tableId}`,
				// 悬停整个表格（含已吸底的 dock）时显示滚动条
				barTriggerElement: `.${table.tableId}`,
				// 滚轮驱动：表头、固定列与表体在同一帧更新；RecycleList 默认原生滚动，这里固定开启
				wheel: true,
				native: false,
				always: false,
				// 锚点就绪前不渲染，避免轨道先落在表体内
				showBar: !fluid || !!barAnchor,
				stopPropagation: true,
				contentClass: ['vc-table__tbody', { 'is-virtual': layout.usesRecycleList.value }],
				contentStyle: {
					width: layout.states.bodyWidth ? layout.states.bodyWidth + 'px' : ''
				},
				trackOffsetY: [
					layout.states.headerHeight,
					0,
					-layout.states.headerHeight,
					0
				]
			};
		});

		/**
		 * 行高已知时块的尺寸可以直接算出：虚拟列表跳过隐藏池测量，一次构建全部行；合并块按行数计。
		 * 行高逐行给出（函数或有拖动调整过的行）时取块内各行之和，任一行没给出高度，整块照常测量。
		 * 展开行的内容高度事先不可知，与渲染后才展开的行一样，由渲染出来后的实测校正。
		 * 虚拟列表的数据项（row）是内部的渲染块，不对外暴露
		 */
		const estimateSize = computed(() => {
			const { rowHeight } = table.props;
			const { unit } = table.store.states;
			// 行高换算成 px 后与表体的 grid 行高一致；MRecycleList 的预估尺寸是 750 稿，再换算回去
			const toSize = (height: number) => (table.mobile ? height / unit : height);
			if (!layout.rowHeightVaries.value) {
				const height = parseHeight(rowHeight, unit);
				return height ? ({ row: block }: { row: any }) => toSize(block.rows.length * height) : void 0;
			}
			return ({ row: block }: { row: any }) => {
				let size = 0;
				for (let i = 0; i < block.rows.length; i++) {
					const height = layout.getRowHeight(block.rows[i].data, block.rowStart + i);
					if (!height) return void 0;
					size += height;
				}
				return toSize(size);
			};
		});

		// 透传给 RecycleList 的属性：Table 的默认批次与预渲染距离可被覆盖；保留键与事件被忽略（键名按 camelCase 比较，兼容 'buffer-count' 写法）
		// 表体由滚轮驱动，虚拟内容与滚动位置同帧更新，不需要 RecycleList 为原生滚动留的余量，overscan 固定为 50，渲染行数不变
		const recycleListOptions = computed(() => {
			const options = table.props.recycleListOptions || {};
			return Object.keys(options).reduce((pre, key) => {
				const name = camelize(key);
				if (!(RECYCLE_LIST_RESERVED_KEYS as readonly string[]).includes(name) && !/^on[A-Z]/.test(name)) {
					pre[name] = options[key];
				}
				return pre;
			}, { batchCount: 100, overscan: 50 } as Record<string, unknown>);
		});

		// ---------------------------------------------------------------------
		// 行动画（animated）：虚拟滚动时由 RecycleList 处理，否则为 motion
		// ---------------------------------------------------------------------
		// 块的 id 是首行的 primaryKey；没有 primaryKey 时是行号，认不出同一行，改为按块本身认（块按首行的行对象复用）
		const blockKey = computed(() => (table.props.primaryKey ? 'id' : void 0));
		const { motion, renderRows } = useVNodeListMotion<TableBlock>(() => states.list, {
			isEnabled: () => layout.animated.value && !layout.usesRecycleList.value,
			getPrimaryKey: () => blockKey.value,
			// 高度由行撑开时随行数过渡
			getFrame: getRoot
		});
		const getMotion = (): ListMotion | undefined => (layout.usesRecycleList.value ? target.value?.motion : motion);
		// 展开行只改变行高、不改变列表：由这里通知
		watch(
			() => table.store.states.expandMap,
			() => {
				const current = getMotion();
				current?.capture() && current.settle();
			},
			{ deep: true }
		);

		expose({ target, getMotion });

		// 空状态占位与 append 接在最后一行之后，随内容滚动，与普通列表一致。
		// 经 Customer 渲染：虚拟列表每滚过一行都会重新渲染，append 的内容不随之更新
		const listSlots = {
			default: ({ row }) => <TableBodyBlock store={row} />,
			footer: () => <Customer render={slots.default} />
		};

		return () => {
			const externalVirtualized = table.store.layout.externalVirtualized.value;
			if (table.store.layout.usesRecycleList.value) {
				const loadData = table.loadData.value;
				return (
					<div class="vc-table__body-wrapper" {...listeners}>
						<RecycleList
							{...recycleListOptions.value}
							ref={target}
							data={states.list}
							animated={layout.animated.value}
							primaryKey={blockKey.value}
							disabled={!loadData}
							loadData={loadData}
							fill={!externalVirtualized}
							scrollerOptions={scrollerOptions.value}
							estimateSize={estimateSize.value}
							onScroll={(e: any) => emit('scroll', e)}
							onLoadChange={(v: any) => emit('load-change', v)}
							onRowResize={externalVirtualized
								? table.refreshAffix
								: undefined}
							style={props.heightStyle}
						>
							{ listSlots }
						</RecycleList>
					</div>
				);
			}
			return (
				<Scroller
					ref={target}
					class="vc-table__body-wrapper"
					{
						...scrollerOptions.value
					}
					style={props.heightStyle}
					onScroll={(e: any) => emit('scroll', e)}
					{...listeners}
				>
					{
						// 直接渲染各块：grid 的行高由内容撑开、同一行的单元格高度天然一致，不用测高回写
						renderRows(states.list, block => (
							<Fragment key={block.id}>
								<TableBodyBlock store={block} />
							</Fragment>
						))
					}
					{slots.default?.()}
				</Scroller>
			);
		};
	}
});
