import { reactive, toRaw } from 'vue';
import { Utils } from '@deot/vc-shared';
import type { Nullable } from '@deot/helper-shared';
import { getRowValue } from '../../utils';
import type { TableColumnNode } from '../../table-column/table-column-node';
import type { TableGetSpan } from '../../types';
import type { Store } from '../store';

/**
 * 归一化 getSpan 的返回值：[rowspan, colspan] | { rowspan, colspan } -> { rowspan, colspan }
 * @param v getSpan 返回值
 * @returns 归一化后的 rowspan / colspan
 */
const normalizeSpan = (v: any) => {
	if (Array.isArray(v)) {
		return { rowspan: v[0] ?? 1, colspan: v[1] ?? 1 };
	}
	if (v && typeof v === 'object') {
		return { rowspan: v.rowspan ?? 1, colspan: v.colspan ?? 1 };
	}
	return { rowspan: 1, colspan: 1 };
};

// 合并：行号相对所在块的首行，块整体移动时不变；被 getSpan 归零剔除的格子跨度为 0
type Merge = { rowOffset: number; columnIndex: number; rowspan: number; colspan: number };

// 一段连续的行，跨行的合并都在块内
export type MergeBlock = { rowStart: number; rowCount: number; merges: Nullable<Merge[]> };

// states.list 中的块：虚拟化与拖拽的最小单位；第 i 行的行号为 rowStart + i
export type TableBlock = MergeBlock & {
	id: any;
	rows: { data: any; level: number }[];
	// 拖拽排序中被拖动的块，见 use-block-drag
	dragging?: boolean;
};

// 渲染的格子：坐标 + 跨度
type MergeCell = { rowIndex: number; columnIndex: number; rowspan: number; colspan: number };

/**
 * 按 getSpan 切块，表体、合计行与导出共用：跨行合并连在一起的若干行为一块，其余每行一块
 * @param data 行（已排好顺序）
 * @param columns 叶子列
 * @param getSpan 合并规则，缺省时每行一块
 * @returns 块（按行号递增）；块内的合并按行、列升序，超出边界的跨度已裁剪
 */
export const resolveMergeBlocks = (data: any[], columns: TableColumnNode[], getSpan?: TableGetSpan) => {
	const rowTotal = data.length;
	const columnCount = getSpan ? columns.length : 0;
	// 行与列在循环外取出：逐格从响应式数组里读，行数乘列数次代理读取比 getSpan 本身还慢
	const columnStates = columns.map(column => column.states);
	// 各列已被合并覆盖到的行号
	const coveredTo: number[] = new Array(columnCount).fill(-1);
	const blocks: MergeBlock[] = [];

	let rowStart = 0;
	let rowEnd = 0;
	let merges: MergeBlock['merges'] = null;
	for (let rowIndex = 0; rowIndex < rowTotal; rowIndex++) {
		const row = columnCount ? data[rowIndex] : void 0;
		for (let columnIndex = 0; columnIndex < columnCount; columnIndex++) {
			if (coveredTo[columnIndex] >= rowIndex) continue;
			const span = normalizeSpan(getSpan!({ row, column: columnStates[columnIndex], rowIndex, columnIndex, rows: data }));
			const removed = span.rowspan < 1 || span.colspan < 1;
			const rowspan = removed ? 0 : Math.min(span.rowspan, rowTotal - rowIndex);
			const colspan = removed ? 0 : Math.min(span.colspan, columnCount - columnIndex);
			if (rowspan === 1 && colspan === 1) continue;

			(merges ||= []).push({ rowOffset: rowIndex - rowStart, columnIndex, rowspan, colspan });
			const lastRow = rowIndex + rowspan - 1;
			for (let i = columnIndex; i < columnIndex + colspan; i++) coveredTo[i] = Math.max(coveredTo[i], lastRow);
			rowEnd = Math.max(rowEnd, lastRow);
		}
		if (rowIndex < rowEnd) continue;
		blocks.push({ rowStart, rowCount: rowIndex - rowStart + 1, merges });
		rowStart = rowIndex + 1;
		merges = null;
	}
	return blocks;
};

const isSameMerges = (a: MergeBlock['merges'], b: MergeBlock['merges']) => {
	return a === b || (!!a && a.length === b?.length && a.every((merge, i) => (
		merge.rowOffset === b[i].rowOffset
		&& merge.columnIndex === b[i].columnIndex
		&& merge.rowspan === b[i].rowspan
		&& merge.colspan === b[i].colspan
	)));
};

// 块里的行是否仍是 data 中从 rowStart 起的那几行；块按首行找到，从第二行比较。
// 每次数据变化都逐块执行：多比一次首行、或为每个块创建闭包，1 万行各多约 1ms
const isSameRows = (block: TableBlock, data: any[], rowStart: number) => {
	for (let i = 1; i < block.rowCount; i++) {
		if (toRaw(block.rows[i].data) !== toRaw(data[rowStart + i])) return false;
	}
	return true;
};

// 经响应式代理写入，已渲染的块才会随之更新；值没变时不必创建代理
const write = <T extends object, K extends keyof T>(target: T, key: K, value: T[K]) => {
	target[key] !== value && ((reactive(target) as T)[key] = value);
};

/**
 * 渲染块（states.list）的编排与合并查询
 */
export class Block {
	store: Store;

	// 首行的行对象（raw）-> 当前的块，见 rebuild
	_blocks = new Map<unknown, TableBlock>();

	// 上次切块所用的 getSpan 与列，见 updateColumns
	_getSpan: TableGetSpan | undefined;

	_columnIds = '';

	constructor(store: Store) {
		this.store = store;
	}

	// 当前的块；读取不建立响应式依赖
	get list(): TableBlock[] {
		return toRaw(this.store.states).list;
	}

	private get columnIds() {
		return this.store.states.columns.map(column => column.states.id).join(',');
	}

	/**
	 * 重建 states.list，行号以参与渲染的行计（树形表格为铺平后的可见行）
	 *
	 * 块里的行没变就沿用原来的块对象，只写入变化的行号、层级与合并：RecycleList 按数据项引用沿用已测尺寸，
	 * 追加、删除、插入、排序时未变的行就不必重新渲染测量；行变了则换新的块，尺寸随之重新测量
	 */
	rebuild() {
		const { states, tree: { levels }, table } = this.store;
		const { primaryKey, getSpan } = table.props;
		const data = toRaw(states.renderData);
		const blocks = new Map<unknown, TableBlock>();

		this._getSpan = getSpan;
		this._columnIds = this.columnIds;
		states.list = resolveMergeBlocks(states.renderData, states.columns, getSpan).map(({ rowStart, rowCount, merges }) => {
			const id = (primaryKey ? getRowValue(data[rowStart], primaryKey) : void 0) ?? rowStart;
			const key = toRaw(data[rowStart]);
			// 同一个行对象在数据里出现多次时只复用一次，其余新建，避免多个位置共用一个块
			const occupied = blocks.has(key);
			let block = occupied ? void 0 : this._blocks.get(key);

			if (block?.rowCount === rowCount && isSameRows(block, data, rowStart)) {
				write(block, 'id', id);
				write(block, 'rowStart', rowStart);
				isSameMerges(block.merges, merges) || write(block, 'merges', merges);
				for (let i = 0; i < rowCount; i++) write(block.rows[i], 'level', levels?.[rowStart + i] || 0);
			} else {
				const rows: TableBlock['rows'] = [];
				for (let i = rowStart; i < rowStart + rowCount; i++) rows.push({ data: data[i], level: levels?.[i] || 0 });
				block = { id, rows, rowStart, rowCount, merges };
			}
			occupied || blocks.set(key, block);
			return block;
		});
		this._blocks = blocks;
	}

	/**
	 * 按行号查找所属的块（states.list 按 rowStart 递增）
	 *
	 * 查找本身不建立响应式依赖：把手在渲染中调用，list 在每次 setData 时整体替换，不应让所有块随之重渲染；
	 * 找到的块经响应式代理返回，之后读取它的行仍按块追踪
	 * @param rowIndex 行号
	 * @returns 块；不存在时为 null
	 */
	getBlockByRowIndex(rowIndex: number) {
		const block = this.list[this.getBlockIndexByRowIndex(rowIndex)];
		return block && rowIndex < block.rowStart + block.rowCount ? reactive(block) : null;
	}

	/**
	 * 行所在块的下标（起始行不超过 rowIndex 的最后一块）
	 * @param rowIndex 渲染行号
	 * @returns 下标；没有块时为 -1
	 */
	getBlockIndexByRowIndex(rowIndex: number) {
		const { list } = this;
		return Utils.bisectLast(list.length, i => list[i].rowStart <= rowIndex);
	}

	/**
	 * 列更新后调用：切块只取决于 getSpan 与列，都没变时不重新求值
	 */
	updateColumns() {
		const { getSpan } = this.store.table.props;
		if (getSpan === this._getSpan && (!getSpan || this.columnIds === this._columnIds)) return;
		this.rebuild();
	}

	/**
	 * 块里参与渲染的格子，表体与合计行共用：合并的格子带跨度，被覆盖、被剔除的不输出，其余为 1×1。
	 * 横向虚拟化时只含参与渲染的列，以及起始列在窗口外、横跨进窗口的合并格；
	 * 在块的渲染中调用，列窗口或合并变化时块会重渲染
	 * @param block 块
	 * @returns 格子，按行、列升序
	 */
	getCells(block: MergeBlock) {
		const { layout, states } = this.store;
		const { rowStart, rowCount } = block;
		const columnCount = states.columns.length;
		const columns = layout.renderedColumns.value;
		const merges = toRaw(block.merges);
		const occupied = merges && new Set<number>();
		const cells: MergeCell[] = [];

		merges?.forEach(({ rowOffset, columnIndex, rowspan, colspan }) => {
			for (let r = rowOffset; r < rowOffset + (rowspan || 1); r++) {
				for (let c = columnIndex; c < columnIndex + (colspan || 1); c++) occupied!.add(r * columnCount + c);
			}
			if (!rowspan || !layout.isColumnRendered(columnIndex, colspan)) return;
			cells.push({ rowIndex: rowStart + rowOffset, columnIndex, rowspan, colspan });
		});
		for (let r = 0; r < rowCount; r++) {
			for (let i = 0; i < columns.length; i++) {
				if (occupied?.has(r * columnCount + columns[i])) continue;
				cells.push({ rowIndex: rowStart + r, columnIndex: columns[i], rowspan: 1, colspan: 1 });
			}
		}
		return merges ? cells.sort((a, b) => a.rowIndex - b.rowIndex || a.columnIndex - b.columnIndex) : cells;
	}

	/**
	 * 覆盖某一行的合并，含起始行就是该行的
	 * @param rowIndex 行号
	 * @returns 合并的锚点与跨度
	 */
	getMergesByRowIndex(rowIndex: number): MergeCell[] {
		const block = this.list[this.getBlockIndexByRowIndex(rowIndex)];
		if (!block?.merges) return [];
		const offset = rowIndex - block.rowStart;
		return block.merges
			.filter(merge => offset >= merge.rowOffset && offset < merge.rowOffset + merge.rowspan)
			.map(({ rowOffset, ...others }) => ({ rowIndex: block.rowStart + rowOffset, ...others }));
	}

	/**
	 * 格子所在的合并
	 * @param rowIndex 行号
	 * @param columnIndex 列号
	 * @returns 合并的锚点与跨度；不在合并里（含被剔除的格子）时为 null
	 */
	getMergeAt(rowIndex: number, columnIndex: number) {
		return this.getMergesByRowIndex(rowIndex).find((merge) => {
			return columnIndex >= merge.columnIndex && columnIndex < merge.columnIndex + merge.colspan;
		}) || null;
	}

	/**
	 * 格子所在合并的矩形（闭区间）；不在合并里时为格子自身
	 * @param rowIndex 行号
	 * @param columnIndex 列号
	 * @returns 矩形
	 */
	getMergeRect(rowIndex: number, columnIndex: number) {
		const merge = this.getMergeAt(rowIndex, columnIndex) || { rowIndex, columnIndex, rowspan: 1, colspan: 1 };
		return {
			top: merge.rowIndex,
			bottom: merge.rowIndex + merge.rowspan - 1,
			left: merge.columnIndex,
			right: merge.columnIndex + merge.colspan - 1
		};
	}

	/**
	 * 遍历合并（锚点与跨度），被剔除的格子跨度为 0
	 * @param callback 回调
	 * @param blocks 块，缺省为表体当前的块
	 */
	forEachMerge(
		callback: (rowIndex: number, columnIndex: number, rowspan: number, colspan: number) => void,
		blocks: MergeBlock[] = this.list
	) {
		blocks.forEach(({ rowStart, merges }) => {
			merges?.forEach(({ rowOffset, columnIndex, rowspan, colspan }) => {
				callback(rowStart + rowOffset, columnIndex, rowspan, colspan);
			});
		});
	}

	/**
	 * 横向合并中跨过某列、但不从该列开始的锚点格（列拖拽时随被拖列一起变暗）
	 * @param columnIndex 列号
	 * @param blocks 块，缺省为表体当前的块（合计行传入自己的块）
	 * @returns 锚点格的起始列号与 colspan（去重）
	 */
	getSpansCovering(columnIndex: number, blocks?: MergeBlock[]) {
		const result = new Map<string, { start: number; colspan: number }>();
		this.forEachMerge((_, start, __, colspan) => {
			start < columnIndex && start + colspan > columnIndex && result.set(`${start}/${colspan}`, { start, colspan });
		}, blocks);
		return [...result.values()];
	}
}
