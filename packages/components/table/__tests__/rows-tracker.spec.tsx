// @vitest-environment jsdom

import { computed, isReactive, markRaw, nextTick, ref, shallowRef } from 'vue';
import type { Ref } from 'vue';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { Table, TableColumn } from '@deot/vc-components';
import { createRowsTracker } from '../store/rows-tracker';

const flush = async () => {
	await nextTick();
	await new Promise<void>(r => setTimeout(r, 0));
	await nextTick();
};

enableAutoUnmount(afterEach);

// 超过两段（每段 256 行）
const COUNT = 600;

const buildRows = (count: number, start = 0): any[] => Array.from({ length: count }, (_, i) => ({
	id: start + i,
	name: `row-${start + i}`,
	price: (start + i) / 100
}));

/**
 * 字段换成 getter，记录经响应式代理读取它的行（this 为代理）；直接读原始行的不算
 * @param rows 行数据
 * @param prop 字段
 * @returns 读取记录（行的 id）
 */
const trackReads = (rows: any[], prop: string) => {
	const reads = new Set<number>();
	rows.forEach((row) => {
		const value = row[prop];
		Object.defineProperty(row, prop, {
			configurable: true,
			enumerable: true,
			get(this: any) {
				isReactive(this) && reads.add(row.id);
				return value;
			}
		});
	});
	return reads;
};

const setup = async (rows: any[] | Ref<any[]>, props: Record<string, any> = {}) => {
	const data = ref(rows) as Ref<any[]>;
	const table = ref<any>();
	const price = ref('price');
	const wrapper = mount(() => (
		<Table ref={table} data={data.value} primaryKey="id" height={300} rowHeight={40} {...props}>
			<TableColumn label="名称" prop="name" />
			<TableColumn label="金额" prop={price.value} />
		</Table>
	), { attachTo: document.body });
	await flush();
	return { wrapper, data, price, store: table.value.store };
};

describe('table rows tracker', () => {
	it('createRowsTracker: only the segments whose rows changed are collected again', () => {
		const list = ref(buildRows(COUNT));
		const read = vi.fn((row: any) => row.name);
		const track = createRowsTracker(read);
		const evaluate = vi.fn(() => (track(list.value), {}));
		const result = computed(evaluate);
		// 重新求值的次数与读取的行数
		const getCalls = () => {
			read.mockClear();
			evaluate.mockClear();
			void result.value;
			return [evaluate.mock.calls.length, read.mock.calls.length];
		};
		expect(getCalls()).toEqual([1, COUNT]);
		expect(getCalls()).toEqual([0, 0]);

		// 追加：只有末段；换成新数组也一样
		list.value = [...list.value, ...buildRows(20, COUNT)];
		expect(getCalls()).toEqual([1, 108]);
		list.value.push(...buildRows(200, COUNT + 20));
		expect(getCalls()).toEqual([1, 256 + 52]);
		// 改字段、替换一行：只有所在的段
		list.value[3].name = 'changed';
		expect(getCalls()).toEqual([1, 256]);
		list.value[300] = { id: 300 };
		expect(getCalls()).toEqual([1, 256]);
		// 没有读取的字段不是依赖
		list.value[3].price = 1;
		expect(getCalls()).toEqual([0, 0]);
		// 移除的行不再是依赖
		const removed = list.value[COUNT];
		list.value = list.value.slice(0, 256);
		expect(getCalls()).toEqual([1, 0]);
		removed.name = 'changed';
		expect(getCalls()).toEqual([0, 0]);
		list.value = [];
		expect(getCalls()).toEqual([1, 0]);
	});

	it('appending rows does not collect the rows before the last segment again', async () => {
		const rows = buildRows(COUNT);
		rows.forEach(row => (row.children = void 0));
		const reads = trackReads(rows, 'children');
		const { data, store } = await setup(rows);
		expect(reads.size).toBe(COUNT);

		reads.clear();
		data.value = [...data.value, ...buildRows(20, COUNT)];
		await flush();
		expect(store.states.list).toHaveLength(COUNT + 20);
		expect(Math.min(...reads)).toBe(512);
	});

	it('becomes a tree when children are set on a row in place, and back', async () => {
		const { data, store } = await setup(buildRows(COUNT), { defaultExpandAll: true });
		expect(store.tree.isTree).toBe(false);

		data.value[400].children = buildRows(2, 1000);
		await flush();
		expect(store.tree.isTree).toBe(true);
		expect(store.states.renderData.slice(400, 404).map((row: any) => row.id)).toEqual([400, 1000, 1001, 401]);

		data.value[400].children.push(...buildRows(1, 1002));
		await flush();
		expect(store.states.list).toHaveLength(COUNT + 3);

		data.value[400].children.splice(0);
		await flush();
		expect(store.tree.isTree).toBe(false);
		expect(store.states.list).toHaveLength(COUNT);
	});

	it('replacing, inserting or removing a row in place takes effect', async () => {
		const { data, store } = await setup(buildRows(COUNT), { defaultExpandAll: true });
		const ids = () => store.states.renderData.map((row: any) => row.id);

		data.value[10] = { id: 2000, name: 'new', children: buildRows(1, 2001) };
		await flush();
		expect(ids().slice(9, 13)).toEqual([9, 2000, 2001, 11]);

		data.value.splice(10, 1);
		await flush();
		expect(store.tree.isTree).toBe(false);
		data.value.unshift(...buildRows(1, 3000));
		await flush();
		expect(ids()).toEqual([3000, ...buildRows(10).map(row => row.id), ...buildRows(COUNT - 11, 11).map(row => row.id)]);
		expect(store.states.list.map((block: any) => block.rowStart)).toEqual(ids().map((_: any, i: number) => i));
	});

	it('changing the row value in place updates the row', async () => {
		const { data, store } = await setup(buildRows(COUNT));
		data.value[300].id = 'changed';
		await flush();
		expect(store.states.list[300].id).toBe('changed');
	});

	it('default sum: matches adding up all rows after appending, editing and changing columns', async () => {
		const { data, price, store } = await setup(buildRows(COUNT), { showSummary: true });
		const expected = (prop: string) => parseFloat(data.value.reduce((pre, row) => pre + Number(row[prop]), 0).toFixed(2));
		expect(store.summary.sum.value).toEqual({ price: expected('price') });

		data.value = [...data.value, ...buildRows(20, COUNT)];
		await flush();
		expect(store.summary.sum.value).toEqual({ price: expected('price') });

		data.value[3].price = 99.99;
		await flush();
		expect(store.summary.sum.value).toEqual({ price: expected('price') });

		price.value = 'id';
		await flush();
		expect(store.summary.sum.value).toEqual({ id: expected('id') });
	});

	it('default sum: appending rows does not collect the earlier segments again', async () => {
		const rows = buildRows(COUNT);
		const reads = trackReads(rows, 'price');
		const { data, store } = await setup(rows, { showSummary: true });
		expect(reads.size).toBe(COUNT);

		reads.clear();
		data.value = [...data.value, ...buildRows(20, COUNT)];
		await nextTick();
		void store.summary.sum.value;
		// 开头几行正在渲染，单元格会读取
		expect([...reads].filter(id => id >= 100 && id < 512)).toEqual([]);
		expect(reads.has(599)).toBe(true);
	});

	it.each([
		['plain rows', (row: any) => row],
		['markRaw rows', (row: any) => markRaw(row)]
	])('rows changed outside of reactivity take effect with a new array: %s', async (_, wrap) => {
		const rows = buildRows(COUNT).map(row => wrap(row));
		const { wrapper, data, store } = await setup(shallowRef(rows), { showSummary: true, defaultExpandAll: true });
		const { price } = store.summary.sum.value;

		rows[0].name = 'changed';
		rows[0].price += 100;
		data.value = [...rows];
		await flush();
		expect(wrapper.find('.vc-table__body-wrapper').text()).toContain('changed');
		expect(store.summary.sum.value.price).toBe(price + 100);

		rows[1].children = buildRows(1, 5000);
		data.value = [...rows];
		await flush();
		expect(store.tree.isTree).toBe(true);
		expect(store.states.list).toHaveLength(COUNT + 1);
	});
});
