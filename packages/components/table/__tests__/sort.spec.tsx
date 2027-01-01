// @vitest-environment jsdom

import { MTable, MTableColumn, Table, TableColumn, VcInstance } from '@deot/vc-components';
import { mount, enableAutoUnmount } from '@vue/test-utils';
import { nextTick, reactive, ref } from 'vue';
import { vi } from 'vitest';

enableAutoUnmount(afterEach);

const sleep = (time = 0) => new Promise(resolve => setTimeout(resolve, time));
const flush = async () => {
	for (let i = 0; i < 5; i++) {
		await nextTick();
		await sleep(0);
	}
};

const ASC = 'ascending';
const DESC = 'descending';

/**
 * 挂载表格；props 为函数时在渲染中调用，columns 同理
 * @param props Table 的 props
 * @param columns 列
 * @param Component 桌面端或移动端
 * @returns ~
 */
const setup = async (props: any, columns: () => any, Component: any = Table) => {
	const table = ref<any>();
	const wrapper = mount(() => (
		<Component ref={table} primaryKey="id" {...(typeof props === 'function' ? props() : props)}>
			{{ default: columns }}
		</Component>
	), { attachTo: document.body });
	await flush();
	const { store } = table.value;
	const ids = () => store.states.list.flatMap((block: any) => block.rows.map((row: any) => row.data.id));
	// 界面上的行：第一列的文本
	const texts = () => wrapper.findAll('.vc-table__tbody .vc-table__td:first-child').map(cell => cell.text());
	const th = (index = 0) => wrapper.findAll('.vc-table__th')[index];
	return { wrapper, table, store, ids, texts, th };
};

// id 为传入时的下标
const toRows = (values: any[]) => values.map((value, id) => ({ id, value }));
const sortValues = async (values: any[], order = ASC) => {
	const data = toRows(values);
	const source = [...data];
	const { ids } = await setup({ data, sort: { prop: 'value', order } }, () => <TableColumn prop="value" sortable="local" />);
	// 不修改传入的数组
	expect(data).toEqual(source);
	return ids().map((id: number) => values[id]);
};

describe('Table local sort: built-in comparison', () => {
	it.each([
		['numbers', [10, 9, -1, 2.5], [-1, 2.5, 9, 10]],
		['numeric text', ['10', '9', '-3', '1.5', '1.25'], ['-3', '1.25', '1.5', '9', '10']],
		['text with digits', ['item 10', 'item 9', 'item 1'], ['item 1', 'item 9', 'item 10']],
		['date text', ['2011-11-10', '2011-02-01', '2010-12-31'], ['2010-12-31', '2011-02-01', '2011-11-10']],
		['booleans', [true, false], [false, true]],
		['numbers before text', ['b', 2, 'a', '1'], ['1', 2, 'a', 'b']],
		// 两个编号转成数字后相等
		['long ids', ['9007199254740993', '9007199254740992'], ['9007199254740992', '9007199254740993']]
	])('%s', async (_, values, expected) => {
		expect(await sortValues(values)).toEqual(expected);
		expect(await sortValues(values, DESC)).toEqual([...expected].reverse());
	});

	it('dates by time', async () => {
		const [a, b, c] = [3, 1, 2].map(day => new Date(2011, 1, day));
		expect(await sortValues([a, b, c])).toEqual([b, c, a]);
	});

	it('keeps empty values last in both orders', async () => {
		const values = [null, 2, '', void 0, NaN, 1, 'a'];
		const empty = [null, '', void 0, NaN];
		expect(await sortValues(values)).toEqual([1, 2, 'a', ...empty]);
		expect(await sortValues(values, DESC)).toEqual(['a', 2, 1, ...empty]);
	});

	it('keeps the original order of equal rows in both orders', async () => {
		const data = toRows([1, 0, 1, 0]);
		for (const [order, expected] of [[ASC, [1, 3, 0, 2]], [DESC, [0, 2, 1, 3]]] as const) {
			for (const sortable of ['local', (a: any, b: any) => a.value - b.value] as any[]) {
				const { ids } = await setup({ data, sort: { prop: 'value', order } }, () => <TableColumn prop="value" sortable={sortable} />);
				expect(ids()).toEqual(expected);
			}
		}
	});

	it('reads nested props', async () => {
		const data = [3, 1, 2].map((v, id) => ({ id, a: { b: v } }));
		const { ids } = await setup({ data, sort: { prop: 'a.b', order: ASC } }, () => <TableColumn prop="a.b" sortable="local" />);
		expect(ids()).toEqual([1, 2, 0]);
	});

	it('falls back to the default language when the locale name is not a language tag', async () => {
		const { locale } = VcInstance.options;
		VcInstance.options.locale = { ...locale, name: '__custom__' } as any;
		try {
			expect(await sortValues(['b', 'a'])).toEqual(['a', 'b']);
		} finally {
			VcInstance.options.locale = locale;
		}
	});
});

describe('Table local sort: state', () => {
	const data = toRows([2, 3, 1]);
	const columns = () => [<TableColumn key="id" prop="id" label="ID" />, <TableColumn key="value" prop="value" label="V" sortable="local" />];

	it('renders the initial sort in order from the first paint of the body', async () => {
		const { texts, ids } = await setup({ data, sort: { prop: 'value', order: ASC } }, columns);
		expect(ids()).toEqual([2, 0, 1]);
		expect(texts()).toEqual(['2', '0', '1']);
	});

	it('uncontrolled: cycles ascending, descending and the original order', async () => {
		const onSortChange = vi.fn();
		const { ids, texts, th } = await setup({ data, onSortChange }, columns);
		for (const [order, expected] of [[ASC, [2, 0, 1]], [DESC, [1, 0, 2]], ['', [0, 1, 2]]] as const) {
			await th(1).trigger('click');
			await flush();
			expect(onSortChange).toHaveBeenLastCalledWith({ prop: 'value', order });
			expect(ids()).toEqual(expected);
			expect(texts()).toEqual(expected.map(String));
			expect(th(1).attributes('aria-sort')).toBe(order || 'none');
		}
	});

	it('controlled: does nothing until the value is written back', async () => {
		const sort = ref<any>();
		const onUpdate = vi.fn();
		const { ids, th } = await setup(() => ({ data, 'sort': sort.value, 'onUpdate:sort': onUpdate }), columns);
		await th(1).trigger('click');
		await flush();
		expect(onUpdate).toHaveBeenCalledWith({ prop: 'value', order: ASC });
		expect(ids()).toEqual([0, 1, 2]);
		expect(th(1).attributes('aria-sort')).toBe('none');

		sort.value = { prop: 'value', order: ASC };
		await flush();
		expect(ids()).toEqual([2, 0, 1]);
	});

	it('sortable: true only reports, the rows keep their order', async () => {
		const { ids, th } = await setup({ data }, () => <TableColumn prop="value" sortable />);
		await th().trigger('click');
		await flush();
		expect(th().attributes('aria-sort')).toBe(ASC);
		expect(ids()).toEqual([0, 1, 2]);
	});

	it('takes the bare attribute for true', async () => {
		const { wrapper } = await setup({ data }, () => <TableColumn prop="value" {...{ sortable: '' }} />);
		expect(wrapper.findComponent(TableColumn).props('sortable')).toBe(true);
	});

	it('a comparator receives raw rows; an inline one does not sort again on every render', async () => {
		const rank: any = { high: 0, low: 1 };
		const rows = reactive([{ id: 0, value: 'low' }, { id: 1, value: 'high' }]);
		const compare = vi.fn((a: any, b: any) => rank[a.value] - rank[b.value]);
		const label = ref('A');
		const { ids } = await setup(
			{ data: rows, sort: { prop: 'value', order: ASC } },
			() => <TableColumn prop="value" label={label.value} sortable={(a: any, b: any) => compare(a, b)} />
		);
		expect(ids()).toEqual([1, 0]);
		expect(rows).not.toContain(compare.mock.calls[0][0]);
		const { length } = compare.mock.calls;
		label.value = 'B';
		await flush();
		expect(compare.mock.calls).toHaveLength(length);
	});

	it('keeps sorting by a hidden column, and restores the order once the column is gone', async () => {
		const state = reactive({ hidden: false, exists: true });
		const { ids } = await setup({ data, sort: { prop: 'value', order: ASC } }, () => [
			<TableColumn key="id" prop="id" />,
			state.exists && <TableColumn key="value" prop="value" sortable="local" hidden={state.hidden} />
		]);
		state.hidden = true;
		await flush();
		expect(ids()).toEqual([2, 0, 1]);
		state.exists = false;
		await flush();
		expect(ids()).toEqual([0, 1, 2]);
	});

	it('sorts by a column inside a group, and switches between local and external', async () => {
		const sortable = ref<any>('local');
		const { ids } = await setup({ data, sort: { prop: 'value', order: ASC } }, () => (
			<TableColumn label="G"><TableColumn prop="value" sortable={sortable.value} /></TableColumn>
		));
		expect(ids()).toEqual([2, 0, 1]);
		sortable.value = true;
		await flush();
		expect(ids()).toEqual([0, 1, 2]);
	});
});

describe('Table sort: multiple columns', () => {
	const A = (order: string) => ({ prop: 'a', order });
	const B = (order: string) => ({ prop: 'b', order });
	const createRows = (values: any[][]) => values.map(([a, b], id) => ({ id, a, b }));
	const createColumns = (a: any = 'local', b: any = 'local') => () => [
		<TableColumn key="a" prop="a" label="A" sortable={a} />,
		<TableColumn key="b" prop="b" label="B" sortable={b} />
	];
	const data = createRows([[2, 1], [1, 1], [2, 2], [1, 2]]);
	const priorities = (wrapper: any) => wrapper.findAll('.vc-table__th')
		.map((th: any) => th.findAll('.vc-table-sort__priority').map((item: any) => item.text()).join());

	// v-model:sort
	const setupModel = async (initial: any, columns = createColumns(), Component: any = Table) => {
		const sort = ref<any>(initial);
		const onSortChange = vi.fn();
		const result = await setup(() => ({
			data,
			'sort': sort.value,
			'onUpdate:sort': (value: any) => (sort.value = value),
			onSortChange
		}), columns, Component);
		const click = async (index: number, selector?: string) => {
			const th = result.th(index);
			await (selector ? th.find(selector) : th).trigger('click');
			await flush();
		};
		return { ...result, sort, onSortChange, click };
	};

	it.each([['Table', Table], ['MTable', MTable]])('%s: clicking appends, changes the order in place and removes', async (_, Component) => {
		const { sort, ids, th, click, wrapper, onSortChange } = await setupModel([], createColumns(), Component);
		const steps: [number, any[], number[], string[]][] = [
			[0, [A(ASC)], [1, 3, 0, 2], ['', '']],
			[1, [A(ASC), B(ASC)], [1, 3, 0, 2], ['1', '2']],
			[1, [A(ASC), B(DESC)], [3, 1, 2, 0], ['1', '2']],
			[0, [A(DESC), B(DESC)], [2, 0, 3, 1], ['1', '2']],
			[0, [B(DESC)], [2, 3, 0, 1], ['', '']],
			[0, [B(DESC), A(ASC)], [3, 2, 1, 0], ['2', '1']],
			[1, [A(ASC)], [1, 3, 0, 2], ['', '']],
			[0, [A(DESC)], [0, 2, 1, 3], ['', '']],
			[0, [], [0, 1, 2, 3], ['', '']]
		];
		for (const [index, value, order, texts] of steps) {
			const previous = sort.value;
			const snapshot = JSON.stringify(previous);
			await click(index);
			expect(sort.value).toEqual(value);
			expect(onSortChange).toHaveBeenLastCalledWith(value);
			// 每次都是新数组，不修改传入的
			expect(sort.value).not.toBe(previous);
			expect(JSON.stringify(previous)).toBe(snapshot);
			expect(ids()).toEqual(order);
			expect(priorities(wrapper)).toEqual(texts);
		}
		expect(th(0).attributes('aria-sort')).toBe('none');
	});

	it('the triangles set the order of their own column', async () => {
		const { sort, click } = await setupModel([A(ASC)]);
		await click(1, '.vc-table-sort__icon--descending');
		expect(sort.value).toEqual([A(ASC), B(DESC)]);
		await click(0, '.vc-table-sort__icon--descending');
		expect(sort.value).toEqual([A(DESC), B(DESC)]);
		await click(0, '.vc-table-sort__icon--descending');
		expect(sort.value).toEqual([B(DESC)]);
	});

	it('keeps empty values last within each group, and equal rows in their original order', async () => {
		const rows = createRows([[1, null], [null, 2], [1, 3], [1, 3], [null, 1], [1, 4]]);
		const { ids } = await setup({ data: rows, sort: [A(DESC), B(DESC)] }, createColumns());
		expect(ids()).toEqual([5, 2, 3, 0, 1, 4]);
	});

	it('mixes the built-in comparison with comparators', async () => {
		const compare = vi.fn((x: any, y: any) => x.b - y.b);
		const { ids } = await setup({ data, sort: [A(ASC), B(DESC)] }, createColumns('local', compare));
		expect(ids()).toEqual([3, 1, 2, 0]);
		// 前一列已分出先后的行不再比较
		compare.mock.calls.forEach(([x, y]) => expect(x.a).toBe(y.a));
	});

	it('leaves the rows alone when any sorted column is sorted externally', async () => {
		const { ids, th, click, sort, wrapper } = await setupModel([A(ASC)], createColumns('local', true));
		expect(ids()).toEqual([1, 3, 0, 2]);
		await click(1);
		expect(sort.value).toEqual([A(ASC), B(ASC)]);
		expect(ids()).toEqual([0, 1, 2, 3]);
		expect(th(0).attributes('aria-sort')).toBe(ASC);
		expect(priorities(wrapper)).toEqual(['1', '2']);
	});

	it('ignores items without an order and repeated columns, and drops them from the next value', async () => {
		const { ids, wrapper, click, sort } = await setupModel([{ prop: 'b', order: '' }, {}, A(DESC), A(ASC)]);
		expect(ids()).toEqual([0, 2, 1, 3]);
		expect(priorities(wrapper)).toEqual(['', '']);
		await click(1);
		expect(sort.value).toEqual([A(DESC), B(ASC)]);
	});

	it('skips a removed column and sorts by the rest', async () => {
		const exists = ref(true);
		const { ids } = await setup({ data, sort: [A(ASC), B(DESC)] }, () => [
			exists.value && <TableColumn key="a" prop="a" sortable="local" />,
			<TableColumn key="b" prop="b" sortable="local" />
		]);
		expect(ids()).toEqual([3, 1, 2, 0]);
		exists.value = false;
		await flush();
		expect(ids()).toEqual([2, 3, 0, 1]);
	});

	it('switches between an array and an object, and follows in-place changes of the array', async () => {
		const { sort, ids, wrapper, click } = await setupModel([A(ASC), B(DESC)]);
		expect(wrapper.findAll('.vc-table-sort.is-multiple')).toHaveLength(2);
		sort.value.reverse();
		await flush();
		expect(ids()).toEqual([3, 2, 1, 0]);

		sort.value = B(DESC);
		await flush();
		expect(ids()).toEqual([2, 3, 0, 1]);
		expect(wrapper.find('.vc-table-sort.is-multiple').exists()).toBe(false);
		expect(priorities(wrapper)).toEqual(['', '']);
		await click(0);
		expect(sort.value).toEqual(A(ASC));
	});
});

describe('Table local sort: data', () => {
	const sort = { prop: 'value', order: ASC };
	const columns = () => <TableColumn prop="value" sortable="local" />;

	it.each([['id'], [void 0]])('follows new arrays and in-place changes (primaryKey: %s)', async (primaryKey) => {
		const data = ref(toRows([2, 3, 1]));
		const { ids } = await setup(() => ({ data: data.value, sort, primaryKey }), columns);
		data.value.push({ id: 3, value: 0 });
		await flush();
		expect(ids()).toEqual([3, 2, 0, 1]);
		data.value.splice(0, 1);
		await flush();
		expect(ids()).toEqual([3, 2, 1]);
		data.value = toRows([5, 4]);
		await flush();
		expect(ids()).toEqual([1, 0]);
	});

	it('does not move a row whose field is edited in place', async () => {
		const data = ref(toRows([2, 3, 1]));
		const { ids } = await setup(() => ({ data: data.value, sort }), columns);
		data.value[2].value = 9;
		await flush();
		expect(ids()).toEqual([2, 0, 1]);
	});

	it('sorts again by the edited field after cancelling and applying the same sort', async () => {
		const data = ref(toRows([2, 3, 1]));
		const value = ref<any>(sort);
		const { ids } = await setup(() => ({ data: data.value, sort: value.value }), columns);
		data.value[2].value = 9;
		await flush();
		expect(ids()).toEqual([2, 0, 1]);
		value.value = {};
		await flush();
		value.value = sort;
		await flush();
		expect(ids()).toEqual([0, 1, 2]);
	});

	it('sorts every level of a tree; expanding does not sort again', async () => {
		const data = ref([
			{ id: 1, value: 2, children: [{ id: 11, value: 2 }, { id: 12, value: 1 }] },
			{ id: 2, value: 1, children: [{ id: 21, value: 1 }] }
		]);
		const { ids, store, table } = await setup(() => ({ data: data.value, sort, defaultExpandAll: true }), columns);
		expect(ids()).toEqual([2, 21, 1, 12, 11]);
		expect(store.tree.levels).toEqual([0, 1, 0, 1, 1]);

		data.value[0].value = 0;
		await flush();
		store.tree.toggle(store.states.data[1]);
		await flush();
		expect(ids()).toEqual([2, 1, 12, 11]);

		// 嵌套的原地增删：重新排列
		data.value[0].children.push({ id: 13, value: 0 });
		await flush();
		expect(ids()).toEqual([1, 13, 12, 11, 2]);
		// 导出包含折叠的子行，顺序一致
		expect(table.value.getSheet({ scope: 'all' }).body).toHaveLength(6);
		expect(store.tree.collect(true).data.map((row: any) => row.id)).toEqual([1, 13, 12, 11, 2, 21]);
		expect(data.value.map(row => row.id)).toEqual([1, 2]);
	});

	it('sorts lazily loaded children', async () => {
		const { ids, store } = await setup({
			data: [{ id: 1, value: 1, hasChildren: true }],
			sort,
			lazyTree: true,
			loadExpand: () => [{ id: 11, value: 2 }, { id: 12, value: 1 }]
		}, columns);
		store.tree.toggle(store.states.data[0]);
		await flush();
		expect(ids()).toEqual([1, 12, 11]);
	});

	it('leaves selection, summary, update:data and the selectable index to the original order', async () => {
		const selectable = vi.fn<(row: any, index: number) => boolean>(() => true);
		const onSelectAll = vi.fn();
		const data = toRows([2, 3, 1]);
		const { store, table } = await setup({ data, sort, showSummary: true, onSelectAll }, () => [
			<TableColumn key="s" type="selection" selectable={selectable} />,
			<TableColumn key="v" prop="value" sortable="local" />
		]);
		expect(store.states.data.map((row: any) => row.id)).toEqual([0, 1, 2]);
		selectable.mock.calls.forEach(([row, index]) => expect(row.id).toBe(index));
		store.selection.toggleAll();
		await sleep(30);
		expect(onSelectAll.mock.calls[0][0].selection.map((row: any) => row.id)).toEqual([0, 1, 2]);
		expect(store.summary.sum.value).toEqual({ value: 6 });
		expect(table.value.getSheet().body.map((cells: string[]) => cells.at(-1))).toEqual(['1', '2', '3']);
	});

	it('getSpan receives the rows on display', async () => {
		const getSpan = ({ row, rowIndex, rows }: any) => {
			expect(rows[rowIndex]).toBe(row);
			if (rows[rowIndex - 1]?.value === row.value) return [0, 0];
			let rowspan = 1;
			while (rows[rowIndex + rowspan]?.value === row.value) rowspan++;
			return [rowspan, 1];
		};
		const { store } = await setup({ data: toRows([2, 1, 2, 1, 1]), sort, getSpan }, columns);
		expect(store.states.list.map((block: any) => block.rows.map((row: any) => row.data.id))).toEqual([[1, 3, 4], [0, 2]]);
	});

	it('rows cannot be dragged while the table sorts them', async () => {
		const value = ref<any>(sort);
		const { store, wrapper } = await setup(() => ({ data: toRows([2, 1]), sort: value.value, draggable: true }), () => [
			<TableColumn key="d" type="drag" />,
			<TableColumn key="v" prop="value" sortable="local" />
		]);
		expect(store.drag.canDrag(store.states.list[0])).toBe(false);
		expect(wrapper.findAll('.vc-table__drag-handle.is-disabled')).toHaveLength(2);
		value.value = {};
		await flush();
		expect(store.drag.canDrag(store.states.list[0])).toBe(true);
		expect(wrapper.findAll('.vc-table__drag-handle.is-disabled')).toHaveLength(0);
	});

	it('appended pages join the order, and data keeps the loaded order', async () => {
		const onUpdate = vi.fn();
		const { ids, store } = await setup({ 'data': toRows([3, 1]), sort, 'onUpdate:data': onUpdate }, columns);
		// loadData 每次返回后的写入
		store.writeData([...store.states.data, { id: 2, value: 2 }, { id: 3, value: 0 }], true);
		await flush();
		expect(onUpdate.mock.calls[0][0].map((row: any) => row.id)).toEqual([0, 1, 2, 3]);
		expect(ids()).toEqual([3, 1, 2, 0]);
	});

	it('works in MTable', async () => {
		const { ids, th } = await setup({ data: toRows([2, 3, 1]) }, () => <MTableColumn prop="value" sortable="local" />, MTable);
		await th().trigger('click');
		await flush();
		expect(ids()).toEqual([2, 0, 1]);
	});
});
