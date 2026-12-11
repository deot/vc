import { isPlainObject } from 'lodash-es';
import { getPropByPath } from '@deot/helper-utils';
import type { Store } from '../store';
import { computeMergePlan } from './block';
import { getHeaderColumnStarts, getSummaryValues } from '../../utils';
import type { TableColumnStates } from '../../table-column/table-column-node';
import type { TableSheet, TableSheetMerge, TableSheetOptions } from '../../types';

/**
 * 值转成单元格文本：null / undefined 为空，对象、数组写成 JSON
 * @param value 值
 * @returns 文本
 */
export const toCellText = (value: unknown) => {
	if (value == null) return '';
	return isPlainObject(value) || Array.isArray(value) ? JSON.stringify(value) : String(value);
};

/**
 * 序号列显示的序号（同序号列的渲染）
 * @param column 序号列
 * @param rowIndex 行号
 * @returns 序号
 */
const getIndexValue = (column: TableColumnStates, rowIndex: number) => {
	const { index } = column as any;
	if (typeof index === 'number') return rowIndex + index;
	if (typeof index === 'function') return index(rowIndex);
	return rowIndex + 1;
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
		if (column.type === 'index') return getIndexValue(column, rowIndex);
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
			const value = formatter({
				row,
				rowIndex,
				column,
				columnIndex,
				store: this.store,
				selected: this.store.selection.isSelected(row)
			} as any);
			if (typeof value === 'string' || typeof value === 'number') return String(value);
		}
		return toCellText(this.getCellValue(row, rowIndex, columnIndex));
	}

	/**
	 * 导出的行：来源（渲染行或全部展开后的行）、层级与导出的行号
	 * @param scope 范围
	 * @returns 来源行、层级、导出的行号（来源下标，升序）、来源是否为渲染行
	 */
	getRows(scope: NonNullable<TableSheetOptions['scope']>) {
		const { states, tree, selection, range } = this.store;
		const rendered = scope === 'visible' || scope === 'range';
		const collected = tree.collect(!rendered);
		const source: any[] = rendered ? states.renderData : (collected?.data || states.renderData);
		const levels = collected?.levels;
		let indexes: number[];
		if (scope === 'range') {
			indexes = range.getTargets().rows;
		} else if (scope === 'selected') {
			indexes = [];
			source.forEach((row, index) => selection.isSelected(row) && indexes.push(index));
		} else {
			indexes = source.map((_, index) => index);
		}
		return { source, levels, indexes, rendered };
	}

	/**
	 * 导出表格的标准结构（表头、表体、合计行、合并），交给业务生成 CSV / Excel 等
	 * @param options 选项，见 TableSheetOptions
	 * @param sumText 合计文案（已按语言取默认值）
	 * @returns 见 TableSheet
	 */
	get(options: TableSheetOptions = {}, sumText?: string): TableSheet {
		const { scope = 'visible', index = false, formatter } = options;
		const { states, block, range } = this.store;
		const { props } = this.store.table;
		const { columns } = states;

		// 列：普通列，按需带上序号列；range 只取区域内的列
		const isExported = (columnIndex: number) => {
			const type = columns[columnIndex]?.states.type;
			return type === 'default' || (index && type === 'index');
		};
		const columnIndexes = (scope === 'range' ? range.getTargets().columns : columns.map((_, i) => i)).filter(isExported);
		const { source, levels, indexes: rowIndexes, rendered } = this.getRows(scope);
		const result: TableSheet = { columns: [], header: [], body: [], footer: [], merges: [] };
		if (!columnIndexes.length) return result;

		const columnPositions = new Map(columnIndexes.map((columnIndex, position) => [columnIndex, position]));
		const rowPositions = new Map(rowIndexes.map((rowIndex, position) => [rowIndex, position]));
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
		const body: (string | undefined)[][] = rowIndexes.map(() => columnIndexes.map(() => void 0));
		// 合并：渲染行用表体的合并计划，全部展开后的行按 getSpan 重新计算；按导出的行列裁剪，文本取锚点格
		const plan = rendered
			? block.getMergePlan()
			: typeof props.getSpan === 'function' && source.length ? computeMergePlan(source, columns, props.getSpan) : null;
		if (plan?.spans) {
			const count = columns.length;
			plan.spans.forEach(({ rowspan, colspan }, key) => {
				const anchorRow = Math.floor(key / count);
				const anchorColumn = key % count;
				const rows: number[] = [];
				const cells: number[] = [];
				for (let r = anchorRow; r < anchorRow + rowspan; r++) rowPositions.has(r) && rows.push(rowPositions.get(r)!);
				for (let c = anchorColumn; c < anchorColumn + colspan; c++) columnPositions.has(c) && cells.push(columnPositions.get(c)!);
				if (!rows.length || !cells.length) return;
				rows.forEach(r => cells.forEach((c) => {
					body[r][c] = '';
				}));
				body[rows[0]][cells[0]] = getText(anchorRow, anchorColumn);
				(rows.length > 1 || cells.length > 1) && merges.push({
					rowIndex: offset + rows[0],
					columnIndex: cells[0],
					rowspan: rows.length,
					colspan: cells.length
				});
			});
			// getSpan 归零剔除、又不在任何合并块里的格子：界面上不显示
			plan.skip?.forEach((key: number) => {
				const r = rowPositions.get(Math.floor(key / count));
				const c = columnPositions.get(key % count);
				r != null && c != null && body[r][c] == null && (body[r][c] = '');
			});
		}
		result.body = body.map((cells, r) => cells.map((text, c) => text ?? getText(rowIndexes[r], columnIndexes[c])));

		// 合计行：与界面一致；没有 getSummary 时合计文案放在第一个导出的列
		if (props.showSummary && scope !== 'range') {
			const { getSummary } = props;
			const values = getSummary
				? getSummaryValues({ columns: columns.map(node => node.states), data: states.data, getSummary })
						.filter((_, i) => columnPositions.has(i))
				: getSummaryValues({ columns: columnIndexes.map(i => columns[i].states), data: states.data, sumText });
			result.footer = [columnIndexes.map((_, position) => toCellText(values[position]))];
		}

		result.merges = merges;
		return result;
	}
}
