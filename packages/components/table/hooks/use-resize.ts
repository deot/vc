import { ref, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import { useDrag } from '@deot/vc-hooks';
import type { DragPoint } from '@deot/vc-hooks';
import { BODY_DRAGGING_CLASS, toRootOffset } from '../../drag';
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
 * - zone：拖拽区的宽度（px）；min：尺寸下限（px）
 * - side：拖动的边缘；size：尺寸；client：指针坐标；position：辅助线的定位属性
 */
const AXES = {
	row: { index: 0, zone: 5, min: 24, side: 'bottom', size: 'height', client: 'clientY', position: 'top', cursor: 'row-resize' },
	column: { index: 1, zone: 8, min: 30, side: 'right', size: 'width', client: 'clientX', position: 'left', cursor: 'col-resize' }
} as const;

type Axis = keyof typeof AXES;

type Zone = {
	axis: 'row';
	cell: HTMLElement;
	// 下缘对应的行：合并格为它跨过的最后一行
	rowIndex: number;
} | {
	axis: 'column';
	cell: HTMLElement;
	// 右缘对应的叶子列
	column: TableColumnNode;
};

type Session = {
	zone: Zone;
	// 行：所在行的数据
	row?: any;
	oldSize: number;
	// 按下时的指针坐标（行为 clientY，列为 clientX）
	start: number;
	// 边缘在表格根节点内的位置，辅助线从这里开始
	edge: number;
};

/**
 * 拖动调整行高与列宽（resizable 的两项）：表体单元格的下缘、表头叶子单元格的右缘为拖拽区，
 * 按下后显示辅助线，松开且尺寸有变化时写入并发出 row-resize / column-resize。
 * 只用鼠标；调整中置 states.dragging（不做 hover 高亮、不弹出提示、不发起拖拽排序），拖动过就吞掉松开后随之而来的 click
 * @param options 表格的 store、根节点与事件
 * @returns 根节点上的指针处理，两条辅助线与调整中的会话
 */
export const useResize = (options: Options) => {
	const { store, emit, tableWrapper } = options;
	const { layout } = store;
	const proxies = {
		row: ref<Nullable<HTMLElement>>(null),
		column: ref<Nullable<HTMLElement>>(null)
	};
	// 调整中的会话：有值时显示对应方向的辅助线
	const session = shallowRef<Nullable<Session>>(null);

	let zone: Nullable<Zone> = null;

	// 拖拽区的格子带 is-resize-zone：光标改为 row-resize / col-resize，优先于拖拽排序的 move 光标。
	// 每次都补上：格子的 class 重新渲染后会丢掉这个类
	const setZone = (next: Nullable<Zone>) => {
		zone && zone.cell !== next?.cell && zone.cell.classList.remove('is-resize-zone');
		next && !next.cell.classList.contains('is-resize-zone') && next.cell.classList.add('is-resize-zone');
		zone = next;
	};

	/**
	 * 指针是否落在单元格这一方向的边缘上
	 * @param cell 单元格
	 * @param e 鼠标事件
	 * @param axis 方向
	 * @returns 是否在拖拽区内
	 */
	const isNearEdge = (cell: HTMLElement, e: MouseEvent, axis: Axis) => {
		const { side, size, client, zone: width } = AXES[axis];
		const rect = cell.getBoundingClientRect();
		const distance = rect[side] - e[client];
		return rect[size] > 12 && distance >= 0 && distance <= width;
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
			if (!isNearEdge(cell, e, 'row')) return null;
			const rowspan = Number(cell.getAttribute('aria-rowspan')) || 1;
			return { axis: 'row', cell, rowIndex: Number(cell.dataset.row) + rowspan - 1 };
		}

		const th = columns ? resolveHeaderCell(target, root) : null;
		if (!th || !isNearEdge(th, e, 'column')) return null;
		// 只有叶子列：分组表头不在其中
		const column = findColumnByCell(store.states.columns, th);
		return column?.states.resizable ? { axis: 'column', cell: th, column } : null;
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
	 * @returns 尺寸（px），不低于下限
	 */
	const resolveSize = (current: Session, point: DragPoint) => {
		const { client, min } = AXES[current.zone.axis];
		return Math.max(current.oldSize + point[client] - current.start, min);
	};

	/**
	 * 写入新尺寸并发出事件
	 * @param current 调整中的会话
	 * @param size 新尺寸（px，取整）
	 * @param oldSize 原尺寸（px，取整）
	 */
	const commit = (current: Session, size: number, oldSize: number) => {
		const target = current.zone;
		if (target.axis === 'row') {
			layout.setRowHeight(current.row, size);
			emit('row-resize', { row: current.row, rowIndex: target.rowIndex, height: size, oldHeight: oldSize });
			return;
		}
		const { states } = target.column;
		states.width = states.minWidth = states.realWidth = size;
		// 拖过的列不再吸收剩余宽度
		states.resized = true;
		emit('column-resize', { column: states, width: size, oldWidth: oldSize });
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
			const proxy = proxies[target.axis].value;
			const row = target.axis === 'row' ? store.states.renderData[target.rowIndex] : void 0;
			if (!proxy || (target.axis === 'row' && row === undefined)) return false;

			const edge = target.cell.getBoundingClientRect()[side] - toRootOffset(tableWrapper.value!)[position];
			session.value = { zone: target, row, oldSize: measure(target), start: point[client], edge };
			proxy.style[position] = `${edge}px`;
			store.states.dragging = true;
			setBodyCursor(cursor);
		},
		move: (_, point: DragPoint) => {
			const current = session.value;
			const proxy = current && proxies[current.zone.axis].value;
			if (!proxy) return;
			proxy.style[AXES[current.zone.axis].position] = `${current.edge + resolveSize(current, point) - current.oldSize}px`;
		},
		end: (_, point: DragPoint) => {
			const current = session.value;
			reset();
			if (!current) return;
			const oldSize = Math.round(current.oldSize);
			const size = Math.round(resolveSize(current, point));
			size !== oldSize && commit(current, size, oldSize);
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

	return { proxies, session, handleMousemove, handleMouseleave, handleMousedown };
};
