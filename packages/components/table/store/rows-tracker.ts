import { computed, reactive, toRaw, unref } from 'vue';
import { chunk, toPath } from 'lodash-es';
import { isSameRows } from './utils';

/**
 * 每段的行数：越小，行变化时要重新收集的越少；段本身的数量随之增加
 */
const SEGMENT_SIZE = 256;

/**
 * 一段行的依赖；放在模块级，闭包只持有这一段，不会留住创建时的整个行数组
 * @param rows 这一段的行（原始数组）
 * @param read 读取一行中要依赖的字段
 * @returns 行与依赖
 */
const createSegment = (rows: any[], read: (row: any) => void) => ({
	rows,
	// 每次返回新对象：段内有字段变化时，依赖它的 computed 才会重算
	deps: computed(() => {
		reactive(rows).forEach(row => read(row));
		return {};
	})
});

/**
 * 在 computed 里依赖数组本身：换行、增删、排序都能感知；首个元素即返回，不会逐行经过代理
 * @param data 行数组（响应式）
 */
export const trackArray = (data: any[]) => {
	data.some(() => true);
};

/**
 * 在 computed 里依赖每一行的若干字段，追加数据时不重新收集已有的行
 *
 * 遍历上万行时，开销几乎都在经响应式代理逐行收集依赖上。这里每段由各自的 computed 收集，行没变的段沿用原来的依赖。
 * 它只负责依赖，不缓存结果：调用方另从原始行上取值（createRawReader），原始行绕过响应式被改、再换成新数组时也能算对
 * @param read 读取一行中要依赖的字段
 * @returns 收集函数：在 computed 里传入行数组（响应式）调用
 */
export const createRowsTracker = (read: (row: any) => void) => {
	let segments: Array<ReturnType<typeof createSegment>> = [];

	return (data: any[]) => {
		trackArray(data);

		segments = chunk(toRaw(data), SEGMENT_SIZE).map((rows, i) => {
			const previous = segments[i];
			return previous && isSameRows(previous.rows, rows) ? previous : createSegment(rows, read);
		});
		segments.forEach(({ deps }) => deps.value);
	};
};

/**
 * 从原始行上取一个字段，结果与经响应式代理读取相同（逐级解开 ref），但不收集依赖
 * @param prop 字段名，支持 a.b 路径
 * @returns 取值函数
 */
export const createRawReader = (prop: string) => {
	const path = prop.includes('.') ? toPath(prop) : null;
	return (row: any) => {
		const raw = toRaw(row);
		// 字段名本身可以含点，优先于路径（与 lodash 的 get 一致）
		if (!path || prop in raw) return unref(raw?.[prop]);
		return path.reduce((value, key) => unref(toRaw(value)?.[key]), raw);
	};
};
