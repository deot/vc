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

/**
 * 若干标识在列表里的下标。数据可能有上万条：只遍历一次、找齐即停，不经响应式代理
 * @param list 数据
 * @param keys 要找的标识
 * @param primaryKey 见 getRowKey
 * @returns 标识 -> 下标，不在列表里的没有
 */
export const findRowIndexes = (list: readonly unknown[], keys: Iterable<unknown>, primaryKey?: PrimaryKey) => {
	const indexes = new Map<unknown, number>();
	const rest = new Set(keys);
	const raw = toRaw(list);
	const toKey = createRowKeyGetter(primaryKey);
	for (let i = 0; i < raw.length && rest.size; i++) {
		const key = toKey(raw[i]);
		rest.delete(key) && indexes.set(key, i);
	}
	return indexes;
};

/**
 * 同一个位置（元素、节点）上换了标识的项里，哪些是原地更新：没有 primaryKey、行对象每次重新生成时认不出是同一行，
 * 但旧的已不在新数据里，新的也不在旧数据里。只要有一个还在，就是别的行换到了这个位置
 * @param pairs 各个位置上的 [旧标识, 新标识]，之后可以附带其他内容
 * @param from 变化之前的数据
 * @param to 变化之后的数据
 * @param primaryKey 见 getRowKey
 * @returns 其中属于原地更新的
 */
export const filterUpdatedInPlace = <T extends [unknown, unknown, ...unknown[]]>(
	pairs: T[],
	from: readonly unknown[],
	to: readonly unknown[],
	primaryKey?: PrimaryKey
) => {
	const remaining = findRowIndexes(to, pairs.map(([oldKey]) => oldKey), primaryKey);
	const replaced = pairs.filter(([oldKey]) => !remaining.has(oldKey));
	const existed = findRowIndexes(from, replaced.map(([, key]) => key), primaryKey);
	return replaced.filter(([, key]) => !existed.has(key));
};
