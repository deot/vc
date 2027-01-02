import { ref, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import { suppressClick, useDrag } from '@deot/vc-hooks';
import type { DragPoint } from '@deot/vc-hooks';
import { BODY_DRAGGING_CLASS, toRootOffset } from '../../_internal/drag';
import type { RootOffset } from '../../_internal/drag';
import { findColumnByCell, resolveBodyCell, resolveHeaderCell } from '../utils';
import type { Store } from '../store';
import type { TableColumnNode } from '../table-column/table-column-node';
import type { TableColumnResizePayload, TableRowResizePayload } from '../types';

type Options = {
	store: Store;
	emit: {
		(event: 'row-resize', payload: TableRowResizePayload): void;
		(event: 'column-resize', payload: TableColumnResizePayload): void;
	};
	tableWrapper: Ref<Nullable<HTMLElement>>;
};

/**
 * 两个方向的差异：行为表体单元格的下缘，列为表头叶子单元格的右缘
 * - index：在 resizable 中的位置
 * - zone：拖拽区在边线内侧的宽度（px）；outset：越过边线、落在相邻格子上的宽度（px）；min：尺寸下限（px）
 * - side：拖动的边缘；size：尺寸；client：指针坐标；position：辅助线的定位属性
 */
const AXES = {
	row: { index: 0, zone: 5, outset: 0, min: 24, side: 'bottom', size: 'height', client: 'clientY', position: 'top', cursor: 'row-resize' },
	column: { index: 1, zone: 8, outset: 4, min: 30, side: 'right', size: 'width', client: 'clientX', position: 'left', cursor: 'col-resize' }
} as const;

type Axis = keyof typeof AXES;

type Zone = {
	// 被调整的格子
	cell: HTMLElement;
	// 指针所在的格子：列宽越过边线时是相邻的格子，其余情况就是 cell
	target: HTMLElement;
} & ({
	axis: 'row';
	// 下缘对应的行：合并格为它跨过的最后一行
	rowIndex: number;
} | {
	axis: 'column';
	// 右缘对应的叶子列
	column: TableColumnNode;
});

type Session = {
	zone: Zone;
	// 行：所在行的数据
	row?: any;
	// 按下时的尺寸（px，取整）
	oldSize: number;
	// 按下时的指针坐标（行为 clientY，列为 clientX）
	start: number;
	// 边缘在表格根节点内的位置，辅助线从这里开始
	edge: number;
	// 表格根节点的坐标原点（视口坐标），用于把指针换算到根节点内
	origin: RootOffset;
	// 列：表头单元格的垂直中线在根节点内的位置，数值提示固定在表头里
	middle: number;
};

/**
 * 拖动调整行高与列宽（resizable 的两项）：表体单元格的下缘、表头叶子单元格的右缘为拖拽区，
 * 悬停时高亮表头的右缘，按下后显示辅助线与当前尺寸的数值，松开且尺寸有变化时写入并发出 row-resize / column-resize。
 * 只用鼠标；调整中置 states.dragging（不做 hover 高亮、不弹出提示、不发起拖拽排序），拖动过就吞掉松开后随之而来的 click
 * @param options 表格的 store、根节点与事件
 * @returns 根节点上的指针处理，两条辅助线、数值提示与调整中的会话
 */
export const useResize = (options: Options) => {
	const { store, emit, tableWrapper } = options;
	const { layout } = store;
	const proxies = {
		row: ref<Nullable<HTMLElement>>(null),
		column: ref<Nullable<HTMLElement>>(null)
	};
	// 数值提示：两个方向共用
	const label = ref<Nullable<HTMLElement>>(null);
	// 调整中的会话：有值时显示对应方向的辅助线与数值提示
	const session = shallowRef<Nullable<Session>>(null);

	let zone: Nullable<Zone> = null;

	/**
	 * 把标记类从旧格子移到新格子。每次都补上：格子的 class 重新渲染后会丢掉它
	 * @param name 类名
	 * @param old 旧格子
	 * @param next 新格子
	 */
	const moveClass = (name: string, old?: Nullable<HTMLElement>, next?: Nullable<HTMLElement>) => {
		old && old !== next && old.classList.remove(name);
		next && !next.classList.contains(name) && next.classList.add(name);
	};

	// 要高亮右缘的表头格：只有列宽，行高不高亮
	const getEdgeCell = (target: Nullable<Zone>) => (target?.axis === 'column' ? target.cell : null);

	// is-resize-zone 加在指针所在的格子上：光标改为 row-resize / col-resize，优先于拖拽排序的 move 光标；
	// is-resize-edge 加在被调整的表头格上：高亮它的右缘
	const setZone = (next: Nullable<Zone>) => {
		moveClass('is-resize-zone', zone?.target, next?.target);
		moveClass('is-resize-edge', getEdgeCell(zone), getEdgeCell(next));
		zone = next;
	};

	/**
	 * 指针是否落在单元格这一方向的边缘上
	 * @param rect 单元格的位置
	 * @param e 鼠标事件
	 * @param axis 方向
	 * @returns 是否在拖拽区内
	 */
	const isNearEdge = (rect: DOMRect, e: MouseEvent, axis: Axis) => {
		const { side, size, client, zone: width, outset } = AXES[axis];
		const distance = rect[side] - e[client];
		return rect[size] > 12 && distance >= -outset && distance <= width;
	};

	/**
	 * 右缘在指针旁的表头格：指针所在的格子，或指针刚越过边线时左边的格子。
	 * 左边的格子按坐标找，不按列序号：固定列盖住滚动列时，视觉上相邻的不是前一列
	 * @param th 指针所在的表头格
	 * @param e 鼠标事件
	 * @param root 表格根节点
	 * @returns 表头格；指针不在右缘旁时为 null
	 */
	const resolveEdgeCell = (th: HTMLElement, e: MouseEvent, root: HTMLElement) => {
		const rect = th.getBoundingClientRect();
		if (isNearEdge(rect, e, 'column')) return th;
		const { outset } = AXES.column;
		if (e.clientX - rect.left >= outset) return null;
		const prev = resolveHeaderCell(document.elementFromPoint?.(e.clientX - outset, e.clientY), root);
		return prev && isNearEdge(prev.getBoundingClientRect(), e, 'column') ? prev : null;
	};

	/**
	 * 指针所在的拖拽区
	 * @param e 鼠标事件
	 * @returns 拖拽区，不在拖拽区时为 null
	 */
	const hitTest = (e: MouseEvent): Nullable<Zone> => {
		const root = tableWrapper.value;
		const [rows, columns] = layout.resizable.value;
		const target = e.target as Element;
		if (!root) return null;

		const cell = rows ? resolveBodyCell(target, root) : null;
		if (cell) {
			if (!isNearEdge(cell.getBoundingClientRect(), e, 'row')) return null;
			const rowspan = Number(cell.getAttribute('aria-rowspan')) || 1;
			return { axis: 'row', cell, target: cell, rowIndex: Number(cell.dataset.row) + rowspan - 1 };
		}

		const th = columns ? resolveHeaderCell(target, root) : null;
		const edge = th && resolveEdgeCell(th, e, root);
		if (!edge) return null;
		// 只有叶子列：分组表头不在其中
		const column = findColumnByCell(store.states.columns, edge);
		return column?.states.resizable ? { axis: 'column', cell: edge, target: th, column } : null;
	};

	// 拖动中（含本身的调整）不改拖拽区
	const handleMousemove = (e: MouseEvent) => {
		store.states.dragging || setZone(hitTest(e));
	};

	const handleMouseleave = () => {
		store.states.dragging || setZone(null);
	};

	/**
	 * 当前尺寸：列取表头单元格的宽度；行取所在块 grid 计算后的行轨道，行高固定或由内容撑开都适用
	 * @param target 拖拽区
	 * @returns 尺寸（px）
	 */
	const measure = (target: Zone) => {
		const rect = target.cell.getBoundingClientRect();
		if (target.axis === 'column') return rect.width;
		const grid = target.cell.parentElement!;
		const tracks = getComputedStyle(grid).gridTemplateRows.split(' ').map(parseFloat);
		const height = tracks[target.rowIndex - Number(grid.dataset.rowStart)];
		return Number.isFinite(height) ? height : rect.height;
	};

	/**
	 * 指针位置对应的尺寸
	 * @param current 调整中的会话
	 * @param point 指针
	 * @returns 尺寸（px，取整），不低于下限；辅助线、数值提示与松开后写入的都是它
	 */
	const resolveSize = (current: Session, point: DragPoint) => {
		const { client, min } = AXES[current.zone.axis];
		return Math.max(Math.round(current.oldSize + point[client] - current.start), min);
	};

	/**
	 * 更新辅助线与数值提示：直接写 DOM，拖动中表格不重新渲染。
	 * 数值提示的坐标经 CSS 变量给出，与辅助线的间距、不超出表格的限制由样式负责
	 * @param current 调整中的会话
	 * @param point 指针
	 */
	const paint = (current: Session, point: DragPoint) => {
		const { axis } = current.zone;
		const proxy = proxies[axis].value;
		if (!proxy || !label.value) return;
		const size = resolveSize(current, point);
		const edge = current.edge + size - current.oldSize;
		const [x, y] = axis === 'column' ? [edge, current.middle] : [point.clientX - current.origin.left, edge];
		proxy.style[AXES[axis].position] = `${edge}px`;
		label.value.textContent = `${size}px`;
		label.value.style.setProperty('--vc-table-resize-x', `${x}px`);
		label.value.style.setProperty('--vc-table-resize-y', `${y}px`);
	};

	/**
	 * 写入新尺寸并发出事件
	 * @param current 调整中的会话
	 * @param size 新尺寸（px，取整）
	 */
	const commit = (current: Session, size: number) => {
		const { zone: target, oldSize } = current;
		if (target.axis === 'row') {
			layout.setRowHeight(current.row, size);
			emit('row-resize', { row: current.row, rowIndex: target.rowIndex, height: size, oldHeight: oldSize });
			return;
		}
		// 拖过的列不再吸收剩余宽度；新列宽经 update:columnLayout 发出
		target.column.setWidth(size);
		store.column.syncToParent();
		emit('column-resize', { column: target.column.states, width: size, oldWidth: oldSize });
		store.scheduleLayout();
	};

	/**
	 * 调整中 body 带拖拽的公用类，光标以 body 上带 !important 的内联光标为准：
	 * 指针移到自带光标的元素上（如可拖动行的 move、链接的 pointer）也保持 row-resize / col-resize
	 * @param cursor 光标；null 为结束
	 */
	const setBodyCursor = (cursor: Nullable<string>) => {
		const { body } = document;
		body.classList.toggle(BODY_DRAGGING_CLASS, !!cursor);
		cursor ? body.style.setProperty('cursor', cursor, 'important') : body.style.removeProperty('cursor');
	};

	const reset = () => {
		session.value = null;
		store.states.dragging = false;
		setBodyCursor(null);
		setZone(null);
	};

	const drag = useDrag({
		selectable: false,
		suppressClick: true,
		// 只从 handleMousedown 发起：拖拽区已判定
		start: (_, point: DragPoint) => {
			const target = zone!;
			const { side, client, position, cursor } = AXES[target.axis];
			const row = target.axis === 'row' ? store.states.renderData[target.rowIndex] : void 0;
			if (target.axis === 'row' && row === undefined) return false;

			const rect = target.cell.getBoundingClientRect();
			const origin = toRootOffset(tableWrapper.value!);
			session.value = {
				zone: target,
				row,
				oldSize: Math.round(measure(target)),
				start: point[client],
				edge: rect[side] - origin[position],
				origin,
				middle: rect.top + rect.height / 2 - origin.top
			};
			paint(session.value, point);
			store.states.dragging = true;
			setBodyCursor(cursor);
			// 右缘的高亮由辅助线接手：辅助线移走后原处不留线
			target.cell.classList.remove('is-resize-edge');
		},
		move: (_, point: DragPoint) => {
			session.value && paint(session.value, point);
		},
		end: (_, point: DragPoint) => {
			const current = session.value;
			reset();
			if (!current) return;
			// 表头右缘只用来调整列宽：原地按下松开也不当作点击表头（排序、选列）
			current.zone.axis === 'column' && suppressClick();
			const size = resolveSize(current, point);
			size !== current.oldSize && commit(current, size);
		},
		// mouseup 丢失时的指针位置不作数，放弃这次调整
		cancel: reset
	});

	/**
	 * 根节点的按下：落在拖拽区时开始调整。
	 * 按下时重新判定，不沿用上次 mousemove 的结果：松手后原地再按、滚动后内容换到指针下时都不会触发 mousemove
	 * @param e 鼠标事件
	 * @returns 是否已受理（受理后不再交给拖拽排序）
	 */
	const handleMousedown = (e: MouseEvent) => {
		if (store.states.dragging) return false;
		setZone(hitTest(e));
		if (!zone) return false;
		drag.listeners.onMousedown(e);
		return !!session.value;
	};

	// 关闭某一项：清掉它残留的拖拽区标记；关闭行高拖拽时，拖动调整过的行高一并清除
	watch([() => layout.resizable.value[0], () => layout.resizable.value[1]], ([rows]) => {
		rows || layout.rowHeights.clear();
		zone && !layout.resizable.value[AXES[zone.axis].index] && setZone(null);
	});

	return { proxies, label, session, handleMousemove, handleMouseleave, handleMousedown };
};
