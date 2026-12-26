import { clamp, cloneDeep, escape, isEqual } from 'lodash-es';
import type { Nullable } from '@deot/helper-shared';
import { isPlainType } from '../../table-column/table-column-config';
import type { Store } from '../store';
import type { TableCellPosition, TableRange, TableRangeChangePayload } from '../../types';

// 区域的矩形（闭区间）
export type TableRangeRect = { top: number; bottom: number; left: number; right: number };
type Rect = TableRangeRect;

// 区域变化的监听：参数为变化前的矩形与锚点（表体据此只刷新变化了的行）
type Listener = (previous: Rect[], previousAnchor: Nullable<TableCellPosition>) => void;

// 写入方式：replace 替换全部；append 追加一个；last 改写最后一个（拖动、Shift 扩展）
type Mode = 'replace' | 'append' | 'last';

type MoveOptions = {
	// Shift：移动另一端，扩展最后一个区域
	extend?: boolean;
	// Ctrl / Cmd：一直移到边缘
	jump?: boolean;
};

// 不在区域里的格子：渲染时每格都会取，共用一个空数组
const NONE: string[] = [];

/**
 * 区域的矩形（区域写入时已钳到边界、按合并块扩展过）
 * @param range 区域
 * @param range.start ~
 * @param range.end ~
 * @returns 矩形
 */
const toRectOf = ({ start, end }: TableRange): Rect => ({
	top: Math.min(start.rowIndex, end.rowIndex),
	bottom: Math.max(start.rowIndex, end.rowIndex),
	left: Math.min(start.columnIndex, end.columnIndex),
	right: Math.max(start.columnIndex, end.columnIndex)
});

/**
 * 按电子表格的规则写成 TSV：含制表符、换行或引号的格子用引号包住，引号写两遍
 * @param data 单元格文本，按行
 * @returns TSV 文本
 */
export const toText = (data: string[][]) => data
	.map(row => row.map(v => (/[\t\n\r"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join('\t'))
	.join('\n');

/**
 * 写成 HTML 表格（粘贴到电子表格、文档时保留行列）
 * @param data 单元格文本，按行
 * @returns HTML
 */
export const toHTML = (data: string[][]) => {
	const rows = data.map(row => `<tr>${row.map(v => `<td>${escape(v).replace(/\r?\n/g, '<br>')}</td>`).join('')}</tr>`);
	return `<table><tbody>${rows.join('')}</tbody></table>`;
};

/**
 * 区域选择（rangeSelectable）的模型：区域、锚点与另一端、命中与取值。
 * 状态不是响应式的：渲染时按需读取（块被回收、滚入视区时自带正确的类名），变化时由表体局部刷新已渲染的格子，
 * 拖动中每帧变化不会让块重渲染。
 * 只在提交（commit）时发出 update:ranges / range-change，拖动过程中不刷父组件
 */
export class Range {
	store: Store;

	// 已钳到边界、按合并块扩展过的区域；start 在锚点一侧
	ranges: TableRange[] = [];

	// 最后一个区域的锚点（活动格）与另一端（Shift 扩展、键盘移动的落点），保留按下的原始格子
	anchor: Nullable<TableCellPosition> = null;
	head: Nullable<TableCellPosition> = null;

	// 与 ranges 一一对应的矩形（由 ranges 得出）
	rects: Rect[] = [];

	// 上次发出（或外部写入）的区域：提交时与它比较
	emitted: TableRange[] = [];

	listeners = new Set<Listener>();

	constructor(store: Store) {
		this.store = store;
	}

	get enabled() {
		return !!this.store.table.props.rangeSelectable && !this.store.mobile;
	}

	get rowCount() {
		return this.store.states.renderData.length;
	}

	get columnCount() {
		return this.store.states.columns.length;
	}

	/**
	 * 两个格子张成的矩形：钳到边界，再反复扩展到包住相交的合并块
	 * @param a 一端
	 * @param b 另一端
	 * @returns 矩形；表格为空时为 null
	 */
	toRect(a: TableCellPosition, b: TableCellPosition): Nullable<Rect> {
		const rows = this.rowCount;
		const columns = this.columnCount;
		if (!rows || !columns) return null;
		const rect = {
			top: clamp(Math.min(a.rowIndex, b.rowIndex), 0, rows - 1),
			bottom: clamp(Math.max(a.rowIndex, b.rowIndex), 0, rows - 1),
			left: clamp(Math.min(a.columnIndex, b.columnIndex), 0, columns - 1),
			right: clamp(Math.max(a.columnIndex, b.columnIndex), 0, columns - 1)
		};

		// 合并块与矩形相交但没被包住：扩展后可能又碰到新的合并块，直到不再变化
		let changed = true;
		while (changed) {
			changed = false;
			this.store.block.forEachMerge((rowIndex, columnIndex, rowspan, colspan) => {
				const bottom = rowIndex + rowspan - 1;
				const right = columnIndex + colspan - 1;
				if (rowIndex > rect.bottom || bottom < rect.top || columnIndex > rect.right || right < rect.left) return;
				if (rowIndex < rect.top) (rect.top = rowIndex, changed = true);
				if (bottom > rect.bottom) (rect.bottom = bottom, changed = true);
				if (columnIndex < rect.left) (rect.left = columnIndex, changed = true);
				if (right > rect.right) (rect.right = right, changed = true);
			});
		}
		return rect;
	}

	/**
	 * 矩形写成区域：start 取锚点一侧的角，end 取对角（按另一端相对锚点的方向）
	 * @param rect 矩形
	 * @param anchor 锚点
	 * @param head 另一端
	 * @returns 区域
	 */
	toRange(rect: Rect, anchor: TableCellPosition, head: TableCellPosition): TableRange {
		const down = head.rowIndex >= anchor.rowIndex;
		const right = head.columnIndex >= anchor.columnIndex;
		return {
			start: { rowIndex: down ? rect.top : rect.bottom, columnIndex: right ? rect.left : rect.right },
			end: { rowIndex: down ? rect.bottom : rect.top, columnIndex: right ? rect.right : rect.left }
		};
	}

	/**
	 * 写入状态（内部变化统一走这里）
	 * @param ranges 区域
	 * @param anchor 锚点
	 * @param head 另一端
	 */
	apply(ranges: TableRange[], anchor: Nullable<TableCellPosition>, head: Nullable<TableCellPosition>) {
		const previous = this.rects;
		const previousAnchor = this.anchor;
		this.ranges = ranges;
		this.rects = ranges.map(toRectOf);
		this.anchor = anchor;
		this.head = head;
		this.listeners.forEach(listener => listener(previous, previousAnchor));
	}

	/**
	 * 监听区域变化
	 * @param listener 监听
	 * @returns 取消监听
	 */
	subscribe(listener: Listener) {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	}

	/**
	 * 改写最后一个区域（或追加一个）
	 * @param anchor 锚点
	 * @param head 另一端
	 * @param mode 写入方式
	 */
	put(anchor: TableCellPosition, head: TableCellPosition, mode: Mode) {
		const rect = this.toRect(anchor, head);
		if (!rect) return;
		const range = this.toRange(rect, anchor, head);
		const keep = mode === 'replace' ? 0 : mode === 'append' ? this.ranges.length : this.ranges.length - 1;
		// 拖动中每帧都会写入：区域没变（如仍在同一个合并块里）时只记下另一端，不触发重绘
		if (mode === 'last' && keep >= 0 && isEqual(this.ranges[keep], range) && isEqual(this.anchor, anchor)) {
			this.head = { ...head };
			return;
		}
		this.apply([...this.ranges.slice(0, keep), range], { ...anchor }, { ...head });
	}

	/**
	 * 选中一个格子（按下）：落在合并块里时整块选中
	 * @param cell 格子
	 * @param append 追加为新的区域（Ctrl / Cmd）
	 */
	select(cell: TableCellPosition, append = false) {
		this.put(cell, cell, append ? 'append' : 'replace');
	}

	/**
	 * 从锚点扩展最后一个区域到格子（拖动、Shift）
	 * @param cell 另一端
	 */
	extend(cell: TableCellPosition) {
		if (!this.anchor || !this.ranges.length) {
			this.select(cell);
			return;
		}
		if (this.head && this.head.rowIndex === cell.rowIndex && this.head.columnIndex === cell.columnIndex) return;
		this.put(this.anchor, cell, 'last');
	}

	/**
	 * 选中整列（表头）
	 * @param from 起始列（锚点）
	 * @param to 结束列
	 * @param mode 写入方式
	 */
	selectColumns(from: number, to: number, mode: Mode = 'replace') {
		this.put({ rowIndex: 0, columnIndex: from }, { rowIndex: this.rowCount - 1, columnIndex: to }, mode);
	}

	/**
	 * 选中整行（序号列）
	 * @param from 起始行（锚点）
	 * @param to 结束行
	 * @param mode 写入方式
	 */
	selectRows(from: number, to: number, mode: Mode = 'replace') {
		this.put({ rowIndex: from, columnIndex: 0 }, { rowIndex: to, columnIndex: this.columnCount - 1 }, mode);
	}

	selectAll() {
		this.put({ rowIndex: 0, columnIndex: 0 }, { rowIndex: this.rowCount - 1, columnIndex: this.columnCount - 1 }, 'replace');
	}

	clear() {
		if (!this.ranges.length && !this.anchor) return;
		this.apply([], null, null);
	}

	/**
	 * 键盘移动：从活动格（Shift 时从另一端）走一步，落在合并块里时越过整块
	 * @param rowDelta 行方向：-1 / 0 / 1
	 * @param columnDelta 列方向：-1 / 0 / 1
	 * @param options extend / jump
	 * @returns 落点；没有区域时为 null
	 */
	move(rowDelta: number, columnDelta: number, options: MoveOptions = {}) {
		const { extend, jump } = options;
		const from = extend ? this.head : this.anchor;
		if (!from) return null;
		const { block } = this.store;
		const { top, bottom, left, right } = block.getMergeRect(from.rowIndex, from.columnIndex);
		const step = (delta: number, start: number, end: number, current: number, max: number) => {
			if (!delta) return current;
			if (jump) return delta > 0 ? max : 0;
			return clamp(delta > 0 ? end + 1 : start - 1, 0, max);
		};
		const to = {
			rowIndex: step(rowDelta, top, bottom, from.rowIndex, this.rowCount - 1),
			columnIndex: step(columnDelta, left, right, from.columnIndex, this.columnCount - 1)
		};
		// 停在原合并块里（已到边缘）：不动
		const target = block.getMergeRect(to.rowIndex, to.columnIndex);
		if (target.top === top && target.left === left && target.bottom === bottom && target.right === right) return from;
		extend ? this.extend(to) : this.select(to);
		return to;
	}

	/**
	 * 外部写入（v-model:ranges）：整理后写入，不发事件
	 * @param ranges 区域
	 */
	set(ranges: TableRange[]) {
		const value = cloneDeep(ranges);
		const last = value[value.length - 1];
		// 列收集完、挂载后才有可靠的行列数：此前外部写入的区域原样保留，挂载时再整理
		if (!this.store.isReady) {
			this.ranges = value;
			this.rects = value.map(toRectOf);
			this.anchor = last ? { ...last.start } : null;
			this.head = last ? { ...last.end } : null;
			this.emitted = cloneDeep(value);
			return;
		}
		this.normalize(value, last?.start, last?.end);
		this.emitted = cloneDeep(this.ranges);
	}

	/**
	 * 按当前行列数与合并重新整理：钳到边界，整块越界的区域丢弃
	 * @param ranges 区域
	 * @param anchor 最后一个区域的锚点
	 * @param head 最后一个区域的另一端
	 */
	normalize(ranges: TableRange[], anchor?: Nullable<TableCellPosition>, head?: Nullable<TableCellPosition>) {
		const rows = this.rowCount;
		const columns = this.columnCount;
		const result: TableRange[] = [];
		// 最后一个保留下来的区域的两端（钳到边界）：成为新的锚点与另一端
		let ends: TableCellPosition[] = [];
		for (let i = 0; i < ranges.length; i++) {
			const isLast = i === ranges.length - 1;
			const a = (isLast && anchor) || ranges[i].start;
			const b = (isLast && head) || ranges[i].end;
			if (Math.min(a.rowIndex, b.rowIndex) >= rows || Math.min(a.columnIndex, b.columnIndex) >= columns) continue;
			const rect = this.toRect(a, b);
			if (!rect) continue;
			result.push(this.toRange(rect, a, b));
			ends = [a, b];
		}
		const [lastAnchor = null, lastHead = null] = ends.map(cell => ({
			rowIndex: Math.min(cell.rowIndex, rows - 1),
			columnIndex: Math.min(cell.columnIndex, columns - 1)
		}));
		(!isEqual(result, this.ranges) || !isEqual(lastAnchor, this.anchor)) && this.apply(result, lastAnchor, lastHead);
	}

	/**
	 * 行列数或合并变化后整理，有变化时发出（data、展开、列变化后调用）
	 */
	sync() {
		if (!this.store.isReady) return;
		this.normalize(this.ranges, this.anchor, this.head);
		this.commit();
	}

	/**
	 * 提交：与上次发出的不同才发出 update:ranges / range-change
	 */
	commit() {
		if (isEqual(this.ranges, this.emitted)) return;
		this.emitted = cloneDeep(this.ranges);
		const { emit } = this.store.table;
		emit('update:ranges', cloneDeep(this.ranges));
		emit('range-change', { ranges: cloneDeep(this.ranges) } satisfies TableRangeChangePayload);
	}

	/**
	 * 格子在区域里的类名：is-range（总在第一个），边缘 is-range-top / right / bottom / left，活动格 is-range-active；
	 * 序号列（type="index"）的格子所在行与区域相交时另加 is-range-row（同电子表格的行号高亮）。
	 * 合并格按它覆盖的范围算；多个区域取并集
	 * @param rowIndex 行号
	 * @param columnIndex 列号
	 * @param rowspan 跨行
	 * @param colspan 跨列
	 * @returns 类名；不在区域里时为空数组
	 */
	getCellClass(rowIndex: number, columnIndex: number, rowspan = 1, colspan = 1): string[] {
		const { rects } = this;
		if (!rects.length || !this.enabled) return NONE;
		const bottom = rowIndex + rowspan - 1;
		const right = columnIndex + colspan - 1;
		let inside = false;
		let top = false;
		let end = false;
		let start = false;
		let tail = false;
		let row = false;
		for (let i = 0; i < rects.length; i++) {
			const rect = rects[i];
			if (rowIndex > rect.bottom || bottom < rect.top) continue;
			row = true;
			if (columnIndex > rect.right || right < rect.left) continue;
			inside = true;
			top = top || rowIndex === rect.top;
			end = end || bottom === rect.bottom;
			start = start || columnIndex === rect.left;
			tail = tail || right === rect.right;
		}
		const { columns } = this.store.states;
		const marker = row && columns[columnIndex]?.states.type === 'index';
		if (!inside) return marker ? ['is-range-row'] : NONE;
		const classes = ['is-range'];
		marker && classes.push('is-range-row');
		top && classes.push('is-range-top');
		// 第一行的上边：外框不向外伸（会被滚动容器裁掉），见 table.scss
		top && rowIndex === 0 && classes.push('is-range-first-row');
		tail && classes.push('is-range-right');
		end && classes.push('is-range-bottom');
		// 最后一行的下边：外框不盖边线（与表格的伪边框重合），见 table.scss
		end && bottom === this.rowCount - 1 && classes.push('is-range-last-row');
		start && classes.push('is-range-left');
		// 左边紧贴左侧固定列：外框不向外伸（会被固定列盖住），见 table.scss
		start && columns[columnIndex - 1]?.states.stickyClass?.includes('is-fixed-left-tail') && classes.push('is-range-after-fixed');
		const { anchor } = this;
		if (anchor && anchor.rowIndex >= rowIndex && anchor.rowIndex <= bottom && anchor.columnIndex >= columnIndex && anchor.columnIndex <= right) {
			classes.push('is-range-active');
		}
		return classes;
	}

	/**
	 * 表头格与区域的列相交时的类名 is-range-column（同电子表格的列号高亮）
	 * @param columnIndex 起始叶子列
	 * @param colspan 跨列
	 * @returns 类名；不相交时为空串
	 */
	getHeaderCellClass(columnIndex: number, colspan = 1) {
		const { rects } = this;
		if (!rects.length || !this.enabled) return '';
		const right = columnIndex + colspan - 1;
		return rects.some(rect => columnIndex <= rect.right && right >= rect.left) ? 'is-range-column' : '';
	}

	/**
	 * 复制、导出所取的行列：多个区域行相同（或列相同）时取行列的并集拼成一张表，否则只取最后一个区域（同电子表格）
	 * @returns 行号、列号（升序）；没有区域时为空
	 */
	getTargets() {
		const { rects } = this;
		if (!rects.length) return { rows: [] as number[], columns: [] as number[] };
		const sameRows = rects.every(rect => rect.top === rects[0].top && rect.bottom === rects[0].bottom);
		const sameColumns = rects.every(rect => rect.left === rects[0].left && rect.right === rects[0].right);
		const targets = sameRows || sameColumns ? rects : [rects[rects.length - 1]];
		const collect = (pick: (rect: Rect) => [number, number]) => {
			const set = new Set<number>();
			targets.forEach((rect) => {
				const [from, to] = pick(rect);
				for (let i = from; i <= to; i++) set.add(i);
			});
			return [...set].sort((a, b) => a - b);
		};
		return { rows: collect(rect => [rect.top, rect.bottom]), columns: collect(rect => [rect.left, rect.right]) };
	}

	/**
	 * 复制的单元格文本：行列见 getTargets，只取普通列（见 isPlainType）；被合并覆盖的格子为空，取值见 Sheet#getCellText
	 * @returns 单元格文本，按行
	 */
	getData(): string[][] {
		const { states, sheet, block } = this.store;
		const { renderData, columns } = states;
		const targets = this.getTargets();
		const columnIndexes = targets.columns.filter(index => isPlainType(columns[index]?.states.type));
		return sheet.getTexts(
			targets.rows,
			columnIndexes,
			block.list,
			(rowIndex, columnIndex) => sheet.getCellText(renderData[rowIndex], rowIndex, columnIndex)
		).texts;
	}
}
