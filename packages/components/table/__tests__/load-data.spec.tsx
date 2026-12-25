// @vitest-environment jsdom

import { MTable, MTableColumn, Table, TableColumn } from '@deot/vc-components';
import { mount, enableAutoUnmount } from '@vue/test-utils';
import { nextTick, ref, shallowRef } from 'vue';
import { vi } from 'vitest';
import { collectRejections, createRequests, mockViewport } from '../../recycle-list/__tests__/fixtures/load';

enableAutoUnmount(afterEach);

const sleep = (time = 0) => new Promise(resolve => setTimeout(resolve, time));
const settle = async (rounds = 25) => {
	for (let i = 0; i < rounds; i++) {
		await nextTick();
		await sleep(0);
	}
};
const buildRows = (count: number, start = 0) => Array.from({ length: count }, (_, i) => ({
	id: `id__${start + i}`,
	name: `name-${start + i}`
}));

// 表体视口固定高 200，行高由 rowHeight 给出
const VIEWPORT = 200;
mockViewport(VIEWPORT);

const rejections = collectRejections();
afterEach(async () => {
	await sleep(0);
	expect(rejections).toEqual([]);
});

const setup = async (props: any = {}, options: any = {}) => {
	const { slots = {}, columns, Component = Table, Column = TableColumn } = options;
	const table = ref<any>();
	const updates: any[][] = [];
	const states: any[] = [];
	const wrapper = mount(() => (
		<Component
			ref={table}
			height={300}
			rowHeight={40}
			primaryKey="id"
			onUpdate:data={(v: any[]) => updates.push(v)}
			onLoadChange={(v: any) => states.push(v)}
			{...(typeof props === 'function' ? props() : props)}
		>
			{{
				default: columns || (() => [<Column type="selection" width={40} />, <Column label="Name" prop="name" width={120} />]),
				...slots
			}}
		</Component>
	), { attachTo: document.body });
	await settle(6);
	const { store } = table.value;
	const ids = () => store.states.data.map((row: any) => row.id);
	const last = () => states[states.length - 1];
	return { wrapper, table, store, updates, states, last, ids };
};

describe('Table loadData', () => {
	it('loads page by page until the screen is filled, one request at a time', async () => {
		// 每页 3 行 × 40px，视口 200px：2 页填满
		const loadData = vi.fn(async ({ page, loaded }: any) => ({ data: buildRows(3, loaded), finished: page === 10 }));
		const { ids, updates, last } = await setup({ loadData, recycleListOptions: { threshold: 0 } });
		await settle();
		const calls = loadData.mock.calls.map(([v]) => v);
		expect(calls).toEqual(calls.map((_, i) => ({ page: i + 1, loaded: i * 3 })));
		expect(ids()).toEqual(buildRows(calls.length * 3).map(row => row.id));
		expect(calls.length * 3 * 40).toBeGreaterThanOrEqual(VIEWPORT);
		// 填满后不再请求
		expect(calls).toHaveLength(2);
		expect(updates).toHaveLength(calls.length);
		expect(last()).toMatchObject({ isEnd: false, isLoading: false, isError: false, loaded: calls.length * 3 });
	});

	it.each([
		['height', { height: 300 }, true],
		['max-height', { height: void 0, maxHeight: 300 }, true],
		['outer scroll', { height: void 0 }, false]
	])('uses the virtual list with %s', async (_, props, fill) => {
		const { wrapper, table, ids } = await setup({ ...props, loadData: async () => ({ data: buildRows(4), finished: true }) });
		await settle();
		const list = wrapper.findComponent({ name: 'vc-recycle-list' });
		expect(list.exists()).toBe(true);
		expect(list.props('fill')).toBe(fill);
		expect(ids()).toHaveLength(4);
		expect(table.value.layout.usesRecycleList.value).toBe(true);
	});

	it('stays the same without loadData', async () => {
		const { wrapper, table } = await setup({ height: void 0, maxHeight: 300, data: buildRows(2) });
		expect(wrapper.findComponent({ name: 'vc-recycle-list' }).exists()).toBe(false);
		expect(wrapper.classes()).not.toContain('vc-table--remote');
		await table.value.reset();
		expect(table.value.store.states.data).toHaveLength(2);
	});

	it('ends on an empty page, an explicit finished, or an invalid response', async () => {
		for (const response of [[], { data: [], finished: true }, false, undefined]) {
			const loadData = vi.fn(async ({ page }: any) => (page === 1 ? buildRows(2) : response));
			const { ids, last } = await setup({ loadData });
			await settle();
			expect(loadData).toHaveBeenCalledTimes(2);
			expect(ids()).toHaveLength(2);
			expect(last()).toMatchObject({ isEnd: true, isEmpty: false, loaded: 2 });
		}
	});

	it('appends after the initial data', async () => {
		const loadData = vi.fn(async () => ({ data: buildRows(2, 2), finished: true }));
		const { ids } = await setup({ data: buildRows(2), loadData });
		await settle();
		expect(loadData.mock.calls).toEqual([[{ page: 1, loaded: 2 }]]);
		expect(ids()).toEqual(['id__0', 'id__1', 'id__2', 'id__3']);
	});

	it.each([
		['ref', (v: any[]) => ref<any[]>(v)],
		['shallowRef', (v: any[]) => shallowRef<any[]>(v)]
	])('keeps v-model:data (%s) in sync and keeps the selection', async (_, create) => {
		const { pending, loadData } = createRequests();
		const data = create([]);
		const onSelectionChange = vi.fn();
		const { store, table, ids } = await setup(() => ({
			'data': data.value,
			loadData,
			'onUpdate:data': (v: any[]) => (data.value = v),
			'onSelection-change': onSelectionChange
		}));
		pending[0].resolve(buildRows(2));
		await settle();
		table.value.toggleRowSelection(store.states.data[0]);
		table.value.setCurrentRow(store.states.data[1]);
		onSelectionChange.mockClear();

		pending[1].resolve({ data: buildRows(2, 2), finished: true });
		await settle();
		expect(ids()).toHaveLength(4);
		expect(data.value.map(row => row.id)).toEqual(ids());
		expect(store.states.selection.map((row: any) => row.id)).toEqual(['id__0']);
		expect(store.states.currentRow.id).toBe('id__1');
		expect(store.states.isAllSelected).toBe(false);
		expect(onSelectionChange).not.toHaveBeenCalled();

		// 业务自己换成别的数组：仍按换了数据处理
		data.value = buildRows(1, 50);
		await settle();
		expect(ids()).toEqual(['id__50']);
		expect(store.states.selection).toEqual([]);
	});

	it('syncs rows the caller adds right after update:data', async () => {
		const data = ref<any[]>([]);
		const { ids } = await setup(() => ({
			'data': data.value,
			'loadData': async () => ({ data: buildRows(2), finished: true }),
			'onUpdate:data': (v: any[]) => {
				data.value = v;
				data.value.push({ id: 'extra', name: 'extra' });
			}
		}));
		await settle();
		expect(ids()).toEqual(['id__0', 'id__1', 'extra']);
	});

	it('merges appended rows when getSpan reads the rows written back by the caller', async () => {
		const { pending, loadData } = createRequests();
		const data = ref<any[]>([]);
		const { wrapper } = await setup(() => ({
			loadData,
			'data': data.value,
			'getSpan': ({ rowIndex, columnIndex }: any) => {
				if (columnIndex !== 1) return;
				return rowIndex % 2 ? [0, 0] : [Math.min(2, data.value.length - rowIndex), 1];
			},
			'onUpdate:data': (v: any[]) => (data.value = v)
		}));
		const spans = () => wrapper.findAll('.vc-table__body-wrapper .vc-recycle-list__column [data-column="1"]').map((el) => {
			return `${el.attributes('data-row')}×${el.attributes('aria-rowspan') || 1}`;
		});
		pending[0].resolve(buildRows(3));
		await settle();
		expect(spans()).toEqual(['0×2', '2×1']);

		pending[1].resolve({ data: buildRows(1, 3), finished: true });
		await settle();
		expect(spans()).toEqual(['0×2', '2×2']);
	});

	it('keeps the selected ranges and finds the current row that arrives later', async () => {
		const { pending, loadData } = createRequests();
		const { store } = await setup({ loadData, rangeSelectable: true, currentRowValue: 'id__3' });
		pending[0].resolve(buildRows(2));
		await settle();
		store.range.set([{ start: { rowIndex: 0, columnIndex: 1 }, end: { rowIndex: 1, columnIndex: 1 } }]);
		const ranges = JSON.stringify(store.range.ranges);
		expect(store.range.ranges).toHaveLength(1);
		expect(store.states.currentRow).toBe(null);

		pending[1].resolve({ data: buildRows(2, 2), finished: true });
		await settle();
		expect(JSON.stringify(store.range.ranges)).toBe(ranges);
		expect(store.states.currentRow.id).toBe('id__3');
	});

	it('shows the empty text only after loading ends without rows', async () => {
		const { pending, loadData } = createRequests();
		const { wrapper } = await setup({ loadData });
		expect(wrapper.find('.vc-table__empty-wrapper').exists()).toBe(false);
		expect(wrapper.find('.vc-table__empty-placeholder').exists()).toBe(false);
		expect((wrapper.find('.vc-recycle-list__loading').element as HTMLElement).style.visibility).toBe('visible');
		pending[0].resolve([]);
		await settle();
		expect(wrapper.find('.vc-table__empty-text').text()).toBe('暂无数据');
	});

	it('shows the summary for loaded rows even when data is not bound', async () => {
		const { wrapper } = await setup({ loadData: async () => ({ data: buildRows(2), finished: true }), showSummary: true });
		await settle();
		expect((wrapper.find('.vc-table__footer-wrapper').element as HTMLElement).style.display).toBe('');
	});

	it('counts rows, not merged blocks', async () => {
		const loadData = vi.fn(async ({ loaded }: any) => ({ data: buildRows(4, loaded), finished: loaded === 4 }));
		// 每 2 行合并一次
		const getSpan = ({ rowIndex, columnIndex }: any) => (columnIndex === 0 ? (rowIndex % 2 ? [0, 0] : [2, 1]) : [1, 1]);
		const { store, last } = await setup({ loadData, getSpan });
		await settle();
		expect(loadData.mock.calls.map(([v]) => v.loaded)).toEqual([0, 4]);
		expect(store.states.list).toHaveLength(4);
		expect(last()).toMatchObject({ isEnd: true, loaded: 8 });
	});

	it('counts root rows for tree data and works together with loadExpand', async () => {
		const { pending, loadData } = createRequests();
		const loadExpand = vi.fn(async (row: any) => [{ id: `${row.id}-child`, name: 'child' }]);
		const { store, table, ids } = await setup({ loadData, loadExpand, lazyTree: true });
		pending[0].resolve(buildRows(2).map(row => ({ ...row, hasChildren: true })));
		await settle();
		table.value.toggleRowExpansion(store.states.data[0]);
		await settle();
		expect(store.states.renderData.map((row: any) => row.id)).toEqual(['id__0', 'id__0-child', 'id__1']);

		expect(loadData).toHaveBeenLastCalledWith({ page: 2, loaded: 2 });
		pending[1].resolve({ data: buildRows(1, 2), finished: true });
		await settle();
		expect(ids()).toEqual(['id__0', 'id__1', 'id__2']);
		// 已展开的子行保留，不重新加载
		expect(store.states.renderData).toHaveLength(4);
		expect(loadExpand).toHaveBeenCalledTimes(1);
	});

	it('continues from the reordered rows after a drag', async () => {
		const { pending, loadData } = createRequests();
		const { store, ids } = await setup({ loadData, draggable: true });
		pending[0].resolve(buildRows(3));
		await settle();
		const [first, , third] = store.states.list;
		store.drag.apply(first, store.drag.getMove(first, third, 'after')!);
		pending[1].resolve({ data: buildRows(1, 3), finished: true });
		await settle();
		expect(ids()).toEqual(['id__1', 'id__2', 'id__0', 'id__3']);
	});

	it('treats a copy of the initial rows as new data after more rows are appended', async () => {
		const { pending, loadData } = createRequests();
		const data = ref<any[]>(buildRows(1));
		const { store, table } = await setup(() => ({ data: data.value, loadData }));
		pending[0].resolve({ data: buildRows(2, 1), finished: true });
		await settle();
		table.value.toggleRowSelection(store.states.data[0], true);
		await settle();
		expect(store.states.selection).toHaveLength(1);

		data.value = [...data.value];
		await settle();
		expect(store.states.data).toHaveLength(1);
		expect(store.states.selection).toEqual([]);
	});

	it('does not render append again while scrolling', async () => {
		const append = vi.fn(() => <div class="tail" />);
		const { wrapper } = await setup({ data: buildRows(100) }, { slots: { append } });
		await settle();
		const scroller = wrapper.find('.vc-recycle-list__wrapper').element;
		const firstRow = () => wrapper.find('.vc-table__body-wrapper .vc-table__td').attributes('data-row');
		const before = firstRow();
		append.mockClear();
		for (const y of [400, 800, 1200]) {
			scroller.scrollTop = y;
			scroller.dispatchEvent(new Event('scroll'));
			await settle();
		}
		expect(firstRow()).not.toBe(before);
		expect(append).not.toHaveBeenCalled();
	});

	it('defers append until the remote ends with lazyTail', async () => {
		const { pending, loadData } = createRequests();
		const { wrapper } = await setup({ loadData, lazyTail: true }, { slots: { append: () => <div class="tail" /> } });
		pending[0].resolve(buildRows(2));
		await settle();
		expect(wrapper.find('.tail').exists()).toBe(false);
		pending[1].resolve(false);
		await settle();
		expect(wrapper.find('.tail').exists()).toBe(true);
	});

	it('retries the failed page from the hint', async () => {
		const { pending, loadData } = createRequests();
		const { wrapper, ids, last } = await setup({ loadData });
		pending[0].resolve(buildRows(2));
		await settle();
		pending[1].reject(new Error('offline'));
		await settle();
		expect(rejections.splice(0).map(e => e.message)).toEqual(['offline']);
		expect(last()).toMatchObject({ isError: true, isLoading: false, loaded: 2 });
		expect(wrapper.find('.vc-table__empty-wrapper').exists()).toBe(false);

		await wrapper.find('.vc-recycle-list__retry').trigger('click');
		await settle(6);
		expect(loadData).toHaveBeenLastCalledWith({ page: 2, loaded: 2 });
		pending[2].resolve({ data: buildRows(1, 2), finished: true });
		await settle();
		expect(ids()).toHaveLength(3);
		expect(last()).toMatchObject({ isError: false, isEnd: true });
	});

	it('works with a loading skeleton', async () => {
		const loadData = vi.fn(async ({ loaded }: any) => {
			await sleep(5);
			return { data: buildRows(2, loaded), finished: loaded === 2 };
		});
		const { wrapper, ids } = await setup({
			loadData,
			recycleListOptions: { batchCount: 3, renderPlaceholder: () => <i class="skeleton" /> }
		});
		await settle(50);
		expect(loadData.mock.calls.map(([v]) => v)).toEqual([{ page: 1, loaded: 0 }, { page: 2, loaded: 2 }]);
		expect(ids()).toHaveLength(4);
		const list = wrapper.findComponent({ name: 'vc-recycle-list' }).vm as any;
		expect(list.$.exposed.store.states.rebuildData).toHaveLength(4);
	});

	describe('reset', () => {
		it('clears the rows and the selection, then loads from the first page', async () => {
			const { pending, loadData } = createRequests();
			const { store, table, ids, updates } = await setup({ loadData });
			pending[0].resolve({ data: buildRows(3), finished: true });
			await settle();
			table.value.toggleRowSelection(store.states.data[0]);

			const done = table.value.reset();
			await settle(6);
			expect(ids()).toEqual([]);
			expect(updates[updates.length - 1]).toEqual([]);
			expect(store.states.selection).toEqual([]);
			expect(loadData).toHaveBeenLastCalledWith({ page: 1, loaded: 0 });
			pending[1].resolve({ data: buildRows(1, 9), finished: true });
			await done;
			await settle();
			expect(ids()).toEqual(['id__9']);
		});

		it('keeps the old rows until the first page returns when silent', async () => {
			const { pending, loadData } = createRequests();
			const { table, ids, updates, last } = await setup({ loadData });
			pending[0].resolve({ data: buildRows(3), finished: true });
			await settle();
			const count = updates.length;

			table.value.reset(true);
			await settle(6);
			expect(ids()).toHaveLength(3);
			expect(loadData).toHaveBeenLastCalledWith({ page: 1, loaded: 0 });
			pending[1].resolve({ data: buildRows(2, 9), finished: true });
			await settle();
			expect(ids()).toEqual(['id__9', 'id__10']);
			expect(updates).toHaveLength(count + 1);
			expect(last()).toMatchObject({ isEnd: true, isSilentRefresh: false, loaded: 2 });
		});

		it('keeps the old rows when a silent reset fails, and retries it as a refresh', async () => {
			const { pending, loadData } = createRequests();
			const { wrapper, table, ids } = await setup({ loadData });
			pending[0].resolve({ data: buildRows(3), finished: true });
			await settle();
			const failed = table.value.reset(true);
			await settle(6);
			pending[1].reject(new Error('offline'));
			await expect(failed).rejects.toThrow('offline');
			await settle();
			expect(ids()).toHaveLength(3);

			await wrapper.find('.vc-recycle-list__retry').trigger('click');
			await settle(6);
			expect(loadData).toHaveBeenLastCalledWith({ page: 1, loaded: 0 });
			pending[2].resolve({ data: buildRows(1, 9), finished: true });
			await settle();
			expect(ids()).toEqual(['id__9']);
		});

		it('shows the empty text after a silent reset returns nothing', async () => {
			const { pending, loadData } = createRequests();
			const { wrapper, table, ids } = await setup({ loadData });
			pending[0].resolve({ data: buildRows(3), finished: true });
			await settle();
			table.value.reset(true);
			await settle(6);
			pending[1].resolve([]);
			await settle();
			expect(ids()).toEqual([]);
			expect(wrapper.find('.vc-table__empty-text').exists()).toBe(true);
		});

		it('ignores the request sent before reset', async () => {
			const { pending, loadData } = createRequests();
			const { table, ids, updates } = await setup({ loadData });
			table.value.reset();
			await settle(6);
			expect(loadData).toHaveBeenCalledTimes(2);
			pending[0].resolve({ data: buildRows(5), finished: true });
			await settle();
			expect(ids()).toEqual([]);
			expect(updates).toEqual([]);
			pending[1].resolve({ data: buildRows(1, 9), finished: true });
			await settle();
			expect(ids()).toEqual(['id__9']);
		});
	});

	it('continues where it stopped when the body is mounted again', async () => {
		const loadData = vi.fn(async ({ page, loaded }: any) => ({ data: buildRows(2, loaded), finished: page === 2 }));
		const isVisible = ref(true);
		const { ids, last } = await setup({ loadData }, {
			columns: () => isVisible.value && <TableColumn label="Name" prop="name" width={120} />
		});
		await settle();
		expect(ids()).toHaveLength(4);
		isVisible.value = false;
		await sleep(80);
		await settle();
		isVisible.value = true;
		await sleep(80);
		await settle();
		expect(loadData).toHaveBeenCalledTimes(2);
		expect(ids()).toHaveLength(4);
		expect(last()).toMatchObject({ isEnd: true, loaded: 4 });
	});

	it('replaces the old rows when reset silently while the body is not mounted', async () => {
		const { pending, loadData } = createRequests();
		const isVisible = ref(true);
		const { table, ids } = await setup({ loadData }, {
			columns: () => isVisible.value && <TableColumn label="Name" prop="name" width={120} />
		});
		pending[0].resolve({ data: buildRows(3), finished: true });
		await settle();
		isVisible.value = false;
		await sleep(80);
		await settle();
		table.value.reset(true);
		isVisible.value = true;
		await sleep(80);
		await settle();
		expect(loadData).toHaveBeenLastCalledWith({ page: 1, loaded: 0 });
		pending[1].resolve({ data: buildRows(1, 9), finished: true });
		await settle();
		expect(ids()).toEqual(['id__9']);
	});

	it('MTable shares the behaviour', async () => {
		const loadData = vi.fn(async ({ loaded }: any) => ({ data: buildRows(2, loaded), finished: loaded === 2 }));
		const { wrapper, ids, last } = await setup({ loadData }, { Component: MTable, Column: MTableColumn });
		await settle();
		expect(wrapper.classes()).toContain('vcm-table');
		expect(ids()).toHaveLength(4);
		expect(last()).toMatchObject({ isEnd: true, loaded: 4 });
	});
});
