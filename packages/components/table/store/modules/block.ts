import { reactive, toRaw } from 'vue';
import { Utils } from '@deot/vc-shared';
import type { Nullable } from '@deot/helper-shared';
import { getRowValue } from '../../utils';
import type { TableColumnNode } from '../../table-column/table-column-node';
import type { TableGetSpan } from '../../types';
import type { Store } from '../store';
import type { Layout } from './layout';

/**
 * 归一化 getSpan 的返回值：[rowspan, colspan] | { rowspan, colspan } -> { rowspan, colspan }
 * @param v getSpan 返回值
 * @returns 归一化后的 rowspan / colspan
 */
export const normalizeSpan = (v: any) => {
	if (Array.isArray(v)) {
		return { rowspan: v[0] ?? 1, colspan: v[1] ?? 1 };
	}
	if (v && typeof v === 'object') {
		return { rowspan: v.rowspan ?? 1, colspan: v.colspan ?? 1 };
	}
	return { rowspan: 1, colspan: 1 };
};

/**
 * 基于 getSpan 预求值合并信息，产出"合并计划"：
 * 	- 以"行方向连续合并块"为最小单位切块（与虚拟化语义保持一致，块即 RecycleList 的最小渲染单位）；
 * 	- 含合并的块标记 hasMerge，cells 不预构建（由 Block#getCells 在块进入渲染窗口时按 spans/skip 懒构建）；
 * 	- spans: key(rowIndex * columnCount + columnIndex) -> { rowspan, colspan }，仅含 anchor；
 * 	- skip: 被合并覆盖（或 span 归零剔除）的格子 key 集合；
 * 	- wide: 横跨多列（colspan > 1）的 anchor key，升序（横向虚拟化时补上锚点在窗口外、横跨进窗口的格子）；
 * 	- covers: rowIndex -> 覆盖该行的合并 anchor 坐标（rowspan > 1，不含 anchor 本行），供 hover 关联高亮。
 * @param data 当前数据（外部已完成排序/过滤）
 * @param columns 叶子列
 * @param getSpan ({ row, column, rowIndex, columnIndex }) => [rowspan, colspan] | { rowspan, colspan }
 * @returns 合并计划，形如 { blocks: [{ start, end, hasMerge? }], covers, spans, skip, wide }
 */
export const computeMergePlan = (data: any[], columns: TableColumnNode[], getSpan: TableGetSpan) => {
	const rowCount = data.length;
	const columnCount = columns.length;

	let spans: Map<number, { rowspan: number; colspan: number }> | null = null;
	let skip: Set<number> | null = null;
	const wide: number[] = [];
	let reach: number[] | null = null;
	let mergedRows: Set<number> | null = null;

	// 行与列在循环外取出：逐格从响应式数组里读，行数乘列数次代理读取比 getSpan 本身还慢
	const columnStates = columns.map(column => column.states);
	for (let r = 0; r < rowCount; r++) {
		const row = data[r];
		for (let c = 0; c < columnCount; c++) {
			const key = r * columnCount + c;
			if (skip && skip.has(key)) continue;
			const v = normalizeSpan(getSpan({
				row,
				column: columnStates[c],
				rowIndex: r,
				columnIndex: c
			}));
			if (v.rowspan === 1 && v.colspan === 1) continue;
			if (!spans) {
				spans = new Map();
				skip = new Set();
				reach = Array.from({ length: rowCount }, (_, i) => i);
				mergedRows = new Set();
			}
			if (v.rowspan < 1 || v.colspan < 1) {
				skip!.add(key);
				mergedRows!.add(r);
				continue;
			}
			const rowspan = Math.min(v.rowspan, rowCount - r);
			const colspan = Math.min(v.colspan, columnCount - c);
			if (rowspan === 1 && colspan === 1) continue;

			spans.set(key, { rowspan, colspan });
			colspan > 1 && wide.push(key);
			for (let i = r; i < r + rowspan; i++) {
				mergedRows!.add(i);
				for (let j = c; j < c + colspan; j++) {
					if (i === r && j === c) continue;
					skip!.add(i * columnCount + j);
				}
			}
			reach![r] = Math.max(reach![r], r + rowspan - 1);
		}
	}

	if (!spans) {
		const blocks: any[] = new Array(rowCount);
		for (let r = 0; r < rowCount; r++) blocks[r] = { start: r, end: r };
		return { blocks, covers: null, spans: null, skip: null, wide };
	}

	const blocks: any[] = [];
	let start = 0;
	let end = 0;
	for (let r = 0; r < rowCount; r++) {
		end = Math.max(end, reach![r]);
		if (r === end) {
			blocks.push({ start, end });
			start = r + 1;
			end = r + 1;
		}
	}

	blocks.forEach((block: any) => {
		for (let r = block.start; r <= block.end; r++) {
			if (mergedRows!.has(r)) {
				block.hasMerge = true;
				break;
			}
		}
	});

	const covers = new Map<number, any[]>();
	spans.forEach((span, key) => {
		if (span.rowspan <= 1) return;
		const r = Math.floor(key / columnCount);
		const c = key % columnCount;
		for (let i = r + 1; i < r + span.rowspan; i++) {
			let anchors = covers.get(i);
			if (!anchors) covers.set(i, anchors = []);
			anchors.push({ rowIndex: r, columnIndex: c });
		}
	});

	return { blocks, covers: covers.size ? covers : null, spans, skip, wide };
};

type MergePlan = ReturnType<typeof computeMergePlan>;

// 渲染的格子：坐标 + 跨度
export type MergeCell = { rowIndex: number; columnIndex: number; rowspan: number; colspan: number };

/**
 * 一段连续的行里参与渲染的格子，表体与合计行共用，只遍历参与渲染的列：
 * 	- 有合并：按 plan 的 spans / skip 求 rowspan / colspan，被覆盖的格子剔除；
 * 	  横向虚拟化时锚点可能在窗口外、横跨进窗口（覆盖的格子都在 skip 里），按 wide 补上；
 * 	- 无合并：合成 1×1。
 * @param options 选项
 * @param options.plan 合并计划，没有合并时为 null
 * @param options.rowStart 首行的行号
 * @param options.rowCount 行数
 * @param options.columnCount 叶子列数
 * @param options.layout 布局（列窗口）
 * @returns 一维 cells（坐标 + span），按行、列升序
 */
export const resolveCells = (options: {
	plan: Nullable<MergePlan>;
	rowStart: number;
	rowCount: number;
	columnCount: number;
	layout: Layout;
}) => {
	const { plan, rowStart, rowCount, columnCount, layout } = options;
	const columns = layout.renderedColumns.value;
	const cells: MergeCell[] = [];
	for (let rowIndex = rowStart; rowIndex < rowStart + rowCount; rowIndex++) {
		for (let i = 0; i < columns.length; i++) {
			const key = rowIndex * columnCount + columns[i];
			if (plan?.skip?.has(key)) continue;
			const span = plan?.spans?.get(key);
			cells.push({ rowIndex, columnIndex: columns[i], rowspan: span?.rowspan || 1, colspan: span?.colspan || 1 });
		}
	}

	const wide = plan?.wide || [];
	if (wide.length && columns.length < columnCount) {
		const from = rowStart * columnCount;
		const to = (rowStart + rowCount) * columnCount;
		let added = false;
		for (let k = Utils.bisectFirst(wide.length, i => wide[i] >= from); k < wide.length && wide[k] < to; k++) {
			const columnIndex = wide[k] % columnCount;
			const { rowspan, colspan } = plan!.spans!.get(wide[k])!;
			if (layout.isColumnRendered(columnIndex) || !layout.isColumnRendered(columnIndex, colspan)) continue;
			cells.push({ rowIndex: Math.floor(wide[k] / columnCount), columnIndex, rowspan, colspan });
			added = true;
		}
		added && cells.sort((a, b) => a.rowIndex - b.rowIndex || a.columnIndex - b.columnIndex);
	}
	return cells;
};

/**
 * 虚拟化块编排：list 构建、getSpan 合并计划缓存与 list 重组。
 */
export class Block {
	store: Store;

	_cache = {
		data: null as any,
		length: 0,
		columnsKey: '',
		getSpan: null as any,
		plan: null as any
	};

	// 块 -> cells 记忆化（key 为 list item 的 raw 对象）；list 重组 / 列变化时整体重置。
	// columns 为构建时参与渲染的列（Layout#renderedColumns），列窗口不变时沿用
	_cells = new WeakMap<object, { columns: number[]; cells: MergeCell[] }>();

	// 行对象（raw）-> 单行块；setData 时同一行对象复用同一个块，见 buildInitialList
	_blocks = new WeakMap<object, any>();

	constructor(store: Store) {
		this.store = store;
	}

	/**
	 * 构建初始 list：每行一个单行块，行条目为 { index, data, level }
	 *
	 * 同一个行对象复用上一次的块对象，只原地更新序号：RecycleList 按数据项引用沿用已测尺寸，
	 * 块对象不变，删除/插入/排序时未变的行就不必重新渲染测量。
	 * 序号经响应式代理写入，已渲染的块才会随之更新 rowIndex
	 * @param data 行数据（树形表格为铺平后的可见行）
	 * @param levels 各行的树形层级，缺省为 0
	 * @returns 单行块列表
	 */
	buildInitialList(data: any[], levels?: number[]) {
		const { primaryKey } = this.store.table.props;
		const used = new Set<object>();
		return toRaw(data).map((row, index) => {
			const level = levels ? levels[index] : 0;
			const $id = primaryKey ? getRowValue(row, primaryKey) : index;
			const id = typeof $id === 'undefined' ? index : $id;
			const key = toRaw(row);
			const reusable = !!key && typeof key === 'object';
			const cached = reusable ? this._blocks.get(key) : undefined;

			// 同一个行对象在数据里出现多次时只复用一次，其余新建，避免多个位置共用一个块
			if (cached && !used.has(cached)) {
				used.add(cached);
				if (cached.id !== id || cached.rowStart !== index || cached.rows[0].level !== level) {
					const proxy = reactive(cached);
					proxy.id = id;
					proxy.rowStart = index;
					proxy.rows[0].index = index;
					proxy.rows[0].level = level;
				}
				return cached;
			}

			const block = { id, rows: [{ index, data: row, level }], rowStart: index };
			if (reusable && !cached) {
				this._blocks.set(key, block);
				used.add(block);
			}
			return block;
		});
	}

	/**
	 * 按 getSpan 合并计划重组 states.list：为合并块标记 hasMerge，并写入 rowStart。
	 * cells 不在此处构建，由 getCells 在块进入渲染窗口时按需构建（避免虚拟化前全量构建）。
	 */
	rebuildMergeList() {
		this._cells = new WeakMap();
		const { getSpan, primaryKey } = this.store.table.props;
		// 行号以参与渲染的行计：树形表格为铺平后的可见行
		const { renderData: data, columns, list } = this.store.states;
		// 无合并：清掉旧的合并计划（下次按 !plan 重算），避免 getCoverAnchors 仍按旧计划做关联高亮
		if (typeof getSpan !== 'function' || !data.length || !columns.length) {
			this._cache.plan = null;
			return;
		}

		const columnsKey = columns.map(column => column.states.id).join(',');
		const cache = this._cache;
		let plan = cache.plan;
		if (
			!plan
			|| cache.data !== data
			|| cache.length !== data.length
			|| cache.columnsKey !== columnsKey
			|| cache.getSpan !== getSpan
		) {
			plan = computeMergePlan(data, columns, getSpan);
			this._cache = { data, length: data.length, columnsKey, getSpan, plan };
		}

		// 读原始数组：行条目只是换到新的块里，不必逐个经过响应式代理
		const flatRows = toRaw(list).flatMap((block: any) => block.rows);
		if (flatRows.length !== data.length) return;

		this.store.states.list = plan.blocks.map((block: any) => {
			const rows = flatRows.slice(block.start, block.end + 1);
			// 无合并的单行块与该行的初始块等价，直接沿用，保持块对象不变。
			// list 可能已是上一次重组的结果（如列变化时重组），按行条目找回初始块，而不是按下标取
			if (!block.hasMerge && rows.length === 1) {
				const initial = this._blocks.get(toRaw(rows[0].data));
				if (initial?.rows[0] === rows[0]) return initial;
			}
			const id = primaryKey
				? rows.map((row: any) => getRowValue(row.data, primaryKey)).join(',')
				: block.start;
			return {
				id: typeof id === 'undefined' ? block.start : id,
				rows,
				hasMerge: block.hasMerge,
				rowStart: block.start
			};
		});
	}

	/**
	 * 块级 cells 懒构建（仅发生在进入渲染窗口的块上），按块与参与渲染的列记忆化，见 resolveCells。
	 * 读取列窗口：在块的渲染中调用时，换窗口会让块重渲染
	 * @param block states.list 中的块
	 * @returns 一维 cells（坐标 + span），按行、列升序
	 */
	getCells(block: any) {
		const raw = toRaw(block);
		const { layout } = this.store;
		const columns = layout.renderedColumns.value;
		const cached = this._cells.get(raw);
		if (cached && cached.columns === columns) return cached.cells;

		const cells = resolveCells({
			plan: block.hasMerge ? this._cache.plan : null,
			rowStart: block.rowStart,
			rowCount: block.rows.length,
			columnCount: this.store.states.columns.length,
			layout
		});
		this._cells.set(raw, { columns, cells });
		return cells;
	}

	getCoverAnchors(rowIndex: number) {
		return this._cache.plan?.covers?.get(rowIndex) || [];
	}

	/**
	 * 格子所在的合并块
	 * 	- 锚点：直接查 spans；
	 * 	- 纵向被覆盖：查 covers 里覆盖该行、列范围含该列的锚点；
	 * 	- 同一行横向被覆盖：在 wide 里二分到该行，找起点在左、跨过该列的锚点。
	 * @param rowIndex 行号
	 * @param columnIndex 列号
	 * @returns 合并块的锚点与跨度；不在合并块里（含 span 归零被剔除的格子）时为 null
	 */
	getMergeAt(rowIndex: number, columnIndex: number) {
		const plan = this._cache.plan;
		if (!plan?.spans) return null;
		const count = this.store.states.columns.length;
		const key = rowIndex * count + columnIndex;
		const toMerge = (anchorKey: number) => {
			const { rowspan, colspan } = plan.spans.get(anchorKey);
			return { rowIndex: Math.floor(anchorKey / count), columnIndex: anchorKey % count, rowspan, colspan };
		};
		if (plan.spans.has(key)) return toMerge(key);
		if (!plan.skip.has(key)) return null;

		const anchors: { rowIndex: number; columnIndex: number }[] = this.getCoverAnchors(rowIndex);
		for (const anchor of anchors) {
			const anchorKey = anchor.rowIndex * count + anchor.columnIndex;
			const { colspan } = plan.spans.get(anchorKey);
			if (anchor.columnIndex <= columnIndex && anchor.columnIndex + colspan > columnIndex) return toMerge(anchorKey);
		}

		const wide: number[] = plan.wide;
		const from = rowIndex * count;
		for (let k = Utils.bisectFirst(wide.length, i => wide[i] >= from); k < wide.length && wide[k] < key; k++) {
			if ((wide[k] % count) + plan.spans.get(wide[k]).colspan > columnIndex) return toMerge(wide[k]);
		}
		return null;
	}

	/**
	 * 当前的合并计划（行号按渲染行计）；没有 getSpan 或没有数据时为 null
	 * @returns 合并计划，见 computeMergePlan
	 */
	getMergePlan(): Nullable<MergePlan> {
		return this._cache.plan;
	}

	/**
	 * 格子所在合并块的矩形（闭区间）；不在合并块里时为格子自身
	 * @param rowIndex 行号
	 * @param columnIndex 列号
	 * @returns 矩形
	 */
	getMergeRect(rowIndex: number, columnIndex: number) {
		const merge = this.getMergeAt(rowIndex, columnIndex);
		if (!merge) return { top: rowIndex, bottom: rowIndex, left: columnIndex, right: columnIndex };
		return {
			top: merge.rowIndex,
			bottom: merge.rowIndex + merge.rowspan - 1,
			left: merge.columnIndex,
			right: merge.columnIndex + merge.colspan - 1
		};
	}

	/**
	 * 遍历合并块（锚点与跨度）
	 * @param callback 回调
	 * @param plan 合并计划，缺省为当前渲染行的计划（如导出全部展开后的行时传入另算的计划）
	 */
	forEachMerge(
		callback: (rowIndex: number, columnIndex: number, rowspan: number, colspan: number) => void,
		plan: Nullable<MergePlan> = this._cache.plan
	) {
		const spans = plan?.spans;
		if (!spans) return;
		const count = this.store.states.columns.length;
		spans.forEach(({ rowspan, colspan }, key) => {
			callback(Math.floor(key / count), key % count, rowspan, colspan);
		});
	}

	/**
	 * 横向合并中跨过某列、但不从该列开始的锚点格（列拖拽时随被拖列一起变暗）
	 * @param columnIndex 列号
	 * @param plan 合并计划，缺省为表体的计划（合计行传入自己的计划）
	 * @returns 锚点格的起始列号与 colspan（去重）
	 */
	getSpansCovering(columnIndex: number, plan?: Nullable<MergePlan>) {
		const result = new Map<string, { start: number; colspan: number }>();
		this.forEachMerge((_, start, __, colspan) => {
			start < columnIndex && start + colspan > columnIndex && result.set(`${start}/${colspan}`, { start, colspan });
		}, plan);
		return [...result.values()];
	}
}
