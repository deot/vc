import { toRaw, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import { Utils } from '@deot/vc-shared';
import { clamp } from 'lodash-es';
import { ExternalCarrier } from '../../scroller/core/carrier';
import { VcError } from '../../vc';
import type { Store } from '../store';
import { flattenColumnNodes, getAllColumnNodes } from '../store/utils';
import type { TableColumnNode } from '../table-column/table-column-node';
import type { TableCellPosition } from '../types';
import { findColumnByCell, resolveBodyCell, resolveHeaderCell } from '../utils';
import {
	X_KEYS,
	Y_KEYS,
	autoScrollOuter,
	getEdgeDelta,
	getOuterRange,
	isInteractive,
	resolveOuterCarrier,
	useDragDrop
} from '../../drag';
import type { DragDropState } from '../../drag';

type Options = {
	store: Store;
	tableWrapper: Ref<Nullable<HTMLElement>>;
	headerWrapper: Ref<Nullable<HTMLElement>>;
	bottomWrapper: Ref<Nullable<HTMLElement>>;
	bodyXWrapper: Ref<Nullable<HTMLElement>>;
	// 表体的虚拟列表（RecycleList，有 height 或外部虚拟化时）：定位未渲染的行
	scroller: ComputedRef<any>;
	usesRecycleList: ComputedRef<boolean>;
};

/**
 * 按下的位置：
 * 	- cell：普通列单元格，拖动框选；
 * 	- row：序号列（type="index"）单元格，选整行，拖动扩展行；
 * 	- column：表头格，选它覆盖的叶子列，拖动扩展列；
 * 	- all：序号列的表头，全选
 */
type Source = {
	kind: 'cell' | 'row' | 'column' | 'all';
	position: TableCellPosition;
	// column：按下的表头覆盖的叶子列 [起, 止]（分组表头为全部子列）；Shift 扩展时为锚点所在列
	columns: [number, number];
};

type Session = {
	// 表体自身的纵向 / 横向滚动，表格外的纵向滚动（页面或外层容器）
	y: ExternalCarrier;
	x: ExternalCarrier;
	outer: ExternalCarrier;
};

type State = DragDropState<Source, Session>;

/**
 * 单元格元素的坐标（合并格为锚点）
 * @param cell 单元格
 * @returns 坐标
 */
const toPosition = (cell: HTMLElement): TableCellPosition => ({
	rowIndex: Number(cell.dataset.row),
	columnIndex: Number(cell.dataset.column)
});

/**
 * 区域选择的指针交互（rangeSelectable）：
 * 	- 按下即选中（Shift 从锚点扩展，Ctrl / Cmd 追加区域）并提交；拖动超过阈值后逐帧扩展，松开再提交一次；
 * 	- 表头格选整列（分组表头为全部子列），序号列的格子选整行、表头全选；
 * 	  可拖拽排序的列（draggable 第二项）不带修饰键按下时交给列拖拽，未拖动的点击才选列；
 * 	- 终点按指针坐标逐帧命中，不靠 mouseover：指针在表体外时钳到可见表体内，自动滚动时终点随滚动继续变化；
 * 	- 横纵两个方向各自靠近边缘时自动滚动，纵向滚到头后交给外层（页面）滚动；
 * 	  横向还能滚动时钳制范围不含固定列（先把列滚出来），滚到头后才能扩展进固定列；
 * 	- Esc、失焦结束拖动，保留当前区域（区域本身不撤销）；拖动过后吞掉紧随的 click，不触发 cell-click / row-click。
 * 生命周期沿用行 / 列拖拽的 useDragDrop（阈值、每帧更新、滚动时重算、Esc、失焦）
 * @param options store 与表格各部分的节点
 * @returns 根节点上的按下处理
 */
export const useRangeSelect = (options: Options) => {
	const { store, tableWrapper, headerWrapper, bottomWrapper, bodyXWrapper, scroller, usesRecycleList } = options;

	/**
	 * 可拖拽排序的列：不带修饰键按下时交给列拖拽
	 * @param column 列节点
	 * @returns 是否可拖拽
	 */
	const isColumnDraggable = (column: TableColumnNode) => {
		const { drag } = store;
		return drag.draggable.value[1] && drag.canDragColumn(column);
	};

	/**
	 * 表头格对应的列与它覆盖的叶子列
	 * @param target 按下的元素
	 * @returns 列与叶子列 [起, 止]；不在本表表头格上（或在交互元素上）时为 null
	 */
	const resolveHeader = (target: HTMLElement) => {
		const root = tableWrapper.value!;
		const cell = resolveHeaderCell(target, root);
		if (!cell || isInteractive(target, cell)) return null;
		const column = findColumnByCell(getAllColumnNodes(store.states._columns), cell);
		if (!column) return null;
		const { columns } = store.states;
		const leaves = flattenColumnNodes([column]).map(leaf => columns.indexOf(leaf)).filter(index => index >= 0);
		if (!leaves.length) return null;
		return { column, columns: [leaves[0], leaves[leaves.length - 1]] as [number, number] };
	};

	/**
	 * 按下的位置：本表表体的普通列、序号列单元格，或表头格（交互元素除外）
	 * @param target 按下的元素
	 * @param e 按下事件（触摸时为触点，不带修饰键）
	 * @param e.clientX ~
	 * @param e.clientY ~
	 * @returns 按下的位置；不能发起时为 null
	 */
	const resolve = (target: HTMLElement, e: { clientX: number; clientY: number }) => {
		const root = tableWrapper.value;
		if (!store.range.enabled || !root || !target?.closest) return null;
		const { columns } = store.states;
		const cell = resolveBodyCell(target, root);
		if (cell) {
			if (isInteractive(target, cell)) return null;
			const position = toPosition(cell);
			const type = columns[position.columnIndex]?.states.type;
			if (type !== 'default' && type !== 'index') return null;
			const kind = type === 'index' ? 'row' : 'cell';
			return { source: { kind, position, columns: [position.columnIndex, position.columnIndex] } as Source, byHandle: false };
		}

		const header = resolveHeader(target);
		if (!header) return null;
		const { column, columns: [first, last] } = header;
		const { shiftKey, metaKey, ctrlKey } = e as MouseEvent;
		const modified = shiftKey || metaKey || ctrlKey;
		// 可拖拽排序的列：不带修饰键的按下交给列拖拽，点击时再选列（见 handleClick）
		if (!modified && isColumnDraggable(column)) return null;
		const isIndex = first === last && columns[first]?.states.type === 'index';
		// 只有选择、展开、把手列的表头不发起（区域可以经过它们）
		if (!isIndex && !columns.slice(first, last + 1).some(leaf => leaf.states.type === 'default')) return null;
		const position = { rowIndex: 0, columnIndex: first };
		return { source: { kind: isIndex ? 'all' : 'column', position, columns: [first, last] } as Source, byHandle: false };
	};

	/**
	 * 表体的可见范围（视口坐标）：
	 * 纵向为表体视口、外层滚动视口的交集，去掉吸顶表头与吸底 dock；横向为表体视口，scroll 为去掉左右固定列后的部分
	 * @param session 拖动会话
	 * @returns 可见范围；表体不存在时为 null
	 */
	const getVisible = (session: Session) => {
		const body = bodyXWrapper.value;
		if (!body) return null;
		const rect = body.getBoundingClientRect();
		const range = getOuterRange(rect, session.outer);
		let { top, bottom } = range;
		headerWrapper.value && (top = Math.max(top, headerWrapper.value.getBoundingClientRect().bottom));
		const dock = bottomWrapper.value?.getBoundingClientRect();
		// dock 为空（无横向滚动条、无合计行）时高度为 0，不参与计算
		dock && dock.height > 0 && (bottom = Math.min(bottom, dock.top));

		const { columnOffsets, fixedBounds } = store.layout;
		const offsets = columnOffsets.value;
		const [leftCount, rightStart] = fixedBounds.value;
		const left = rect.left;
		const right = rect.left + body.clientWidth;
		const scrollLeft = Math.min(left + offsets[leftCount], right);
		const scrollRight = Math.max(right - (offsets[offsets.length - 1] - offsets[rightStart]), scrollLeft);
		return {
			outer: { ...range, top, bottom: Math.max(top, bottom) },
			top,
			bottom: Math.max(top, bottom),
			left,
			right,
			scrollLeft,
			scrollRight
		};
	};

	/**
	 * 横坐标所在的叶子列（按列宽计算，不依赖渲染）：左右固定列按各自的位置，其余按表体的横向滚动换算
	 * @param x 横坐标（已钳到可见表体内）
	 * @param visible 可见范围
	 * @param visible.left ~
	 * @param visible.right ~
	 * @returns 叶子列
	 */
	const getColumnAt = (x: number, visible: { left: number; right: number }) => {
		const offsets = store.layout.columnOffsets.value;
		const [leftCount, rightStart] = store.layout.fixedBounds.value;
		const count = offsets.length - 1;
		const total = offsets[count];
		const fromLeft = x - visible.left;
		const fromRight = visible.right - x;
		let position: number;
		let from: number;
		let to: number;
		if (fromLeft < offsets[leftCount]) {
			[position, from, to] = [fromLeft, 0, leftCount];
		} else if (rightStart < count && fromRight <= total - offsets[rightStart]) {
			[position, from, to] = [total - fromRight, rightStart, count];
		} else {
			[position, from, to] = [fromLeft + (bodyXWrapper.value?.scrollLeft || 0), leftCount, rightStart];
		}
		// 区间内左缘不超过 position 的最后一列
		const index = from + Utils.bisectLast(to - from, i => offsets[from + i] <= position);
		return clamp(index, from, Math.max(from, to - 1));
	};

	/**
	 * 指针下（钳到可见表体内）的单元格；被浮层、滚动条遮住时取其下方的本表单元格
	 * @param x 横坐标
	 * @param y 纵坐标
	 * @returns 坐标；不在单元格上（如展开行的内容）时为 null
	 */
	const hitTest = (x: number, y: number) => {
		const root = tableWrapper.value;
		if (!root) return null;
		const stack = document.elementsFromPoint?.(x, y) || [document.elementFromPoint(x, y)];
		// 不在根节点处停下：表格的伪边框（::before / ::after）按根节点命中，叠在边缘的单元格之上
		for (const el of stack) {
			const cell = resolveBodyCell(el, root);
			if (cell) return toPosition(cell);
		}
		return null;
	};

	const activate = (): Nullable<Session> => {
		const root = tableWrapper.value;
		const body = bodyXWrapper.value;
		if (!root || !body) return null;
		// 悬停高亮、调整尺寸在拖动中停用
		store.states.dragging = true;
		return {
			y: new ExternalCarrier(body, Y_KEYS),
			x: new ExternalCarrier(body, X_KEYS),
			outer: resolveOuterCarrier(root)
		};
	};

	const update = (current: State, session: Session) => {
		const visible = getVisible(session);
		if (!visible) return false;
		const { clientX, clientY } = current;

		const dx = getEdgeDelta(clientX, visible.scrollLeft, visible.scrollRight);
		// 选列时只横向滚动：指针在表头里，纵向的边缘判断没有意义
		const dy = current.source.kind === 'column' ? 0 : getEdgeDelta(clientY, visible.top, visible.bottom);
		const scrolledX = !!dx && session.x.scrollBy(dx);
		const scrolledY = !!dy && (session.y.scrollBy(dy) || autoScrollOuter(session.outer, visible.outer, clientY));

		// 横向还能朝指针方向滚动时不进入固定列
		const { mainOffset, scrollSize, clientSize } = session.x;
		const canLeft = mainOffset > 0.5;
		const canRight = mainOffset < scrollSize - clientSize - 0.5;
		const minX = (canLeft && clientX < visible.scrollLeft ? visible.scrollLeft : visible.left) + 1;
		const maxX = (canRight && clientX > visible.scrollRight ? visible.scrollRight : visible.right) - 1;
		const minY = visible.top + 1;
		const x = clamp(clientX, minX, Math.max(minX, maxX));
		const y = clamp(clientY, minY, Math.max(minY, visible.bottom - 1));
		extendTo(current.source, x, y, visible);

		return scrolledX || scrolledY;
	};

	/**
	 * 按坐标扩展最后一个区域：格子扩展到指针下的格子，行、列扩展到指针所在的行、列
	 * @param source 按下的位置
	 * @param x 横坐标（已钳到可见表体内）
	 * @param y 纵坐标（已钳到可见表体内）
	 * @param visible 可见范围
	 * @param visible.left ~
	 * @param visible.right ~
	 */
	const extendTo = (source: Source, x: number, y: number, visible: { left: number; right: number }) => {
		const { range } = store;
		if (source.kind === 'all') return;
		if (source.kind === 'column') {
			const [first, last] = source.columns;
			const to = getColumnAt(x, visible);
			// 分组表头：区域始终包住按下的整组，朝指针一侧扩展
			to < first ? range.selectColumns(last, to, 'last') : range.selectColumns(first, Math.max(to, last), 'last');
			return;
		}
		const cell = hitTest(x, y);
		if (!cell) return;
		source.kind === 'row'
			? range.selectRows(range.anchor?.rowIndex ?? source.position.rowIndex, cell.rowIndex, 'last')
			: range.extend(cell);
	};

	const finish = () => {
		store.states.dragging = false;
		store.range.commit();
	};

	const drag = useDragDrop<Source, Session>({
		resolve,
		activate,
		start: () => {},
		update,
		finish,
		cursor: 'cell'
	});

	/**
	 * 吞掉紧随按下的一次右键菜单：macOS 上 Ctrl + 按下即右键，按下后浏览器紧接着派发 contextmenu。
	 * 这次按下已用于追加区域，不弹浏览器菜单，也不发 cell-contextmenu / row-contextmenu；
	 * 松开（或下一次按下）时撤掉，之后的右键照常
	 */
	const suppressContextmenu = () => {
		const handleContextmenu = (e: Event) => {
			e.preventDefault();
			e.stopImmediatePropagation();
			remove();
		};
		/**
		 * 撤掉监听
		 */
		function remove() {
			window.removeEventListener('contextmenu', handleContextmenu, true);
			window.removeEventListener('mouseup', remove, true);
		}
		window.addEventListener('contextmenu', handleContextmenu, true);
		window.addEventListener('mouseup', remove, true);
	};

	/**
	 * 按下（或点击可拖拽排序的表头）时选中：Shift 从锚点扩展最后一个区域，Ctrl / Cmd 追加一个区域
	 * @param source 按下的位置
	 * @param e 鼠标事件
	 */
	const selectSource = (source: Source, e: MouseEvent) => {
		const { range } = store;
		const { anchor } = range;
		const extend = e.shiftKey && !!anchor;
		const mode = extend ? 'last' : e.metaKey || e.ctrlKey ? 'append' : 'replace';
		const [first, last] = source.columns;
		switch (source.kind) {
			case 'all':
				range.selectAll();
				break;
			case 'row':
				range.selectRows(extend ? anchor!.rowIndex : source.position.rowIndex, source.position.rowIndex, mode);
				break;
			case 'column':
				if (extend) {
					// 之后拖动时从锚点所在列扩展
					source.columns = [anchor!.columnIndex, anchor!.columnIndex];
					range.selectColumns(anchor!.columnIndex, anchor!.columnIndex <= first ? last : first, 'last');
				} else {
					range.selectColumns(first, last, mode);
				}
				break;
			default:
				extend ? range.extend(source.position) : range.select(source.position, mode === 'append');
		}
		range.commit();
	};

	/**
	 * 鼠标按下：选中、扩展或追加，随后交给拖动
	 * @param e 根节点上的 mousedown
	 * @returns 是否由区域选择处理
	 */
	const handleMousedown = (e: MouseEvent) => {
		if (!drag.handleMousedown(e)) return false;
		selectSource(drag.getState()!.source, e);
		e.ctrlKey && suppressContextmenu();
		return true;
	};

	/**
	 * 点击可拖拽排序的表头（未拖动）：选列。拖动过后的点击已被列拖拽吞掉；带修饰键的按下已在 handleMousedown 处理
	 * @param e 根节点上的 click
	 */
	const handleClick = (e: MouseEvent) => {
		const root = tableWrapper.value;
		if (!store.range.enabled || !root || e.shiftKey || e.metaKey || e.ctrlKey) return;
		const header = resolveHeader(e.target as HTMLElement);
		if (!header || !isColumnDraggable(header.column)) return;
		const [first, last] = header.columns;
		selectSource({ kind: 'column', position: { rowIndex: 0, columnIndex: first }, columns: [first, last] }, e);
	};

	/**
	 * 把格子滚进可见范围（键盘移动后）：横向按列宽计算，左右固定列不需要滚动；纵向按渲染出来的格子，
	 * 行不在渲染范围内（虚拟列表）时先用 RecycleList 定位它所在的块，下一帧再贴近
	 * @param position 格子（合并格取整块）
	 */
	const scrollToCell = (position: TableCellPosition) => {
		const root = tableWrapper.value;
		const body = bodyXWrapper.value;
		if (!root || !body) return;
		const merge = store.block.getMergeAt(position.rowIndex, position.columnIndex);
		const top = merge ? merge.rowIndex : position.rowIndex;
		const left = merge ? merge.columnIndex : position.columnIndex;
		const right = merge ? left + merge.colspan - 1 : left;

		// 横向：非固定列的可见窗口（内容坐标）去掉左右固定列
		const offsets = store.layout.columnOffsets.value;
		const [leftCount, rightStart] = store.layout.fixedBounds.value;
		const total = offsets[offsets.length - 1];
		if (left >= leftCount && right < rightStart) {
			const start = body.scrollLeft + offsets[leftCount];
			const end = body.scrollLeft + body.clientWidth - (total - offsets[rightStart]);
			// 比可见窗口宽时左缘对齐
			const delta = offsets[left] < start
				? offsets[left] - start
				: offsets[right + 1] > end ? Math.min(offsets[right + 1] - end, offsets[left] - start) : 0;
			delta && (body.scrollLeft += delta);
		}

		// 纵向：渲染出来的格子与可见范围比较（吸顶表头、吸底 dock、外层视口）
		const adjust = () => {
			const cell = Array.from(root.querySelectorAll<HTMLElement>(`.vc-table__tbody .vc-table__td[data-row="${top}"]`))
				.find(el => el.closest('.vc-table') === root && (el.dataset.column === `${left}` || !merge));
			if (!cell) return false;
			const session = { y: new ExternalCarrier(body, Y_KEYS), x: new ExternalCarrier(body, X_KEYS), outer: resolveOuterCarrier(root) };
			const visible = getVisible(session);
			if (!visible) return true;
			const rect = cell.getBoundingClientRect();
			const delta = rect.top < visible.top
				? rect.top - visible.top
				: rect.bottom > visible.bottom ? Math.min(rect.bottom - visible.bottom, rect.top - visible.top) : 0;
			delta && (session.y.scrollBy(delta) || session.outer.scrollBy(delta));
			return true;
		};
		if (adjust() || !usesRecycleList.value) return;
		const { list } = toRaw(store.states);
		const index = Utils.bisectLast(list.length, i => list[i].rowStart <= top);
		if (index < 0) return;
		scroller.value?.scrollToIndex?.(index, { align: 'nearest' });
		requestAnimationFrame(adjust);
	};

	// 整行拖拽与区域选择同时开启却没有把手列：整行拖拽无从发起
	watch(
		() => store.range.enabled
			&& store.drag.draggable.value[0]
			&& !!store.states.columns.length
			&& !store.states.columns.some(column => column.states.type === 'drag'),
		v => v && new VcError('table', 'rangeSelectable 开启时整行拖拽只能从 type="drag" 的把手列发起，请添加把手列')
	);

	return { handleMousedown, handleClick, scrollToCell };
};
