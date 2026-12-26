import { toRaw } from 'vue';

export type PrimaryKey = string | ((row: any) => any);

/**
 * 行的唯一标识（Table、RecycleList、SortList 的 primaryKey）
 * @param row 行数据
 * @param primaryKey 字段名（可用 . 取嵌套的字段），或返回标识的函数
 * @returns 标识
 */
export const getRowKey = (row: any, primaryKey: PrimaryKey) => {
	if (typeof primaryKey === 'function') return primaryKey(row);
	if (!primaryKey.includes('.')) return row[primaryKey];
	return primaryKey.split('.').reduce((current, key) => current?.[key], row);
};

/**
 * 取标识的函数，取不到标识（没有 primaryKey、行不是对象、没有这个字段）时以行数据本身为准。
 * 逐条遍历上万条数据时先取出这个函数，不在循环里重复读响应式的 primaryKey
 * @param primaryKey 见 getRowKey，缺省时按行数据本身认
 * @returns 取标识的函数
 */
export const createRowKeyGetter = (primaryKey?: PrimaryKey) => {
	if (!primaryKey) return (row: any) => toRaw(row);
	return (row: any) => {
		const raw = toRaw(row);
		return (raw && getRowKey(raw, primaryKey)) ?? raw;
	};
};
