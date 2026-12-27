// @vitest-environment jsdom

import { MTable, MTableColumn, Table, TableColumn } from '@deot/vc-components';
import { mount, enableAutoUnmount } from '@vue/test-utils';
import { computed, nextTick, ref } from 'vue';
import { vi } from 'vitest';

enableAutoUnmount(afterEach);

// 表头全选有 10ms 的防抖
const flush = async () => {
	await nextTick();
	await new Promise(resolve => setTimeout(resolve, 20));
	await nextTick();
};

const PAGE_SIZE = 3;
const createPage = (page: number) => Array.from({ length: PAGE_SIZE }, (_, i) => {
	const id = (page - 1) * PAGE_SIZE + i + 1;
	return { id, name: `条目 ${id}` };
});

const setup = async (options: any = {}) => {
	const { Component = Table, Column = TableColumn, values = ref([]), selectable, ...props } = options;
	const data = ref<any[]>(options.data || createPage(1));
	const table = ref<any>();
	const events: [string, any][] = [];
	const wrapper = mount(() => (
		<Component
			ref={table}
			primaryKey="id"
			{...props}
			data={data.value}
			selectedValues={values.value}
			onUpdate:selectedValues={(v: any[]) => {
				events.push(['update', v]);
				values.value = v;
			}}
			onSelect={(v: any) => events.push(['select', v])}
			onSelectAll={(v: any) => events.push(['select-all', v])}
			onSelectionChange={(v: any) => events.push(['change', v])}
		>
			<Column type="selection" selectable={selectable} />
			<Column label="名称" prop="name" />
		</Component>
	), { attachTo: document.body });
	await flush();

	const ids = (rows: any[]) => rows.map(row => row.id);
	const { store } = table.value;
	return {
		wrapper,
		table,
		store,
		data,
		values,
		events,
		ids,
		checked: () => ids(store.states.selection),
		names: () => events.splice(0).map(([name]) => name),
		// 第 0 个是表头的全选框
		check: async (index: number) => {
			await wrapper.findAll('input[type="checkbox"]')[index].trigger('click');
			await flush();
		},
		go: async (page: number) => {
			data.value = createPage(page);
			await flush();
		}
	};
};

describe('table selectedValues', () => {
	it('keeps the keys of other pages and checks the rows again without events', async () => {
		const { table, data, values, events, checked, names, go } = await setup();
		table.value.toggleRowSelection(data.value[1], true);
		await flush();
		expect(values.value).toEqual([2]);
		expect(names()).toEqual(['update', 'select', 'change']);

		await go(2);
		expect(checked()).toEqual([]);
		expect(values.value).toEqual([2]);
		table.value.toggleRowSelection(data.value[0]);
		await flush();
		expect(values.value).toEqual([2, 4]);
		names();

		await go(1);
		expect(checked()).toEqual([2]);
		expect(events).toEqual([]);
	});

	it('keeps the order: removed keys leave, new keys go last', async () => {
		const { table, data, values } = await setup({ values: ref([9, 3, 1]) });
		table.value.toggleRowSelection(data.value[2], false);
		table.value.toggleRowSelection(data.value[1], true);
		table.value.toggleRowSelection(data.value[1], true);
		expect(values.value).toEqual([9, 1, 2]);
	});

	it('select-all only changes the rows of the current data', async () => {
		const { store, table, values, names, go } = await setup({ values: ref([9, 2]) });
		expect(store.states.isAllSelected).toBe(false);
		table.value.toggleAllSelection();
		await flush();
		expect(values.value).toEqual([9, 2, 1, 3]);
		expect(store.states.isAllSelected).toBe(true);
		expect(names()).toEqual(['update', 'change', 'select-all']);

		await go(2);
		expect(store.states.isAllSelected).toBe(false);
		await go(1);
		expect(store.states.isAllSelected).toBe(true);

		table.value.toggleAllSelection();
		await flush();
		expect(values.value).toEqual([9]);
	});

	it('the header checkbox is not indeterminate when only other pages are selected', async () => {
		const { wrapper } = await setup({ values: ref([9]) });
		expect(wrapper.find('.vc-table__th .is-indeterminate').exists()).toBe(false);
	});

	it('clearSelection clears every page, once', async () => {
		const { table, values, events, names } = await setup({ values: ref([9, 1]) });
		table.value.clearSelection();
		await flush();
		expect(values.value).toEqual([]);
		expect(events[1][1]).toEqual({ selection: [], values: [] });
		expect(names()).toEqual(['update', 'change']);
		table.value.clearSelection();
		expect(names()).toEqual([]);
	});

	it('events carry the rows seen on other pages; values also has the rows never loaded', async () => {
		const { table, data, events, ids, go } = await setup({ values: ref([99]) });
		table.value.toggleRowSelection(data.value[0]);
		await go(2);
		events.length = 0;
		table.value.toggleRowSelection(data.value[0]);
		const [, [, select], [, change]] = events;
		expect(ids(select.selection)).toEqual([1, 4]);
		expect(select.selected).toBe(true);
		expect(ids(change.selection)).toEqual([1, 4]);
		expect(change.selection[0].name).toBe('条目 1');
		expect(change.values).toEqual([99, 1, 4]);
	});

	it('toggles a row of another page by its key', async () => {
		const { table, values, checked } = await setup({ values: ref([1]) });
		table.value.toggleRowSelection({ id: 7 }, true);
		table.value.toggleRowSelection({ id: 1 });
		await flush();
		expect(values.value).toEqual([7]);
		expect(checked()).toEqual([]);
	});

	it('external writes and in-place changes are applied without events', async () => {
		const { values, events, checked } = await setup();
		values.value = [1, 3];
		await flush();
		expect(checked()).toEqual([1, 3]);
		values.value.push(2);
		await flush();
		expect(checked()).toEqual([1, 2, 3]);
		values.value = [];
		await flush();
		expect(checked()).toEqual([]);
		expect(events).toEqual([]);
	});

	it('changing data and values together checks the new rows', async () => {
		const { data, values, checked, events } = await setup({ values: ref([1]) });
		data.value = createPage(2);
		values.value = [5];
		await flush();
		expect(checked()).toEqual([5]);
		expect(events).toEqual([]);
	});

	it('compares keys strictly', async () => {
		const { checked } = await setup({ values: ref(['1', 2]) });
		expect(checked()).toEqual([2]);
	});

	it('selectable: ignores unselectable rows in select-all, including the initial state', async () => {
		const { store, table, values } = await setup({ values: ref([1, 2]), selectable: (row: any) => row.id !== 3 });
		expect(store.states.isAllSelected).toBe(true);
		table.value.toggleAllSelection();
		await flush();
		expect(values.value).toEqual([]);
		table.value.toggleAllSelection();
		await flush();
		expect(values.value).toEqual([1, 2]);
	});

	it('tree: checks child rows, keeps removed keys, and selects lazily loaded children', async () => {
		const { table, data, values, store, checked } = await setup({
			data: [
				{ id: 1, name: '1', children: [{ id: 11, name: '1-1' }] },
				{ id: 2, name: '2', hasChildren: true }
			],
			values: ref([11, 2]),
			lazyTree: true,
			loadExpand: () => [{ id: 21, name: '2-1' }]
		});
		expect(checked()).toEqual([11, 2]);
		table.value.toggleRowExpansion(store.states.data[1]);
		await flush();
		expect(values.value).toEqual([11, 2, 21]);
		expect(checked()).toEqual([11, 2, 21]);

		data.value[0].children.splice(0, 1);
		await flush();
		expect(checked()).toEqual([2, 21]);
		expect(values.value).toEqual([11, 2, 21]);
	});

	it('a computed can express "everything except": new pages come checked, unticked rows are excluded', async () => {
		const excluded = ref<number[]>([]);
		const data = ref(createPage(1));
		const pageIds = computed(() => data.value.map(row => row.id));
		const values = computed({
			get: () => pageIds.value.filter(id => !excluded.value.includes(id)),
			set: (v) => {
				excluded.value = [
					...excluded.value.filter(id => !pageIds.value.includes(id)),
					...pageIds.value.filter(id => !v.includes(id))
				];
			}
		});
		const { table, store, checked, go } = await setup({ values, data });
		expect(store.states.isAllSelected).toBe(true);
		table.value.toggleRowSelection(data.value[1]);
		await flush();
		expect(excluded.value).toEqual([2]);

		await go(2);
		expect(checked()).toEqual([4, 5, 6]);
		table.value.toggleAllSelection();
		await flush();
		expect(excluded.value).toEqual([2, 4, 5, 6]);

		await go(1);
		expect(checked()).toEqual([1, 3]);
		table.value.toggleRowSelection(data.value[1]);
		await flush();
		expect(excluded.value).toEqual([4, 5, 6]);
	});

	it('clicking the row checkbox works on both ends', async () => {
		for (const [Component, Column] of [[Table, TableColumn], [MTable, MTableColumn]]) {
			const { check, values, checked, wrapper } = await setup({ Component, Column, values: ref([9]) });
			await check(2);
			expect(values.value).toEqual([9, 2]);
			expect(checked()).toEqual([2]);
			wrapper.unmount();
		}
	});

	it('is ignored with a warning when primaryKey is missing', async () => {
		vi.stubEnv('NODE_ENV', 'development');
		const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { table, data, checked, names, events } = await setup({ primaryKey: void 0, values: ref([1]) });
		expect(spy.mock.calls.flat().join()).toContain('selectedValues');
		expect(checked()).toEqual([]);
		table.value.toggleRowSelection(data.value[0]);
		expect(events[1][1].values).toBe(void 0);
		expect(names()).toEqual(['select', 'change']);
		spy.mockRestore();
		vi.unstubAllEnvs();
	});

	it('uncontrolled: raw rows can be toggled repeatedly, also after select-all', async () => {
		const rows = createPage(1);
		const { table, checked } = await setup({ values: ref(void 0), data: rows });
		// 同 paging 换页后逐行补勾：传入的是原始行，且不触发 select
		rows.forEach(row => table.value.toggleRowSelection(row, true, false));
		rows.forEach(row => table.value.toggleRowSelection(row, true, false));
		expect(checked()).toEqual([1, 2, 3]);
		table.value.toggleRowSelection(rows[1]);
		expect(checked()).toEqual([1, 3]);

		table.value.toggleAllSelection();
		await flush();
		expect(checked()).toEqual([1, 3, 2]);
		table.value.toggleRowSelection(rows[0]);
		expect(checked()).toEqual([3, 2]);
	});

	it('uncontrolled: a raw row is still found after rows are removed in place', async () => {
		const rows = createPage(1);
		const { table, data, checked } = await setup({ values: ref(void 0), data: rows });
		rows.forEach(row => table.value.toggleRowSelection(row, true, false));
		data.value.splice(2, 1);
		await flush();
		expect(checked()).toEqual([1, 2]);
		table.value.toggleRowSelection(rows[0]);
		expect(checked()).toEqual([2]);
	});

	it('uncontrolled: clears on new data, and values follows the selection', async () => {
		const { table, data, events, names, checked, go } = await setup({ values: ref(void 0) });
		// 不写回，保持不受控
		table.value.toggleRowSelection(data.value[1]);
		expect(events[1][1].values).toEqual([2]);
		expect(names()).toEqual(['select', 'change']);
		await go(2);
		expect(checked()).toEqual([]);
		expect(events[0][1]).toEqual({ selection: [], values: [] });
	});
});
