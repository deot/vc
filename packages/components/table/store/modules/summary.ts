import { computed, isVNode, toRaw } from 'vue';
import { get, isPlainObject, set } from 'lodash-es';
import type { Store } from '../store';
import { useLocale } from '../../../locale';
import { resolveMergeBlocks } from './block';
import { createRawReader, createRowsTracker } from '../rows-tracker';
import { getCellValue } from '../../utils';
import type { TableSummaryRow } from '../../types';

/**
 * 数字的小数位数
 * @param value 数字
 * @returns 小数位数
 */
const getDigits = (value: number) => {
	// 多数列是整数，不必转成字符串
	if (Number.isInteger(value)) return 0;
	return (`${value}`.split('.')[1] || '').length;
};

/**
 * 一列的默认合计：对数字求和，保留出现过的最大小数位
 * @param data 数据（原始数组）
 * @param prop 列的 prop，支持 a.b 路径
 * @returns 合计，没有数字时为 undefined
 */
const sumColumn = (data: any[], prop: string) => {
	const readValue = createRawReader(prop);
	let sum = 0;
	let precision = -1;
	data.forEach((item) => {
		const value = Number(readValue(item));
		if (isNaN(value)) return;
		sum += value;
		precision = Math.max(precision, getDigits(value));
	});
	return precision < 0 ? void 0 : parseFloat(sum.toFixed(Math.min(precision, 20)));
};

/**
 * 合计行：界面（TableFooter）与导出（getSheet）共用同一份结果；未开启 showSummary 时没有行
 */
export class Summary {
	store: Store;

	t = useLocale().t;

	private props = computed(() => {
		return this.store.states.columns.map(({ states }) => states.prop).filter(Boolean) as string[];
	});

	private trackRows = createRowsTracker((row) => {
		this.props.value.forEach(prop => getCellValue(row, prop));
	});

	/**
	 * 各列的默认合计，结构与行数据相同（prop 为 a.b 时嵌套），没有数字的列不写入
	 */
	sum = computed<TableSummaryRow>(() => {
		const { data } = this.store.states;
		const rows = toRaw(data);
		const result = {};
		this.trackRows(data);
		this.props.value.forEach((prop) => {
			const value = sumColumn(rows, prop);
			value !== void 0 && set(result, prop, value);
		});
		return result;
	});

	/**
	 * 合计行：有 getSummary 时用它的返回值；否则为一行默认合计。
	 * 入参在读取时才取值：没有用到的不成为依赖，如未读取 columns 时，列的拖动与显隐不会重算
	 */
	rows = computed<TableSummaryRow[]>(() => {
		const { store: { states, table }, sum } = this;
		const { showSummary, getSummary } = table.props;
		if (!showSummary) return [];
		if (!getSummary) return [sum.value];
		return getSummary({
			get data() {
				return states.data;
			},
			get columns() {
				return states.columns.map(node => node.states);
			},
			get sum() {
				return sum.value;
			}
		}) || [];
	});

	rowCount = computed(() => this.rows.value.length);

	/**
	 * 合计行的块：与表体的 getSpan 同一套规则，行号为合计行自己的行号。
	 * 没有 getSummarySpan 时每行一块，只取决于行数：合计的值变化时不重建，TableFooter 不必重渲染
	 */
	blocks = computed(() => {
		const { getSummarySpan } = this.store.table.props;
		if (!getSummarySpan) return resolveMergeBlocks(new Array(this.rowCount.value), []);
		return resolveMergeBlocks(this.rows.value, this.store.states.columns, getSummarySpan);
	});

	constructor(store: Store) {
		this.store = store;
	}

	/**
	 * 单元格的值：按列的 prop 取行里的同名字段，没有 prop 的特殊列（序号、多选等）按 type
	 * @param rowIndex 合计行的行号
	 * @param columnIndex 列号
	 * @param labelIndex 默认合计的文案所在的列：界面为第一列，导出为第一个导出的列；合并格的起始列可能在它之前，同样取文案
	 * @returns 值，行里没有给出时为空
	 */
	getValue(rowIndex: number, columnIndex: number, labelIndex = 0) {
		const { states, table } = this.store;
		if (!table.props.getSummary && columnIndex <= labelIndex) return this.t('vc.Table.sumText');
		const { prop, type } = states.columns[columnIndex].states;
		const value = get(this.rows.value[rowIndex], prop || type);
		// 同时有 info 与 info.value 两列时，info 取到的是嵌套对象，不是内容
		return isPlainObject(value) && !isVNode(value) ? void 0 : value;
	}
}
