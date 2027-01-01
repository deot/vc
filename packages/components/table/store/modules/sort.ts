import { computed, toRaw } from 'vue';
import { useLocale } from '../../../locale';
import { useControlled } from '../../../vc/controlled';
import { createRawReader } from '../rows-tracker';
import { flattenColumnNodes } from '../utils';
import type { Store } from '../store';
import type { Props } from '../../table-props';
import type { TableSortState } from '../../types';

// 写成文本的数字，如后端返回的金额
const NUMERIC_REGEX = /^[+-]?\d+(?:\.\d+)?$/;

/**
 * 字段值换成可比较的形式：每行只换算一次，不在比较时重复处理
 * @param source 字段值
 * @returns 数字或文本；空值（null、undefined、空白文本、NaN）为 null
 */
const toSortKey = (source: any): number | string | null => {
	// Date、dayjs 等取时间戳
	let value = source?.valueOf();
	if (typeof value === 'boolean' || typeof value === 'bigint') value = Number(value);
	if (typeof value === 'number') return isNaN(value) ? null : value;

	const text = String(value ?? '').trim();
	if (!text) return null;
	// 超出安全整数的长编号转成数字会丢精度，按文本比较
	const isNumeric = NUMERIC_REGEX.test(text) && Math.abs(Number(text)) <= Number.MAX_SAFE_INTEGER;
	return isNumeric ? Number(text) : text;
};

const createCollator = (lang?: string) => {
	try {
		return new Intl.Collator(lang, { numeric: true });
	} catch {
		// 自定义语言包的 name 不一定是合法的语言标记
		return new Intl.Collator(void 0, { numeric: true });
	}
};

/**
 * 排序：记录排序条件；列的 sortable 为 'local' 或比较函数时由表格排序，为 true 时只发事件
 *
 * 只决定渲染行（states.renderData）的顺序，states.data 保持原顺序：选中、合计、触底加载、update:data 都不受影响
 */
export class Sort {
	store: Store;

	private lang = useLocale().lang;

	private collator = computed(() => createCollator(this.lang.value));

	// 传了 sort（即使值为 undefined）以外部为准，没传时由表格记录
	private controlled: ReturnType<typeof useControlled<Props, 'sort'>>;

	constructor(store: Store) {
		this.store = store;
		this.controlled = useControlled(store.table.props as Props, 'sort', true);
	}

	/**
	 * 当前的排序条件
	 */
	state = computed<TableSortState>(() => this.controlled.current.value || {});

	/**
	 * 由表格排序的列：sort 指向的叶子列（隐藏时仍生效），sortable 为 'local' 或比较函数；否则为 null
	 */
	private column = computed(() => {
		const { prop, order } = this.state.value;
		if (!prop || (order !== 'ascending' && order !== 'descending')) return null;
		const column = flattenColumnNodes(this.store.states._columns).find(({ states }) => states.prop === prop);
		const sortable = column?.states.sortable;
		return sortable === 'local' || typeof sortable === 'function' ? column! : null;
	});

	/**
	 * 本地排序的条件，没有本地排序时为空字符串；变化时重排。
	 * 比较函数只看有无，不看引用：模板里的内联函数每次渲染都是新引用。换一套规则在数据或排序条件变化时生效
	 */
	condition = computed(() => {
		const column = this.column.value;
		if (!column) return '';
		const { prop, order } = this.state.value;
		return JSON.stringify([prop, order, typeof column.states.sortable, this.lang.value]);
	});

	/**
	 * 兄弟数组（raw）-> 排好的行；排序条件变化或行的增删（tree.normalized 随之更换）后换新的。
	 * 展开、收起也会重建渲染行，沿用缓存：原地修改了字段的行不会因为一次展开而跳走
	 */
	private cache = computed(() => {
		void this.condition.value;
		void this.store.tree.normalized.value;
		return new WeakMap<any[], any[]>();
	});

	/**
	 * 是否正由表格排序：渲染行的顺序与 data 不同
	 * @returns ~
	 */
	get isActive() {
		return !!this.condition.value;
	}

	/**
	 * 设置排序条件并发出事件；受控时等外部写回才生效
	 * @param prop 列的 prop
	 * @param order 排序方式，空字符串为取消
	 */
	set(prop: string, order: string) {
		const { table } = this.store;
		const value = { prop, order };
		this.controlled.set(value);
		table.emit('update:sort', value);
		table.emit('sort-change', value);
	}

	/**
	 * 排列一组兄弟行，不修改传入的数组；没有本地排序时原样返回
	 * @param rows 兄弟行
	 * @returns 排好的行
	 */
	apply(rows: any[]): any[] {
		if (!this.isActive) return rows;

		const cache = this.cache.value;
		const source = toRaw(rows);
		let result = cache.get(source);
		if (!result) {
			result = this.sort(source);
			cache.set(source, result);
		}
		return result;
	}

	private sort(rows: any[]) {
		const { prop, sortable } = this.column.value!.states;
		const direction = this.state.value.order === 'descending' ? -1 : 1;
		if (typeof sortable === 'function') {
			return [...rows].sort((a, b) => sortable(toRaw(a), toRaw(b)) * direction);
		}

		const read = createRawReader(prop!);
		const { compare } = this.collator.value;
		return rows
			.map(row => ({ row, key: toSortKey(read(row)) }))
			.sort(({ key: a }, { key: b }) => {
				// 空值不论升序、降序都在最后
				if (a === null || b === null) return Number(a === null) - Number(b === null);
				if (typeof a === 'number' && typeof b === 'number') return (a - b) * direction;
				if (typeof a === 'string' && typeof b === 'string') return compare(a, b) * direction;
				// 数字在文本前
				return (typeof a === 'number' ? -1 : 1) * direction;
			})
			.map(({ row }) => row);
	}
}
