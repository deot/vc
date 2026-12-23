import { Comment, isVNode, toRaw } from 'vue';
import { isPlainObject } from 'lodash-es';
import type { Nullable } from '@deot/helper-shared';
import { getPropByPath } from '@deot/helper-utils';
import type { Store } from '../store';
import { computeMergePlan } from './block';
import { getHeaderColumnStarts, getIndexNumber } from '../../utils';
import type { TableSheet, TableSheetMerge, TableSheetOptions } from '../../types';

/**
 * VNode 中的文字：依次拼接各级子节点的文本，组件的内容取不到，为空
 * @param node 子节点
 * @returns 文字
 */
const getNodeText = (node: unknown): string => {
	if (Array.isArray(node)) return node.map(getNodeText).join('');
	if (isVNode(node)) return node.type === Comment ? '' : getNodeText(node.children);
	return typeof node === 'string' || typeof node === 'number' ? String(node) : '';
};

/**
 * 值转成单元格文本：null / undefined 为空，VNode 取其中的文字，对象、数组写成 JSON
 * @param value 值
 * @returns 文本
 */
export const toCellText = (value: unknown) => {
	if (value == null) return '';
	if (isVNode(value)) return getNodeText(value);
	return isPlainObject(value) || Array.isArray(value) ? JSON.stringify(value) : String(value);
};

/**
 * 单元格文本与导出（getSheet）：复制（Range#getData）与导出共用同一套取值规则
 */
export class Sheet {
	store: Store;

	constructor(store: Store) {
		this.store = store;
	}

	/**
	 * 单元格的原值：普通列为字段值，序号列为序号
	 * @param row 行数据
	 * @param rowIndex 行号
	 * @param columnIndex 列号
	 * @returns 原值
	 */
	getCellValue(row: any, rowIndex: number, columnIndex: number) {
		const column = this.store.states.columns[columnIndex].states;
		if (column.type === 'index') return getIndexNumber((column as any).index, rowIndex);
		return column.prop ? getPropByPath(row, column.prop).v : void 0;
	}

	/**
	 * 单元格的文本：列 formatter 返回字符串或数字时用它，否则为原值转成的文本（见 toCellText）
	 * @param row 行数据
	 * @param rowIndex 行号
	 * @param columnIndex 列号
	 * @returns 文本
	 */
	getCellText(row: any, rowIndex: number, columnIndex: number) {
		const column = this.store.states.columns[columnIndex].states;
		const { formatter } = column;
		if (formatter && column.type === 'default') {
			const { selection } = this.store;
			const value = formatter({
				row,
				rowIndex,
				column,
				columnIndex,
				store: this.store,
				// 用到时才查：每格都查勾选状态是 O(勾选数)
				get selected() {
					return selection.isSelected(row);
				}
			} as any);
			if (typeof value === 'string' || typeof value === 'number') return String(value);
		}
		return toCellText(this.getCellValue(row, rowIndex, columnIndex));
	}

	/**
	 * 导出的行：来源（渲染行或全部展开后的行）、层级与导出的行号
	 * @param scope 范围
	 * @param targets range 时为区域的行
	 * @returns 来源行、层级、导出的行号（来源下标，升序）、来源是否为渲染行
	 */
	getRows(scope: NonNullable<TableSheetOptions['scope']>, targets: number[]) {
		const { states, tree } = this.store;
		const rendered = scope === 'visible' || scope === 'range';
		// 渲染行的层级在铺平时已算好；全部展开后的行另行铺平
		const collected = rendered ? null : tree.collect(true);
		const source: any[] = collected?.data || states.renderData;
		const levels = rendered ? tree.levels : collected?.levels;
		let indexes: number[];
		if (scope === 'range') {
			indexes = targets;
		} else if (scope === 'selected') {
			const selected = new Set(toRaw(states.selection).map(row => toRaw(row)));
			indexes = [];
			source.forEach((row, index) => selected.has(toRaw(row)) && indexes.push(index));
		} else {
			indexes = source.map((_, index) => index);
		}
		return { source, levels, indexes, rendered };
	}

	/**
	 * 表体、合计行的文本与合并：合并块按给出的行列裁剪，文本取锚点格，被覆盖的格子为空；
	 * 跨度归零剔除、又不在任何合并块里的格子（界面上不显示）为空
	 * @param rowIndexes 行号（升序）
	 * @param columnIndexes 列号（升序）
	 * @param plan 合并计划（行号与 rowIndexes 同一套）；没有合并时为 null
	 * @param getText 格子的文本
	 * @returns 文本（按行），合并（行号从给出的第一行起算）
	 */
	getTexts(
		rowIndexes: number[],
		columnIndexes: number[],
		plan: Nullable<ReturnType<typeof computeMergePlan>>,
		getText: (rowIndex: number, columnIndex: number) => string
	) {
		const merges: TableSheetMerge[] = [];
		const texts: (string | undefined)[][] = rowIndexes.map(() => columnIndexes.map(() => void 0));
		if (plan?.spans) {
			const columnPositions = new Map(columnIndexes.map((columnIndex, position) => [columnIndex, position]));
			const rowPositions = new Map(rowIndexes.map((rowIndex, position) => [rowIndex, position]));
			this.store.block.forEachMerge((anchorRow, anchorColumn, rowspan, colspan) => {
				const rows: number[] = [];
				const cells: number[] = [];
				for (let r = anchorRow; r < anchorRow + rowspan; r++) rowPositions.has(r) && rows.push(rowPositions.get(r)!);
				for (let c = anchorColumn; c < anchorColumn + colspan; c++) columnPositions.has(c) && cells.push(columnPositions.get(c)!);
				if (!rows.length || !cells.length) return;
				rows.forEach(r => cells.forEach((c) => {
					texts[r][c] = '';
				}));
				texts[rows[0]][cells[0]] = getText(anchorRow, anchorColumn);
				(rows.length > 1 || cells.length > 1) && merges.push({
					rowIndex: rows[0],
					columnIndex: cells[0],
					rowspan: rows.length,
					colspan: cells.length
				});
			}, plan);
			const count = this.store.states.columns.length;
			plan.skip?.forEach((key: number) => {
				const r = rowPositions.get(Math.floor(key / count));
				const c = columnPositions.get(key % count);
				r != null && c != null && texts[r][c] == null && (texts[r][c] = '');
			});
		}
		return {
			texts: texts.map((cells, r) => cells.map((text, c) => text ?? getText(rowIndexes[r], columnIndexes[c]))),
			merges
		};
	}

	/**
	 * 导出表格的标准结构（表头、表体、合计行、合并），交给业务生成 CSV / Excel 等
	 * @param options 选项，见 TableSheetOptions
	 * @returns 见 TableSheet
	 */
	get(options: TableSheetOptions = {}): TableSheet {
		const { scope = 'visible', index = false, formatter } = options;
		const { states, block, range, summary } = this.store;
		const { props } = this.store.table;
		const { columns } = states;
		const targets = scope === 'range' ? range.getTargets() : null;

		// 列：普通列，按需带上序号列；range 只取区域内的列
		const isExported = (columnIndex: number) => {
			const type = columns[columnIndex]?.states.type;
			return type === 'default' || (index && type === 'index');
		};
		const columnIndexes = (targets ? targets.columns : columns.map((_, i) => i)).filter(isExported);
		const { source, levels, indexes: rowIndexes, rendered } = this.getRows(scope, targets?.rows || []);
		const result: TableSheet = { columns: [], header: [], body: [], footer: [], merges: [] };
		if (!columnIndexes.length) return result;

		const columnPositions = new Map(columnIndexes.map((columnIndex, position) => [columnIndex, position]));
		const merges: TableSheetMerge[] = [];

		result.columns = columnIndexes.map((columnIndex) => {
			const column = columns[columnIndex].states;
			return {
				prop: column.prop,
				label: column.label,
				type: column.type!,
				width: column.realWidth ?? void 0,
				align: column.align || void 0
			};
		});

		// 表头：多级表头的格子与跨度，按导出的列裁剪
		const headerRows = states.headerRows;
		const starts = getHeaderColumnStarts(headerRows);
		result.header = headerRows.map(() => columnIndexes.map(() => ''));
		headerRows.forEach((nodes, rowIndex) => {
			nodes.forEach((node, i) => {
				const { label, type, rowspan = 1, colspan = 1 } = node.states;
				const positions: number[] = [];
				for (let c = starts[rowIndex][i]; c < starts[rowIndex][i] + colspan; c++) {
					columnPositions.has(c) && positions.push(columnPositions.get(c)!);
				}
				if (!positions.length) return;
				result.header[rowIndex][positions[0]] = type === 'index' ? (label || '#') : (label || '');
				(rowspan > 1 || positions.length > 1) && merges.push({
					rowIndex,
					columnIndex: positions[0],
					rowspan,
					colspan: positions.length
				});
			});
		});

		// 表体
		const offset = headerRows.length;
		const getText = (rowIndex: number, columnIndex: number) => {
			const row = source[rowIndex];
			const label = this.getCellText(row, rowIndex, columnIndex);
			if (!formatter) return label;
			const value = formatter({
				row,
				column: columns[columnIndex].states,
				rowIndex,
				columnIndex,
				level: levels?.[rowIndex] ?? 0,
				value: this.getCellValue(row, rowIndex, columnIndex),
				label
			});
			return typeof value === 'string' || typeof value === 'number' ? String(value) : label;
		};
		// 合并：渲染行用表体的合并计划，全部展开后的行按 getSpan 重新计算
		const plan = rendered
			? block.getMergePlan()
			: typeof props.getSpan === 'function' && source.length ? computeMergePlan(source, columns, props.getSpan) : null;
		const body = this.getTexts(rowIndexes, columnIndexes, plan, getText);
		result.body = body.texts;
		body.merges.forEach(merge => merges.push({ ...merge, rowIndex: offset + merge.rowIndex }));

		// 合计行：与界面一致，默认合计的文案放在第一个导出的列
		if (scope !== 'range') {
			const footer = this.getTexts(
				summary.rows.value.map((_, rowIndex) => rowIndex),
				columnIndexes,
				summary.plan.value,
				(rowIndex, columnIndex) => toCellText(summary.getValue(rowIndex, columnIndex, columnIndexes[0]))
			);
			result.footer = footer.texts;
			footer.merges.forEach(merge => merges.push({ ...merge, rowIndex: offset + rowIndexes.length + merge.rowIndex }));
		}

		result.merges = merges;
		return result;
	}
}
