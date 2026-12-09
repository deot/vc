import { ref, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import { useDrag } from '@deot/vc-hooks';
import type { DragPoint } from '@deot/vc-hooks';
import { suppressClick, toRootOffset } from '../../drag';
import { resolveBodyCell } from '../utils';
import type { Store } from '../store';
import type { TableRowResizePayload } from '../types';

type Options = {
	store: Store;
	emit: (event: 'row-resize', payload: TableRowResizePayload) => void;
	tableWrapper: Ref<Nullable<HTMLElement>>;
};

// 单元格下缘的拖拽区高度（px）
const ZONE_SIZE = 5;
// 行高下限（px）
const MIN_HEIGHT = 24;

type Zone = {
	cell: HTMLElement;
	// 下缘对应的行：合并格为它跨过的最后一行
	rowIndex: number;
};

type Session = Zone & {
	row: any;
	oldHeight: number;
	startY: number;
	// 行的下缘在表格根节点内的纵向位置，辅助线从这里开始
	bottom: number;
};

/**
 * 拖动调整行高（resizable 第一项）：表体单元格的下缘为拖拽区，按下后显示横向辅助线，松开后写入行高并发出 row-resize。
 * 只用鼠标；调整中置 states.dragging（不做 hover 高亮、不弹出提示、不发起拖拽排序），松开后吞掉随之而来的 click
 * @param options 表格的 store、根节点与事件
 * @returns 根节点上的指针处理，辅助线与调整中的会话
 */
export const useRowResize = (options: Options) => {
	const { store, emit, tableWrapper } = options;
	const { layout } = store;
	const proxy = ref<Nullable<HTMLElement>>(null);
	// 调整中的会话：有值时显示辅助线
	const session = shallowRef<Nullable<Session>>(null);

	let zone: Nullable<Zone> = null;

	// 拖拽区的格子带 is-resize-zone：光标改为 row-resize，优先于整行拖拽的 move 光标
	const setZone = (next: Nullable<Zone>) => {
		if (zone?.cell !== next?.cell) {
			zone?.cell.classList.remove('is-resize-zone');
			next?.cell.classList.add('is-resize-zone');
		}
		zone = next;
	};

	/**
	 * 指针所在的拖拽区
	 * @param e 鼠标事件
	 * @returns 拖拽区，不在拖拽区时为 null
	 */
	const hitTest = (e: MouseEvent): Nullable<Zone> => {
		const root = tableWrapper.value;
		const cell = root && resolveBodyCell(e.target as Element, root);
		if (!cell) return null;
		const rect = cell.getBoundingClientRect();
		const distance = rect.bottom - e.clientY;
		if (rect.height <= 12 || distance < 0 || distance > ZONE_SIZE) return null;
		const rowspan = Number(cell.getAttribute('aria-rowspan')) || 1;
		return { cell, rowIndex: Number(cell.dataset.row) + rowspan - 1 };
	};

	// 拖动中（含本身的调整）不改拖拽区
	const handleMousemove = (e: MouseEvent) => {
		store.states.dragging || setZone(hitTest(e));
	};

	const handleMouseleave = () => {
		store.states.dragging || setZone(null);
	};

	/**
	 * 行当前的高度：取所在块 grid 计算后的行轨道，行高固定或由内容撑开都适用
	 * @param target 拖拽区
	 * @returns 行高（px）
	 */
	const measureRow = (target: Zone) => {
		const grid = target.cell.parentElement!;
		const tracks = getComputedStyle(grid).gridTemplateRows.split(' ').map(parseFloat);
		const height = tracks[target.rowIndex - Number(grid.dataset.rowStart)];
		return Number.isFinite(height) ? height : target.cell.getBoundingClientRect().height;
	};

	/**
	 * 指针位置对应的行高
	 * @param current 调整中的会话
	 * @param point 指针
	 * @returns 行高（px），不低于下限
	 */
	const resolveHeight = (current: Session, point: DragPoint) => {
		return Math.max(current.oldHeight + point.clientY - current.startY, MIN_HEIGHT);
	};

	const reset = () => {
		session.value = null;
		store.states.dragging = false;
		document.body.style.cursor = '';
		setZone(null);
	};

	const drag = useDrag({
		selectable: false,
		// 只从 handleMousedown 发起：拖拽区已判定
		start: (_, point: DragPoint) => {
			const row = store.states.renderData[zone!.rowIndex];
			if (!proxy.value || row === undefined) return false;
			const bottom = zone!.cell.getBoundingClientRect().bottom - toRootOffset(tableWrapper.value!).top;
			session.value = { ...zone!, row, oldHeight: measureRow(zone!), startY: point.clientY, bottom };
			proxy.value.style.top = `${bottom}px`;
			store.states.dragging = true;
			document.body.style.cursor = 'row-resize';
		},
		move: (_, point: DragPoint) => {
			const current = session.value;
			if (!current || !proxy.value) return;
			proxy.value.style.top = `${current.bottom + resolveHeight(current, point) - current.oldHeight}px`;
		},
		end: (_, point: DragPoint) => {
			const current = session.value;
			const root = tableWrapper.value;
			reset();
			if (!current) return;
			// 拖动过才吞掉 click；原地按下松开仍是一次普通的点击
			point.clientY !== current.startY && root && suppressClick(root);
			const oldHeight = Math.round(current.oldHeight);
			const height = Math.round(resolveHeight(current, point));
			if (height === oldHeight) return;
			layout.setRowHeight(current.row, height);
			emit('row-resize', { row: current.row, rowIndex: current.rowIndex, height, oldHeight });
		},
		// mouseup 丢失时的指针位置不作数，放弃这次调整
		cancel: reset
	});

	/**
	 * 根节点的按下：落在拖拽区时开始调整行高。
	 * 按下时重新判定，不沿用上次 mousemove 的结果：松手后原地再按、滚动后内容换到指针下时都不会触发 mousemove
	 * @param e 鼠标事件
	 * @returns 是否已受理（受理后不再交给拖拽排序）
	 */
	const handleMousedown = (e: MouseEvent) => {
		if (!layout.resizable.value[0] || store.states.dragging) return false;
		setZone(hitTest(e));
		if (!zone) return false;
		drag.listeners.onMousedown(e);
		return !!session.value;
	};

	// 关闭行高拖拽：拖动调整过的行高一并清除，并清掉残留的拖拽区标记
	watch(() => layout.resizable.value[0], (v) => {
		if (v) return;
		layout.rowHeights.clear();
		setZone(null);
	});

	return { proxy, session, handleMousemove, handleMouseleave, handleMousedown };
};
