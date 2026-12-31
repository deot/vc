// @vitest-environment jsdom

import { enableAutoUnmount } from '@vue/test-utils';
import { vi } from 'vitest';
import { buildItems, mockGeometry, ROW_SIZE, settle, mountList } from './fixtures/geometry';
import { sleep } from './fixtures/load';

const { geometry, resize } = mockGeometry();
enableAutoUnmount(afterEach);

const mountRows = async (count: number, props: any = {}) => {
	// 隐藏池里渲染过的行
	const pooled = new Set<number>();
	const render = ({ row }: any) => (
		<div
			class="row"
			data-id={row.id}
			onVnodeMounted={(vnode: any) => vnode.el.closest('.vc-recycle-list__pool') && pooled.add(row.id)}
		/>
	);
	const base = await mountList({ data: buildItems(count), ...props }, { render });
	const { states } = base.list.value.store;
	return {
		...base,
		states,
		pooled,
		sizeOf: (index: number) => states.rebuildData[index].raw.size as number
	};
};

describe('RecycleList：自动预估尺寸', () => {
	it('首批实测之后，其余的行按平均尺寸一次构建完，不进隐藏池', async () => {
		buildItems(20).forEach(({ id }) => (geometry.rows[id] = id % 2 ? 60 : 40));
		const { states, pooled, sizeOf } = await mountRows(200);
		expect([...pooled].sort((a, b) => a - b)).toEqual(buildItems(20).map(item => item.id));
		expect(states.rebuildData.length).toBe(200);
		expect(sizeOf(0)).toBe(40);
		expect(sizeOf(199)).toBe(50);
		expect(states.contentMaxSize).toBe(200 * 50);
		expect(states.isBuilt).toBe(true);
	});

	it('渲染出来后按实际尺寸校正', async () => {
		buildItems(100, 100).forEach(({ id }) => (geometry.rows[id] = 70));
		const { list, el, sizeOf, states } = await mountRows(200);
		expect(sizeOf(150)).toBe(ROW_SIZE);

		list.value.scrollToIndex(150);
		await settle();
		expect(sizeOf(150)).toBe(70);
		expect(sizeOf(199)).toBe(ROW_SIZE);
		// 上方渲染出来的行也变高了：仍对齐到目标行
		expect(el.scrollTop).toBe(states.rebuildData[150].raw.position);
	});

	it('追加的行用预估尺寸，已测过的不变', async () => {
		geometry.rows[3] = 80;
		const { data, states, pooled, sizeOf } = await mountRows(20);
		data.value = [...data.value, ...buildItems(100, 20)];
		await settle();
		expect(states.rebuildData.length).toBe(120);
		expect(sizeOf(3)).toBe(80);
		expect(sizeOf(100)).toBe(42);
		expect(pooled.size).toBe(20);
	});

	it('远程的下一页用预估尺寸', async () => {
		const loadData = vi.fn(async ({ page, loaded }: any) => ({ data: buildItems(20, loaded), finished: page === 3 }));
		const { states, pooled, scroll } = await mountRows(0, { disabled: false, loadData });
		expect(states.rebuildData.length).toBe(20);
		await scroll(20 * ROW_SIZE);
		expect(states.rebuildData.length).toBe(40);
		expect(pooled.size).toBe(20);
	});

	it('换成另一批数据后重新实测', async () => {
		const { data, sizeOf, pooled } = await mountRows(100);
		data.value = [];
		await settle();
		pooled.clear();
		buildItems(100, 1000).forEach(({ id }) => (geometry.rows[id] = 90));
		data.value = buildItems(100, 1000);
		await settle();
		expect(pooled.size).toBe(20);
		expect(sizeOf(99)).toBe(90);
	});

	it('多列、inverted、返回 undefined 的 estimateSize 仍逐项实测', async () => {
		const columns = await mountRows(30, { columns: 2, batchCount: 30 });
		expect(columns.pooled.size).toBe(30);
		const inverted = await mountRows(30, { inverted: true, batchCount: 30 });
		expect(inverted.pooled.size).toBe(30);
		const estimated = await mountRows(30, { estimateSize: () => undefined, batchCount: 30 });
		expect(estimated.pooled.size).toBe(30);
	});

	it('refreshLayout：渲染着的行变了，其余的行按新的平均尺寸预估；没变则保留', async () => {
		geometry.rows[2] = 80;
		const { list, pooled, sizeOf, scroll } = await mountRows(100);
		await scroll(50 * ROW_SIZE);
		pooled.clear();

		await list.value.refreshLayout();
		await settle();
		expect(sizeOf(2)).toBe(80);

		buildItems(100).forEach(({ id }) => (geometry.rows[id] = 100));
		await list.value.refreshLayout();
		await settle();
		expect(sizeOf(2)).toBe(100);
		expect(sizeOf(99)).toBe(100);
		expect(pooled.size).toBe(0);
	});

	it('列表隐藏时打开：显示后仍从首批实测开始', async () => {
		geometry.client = 0;
		geometry.width = 0;
		buildItems(100).forEach(({ id }) => (geometry.rows[id] = 0));
		const { states, el, sizeOf } = await mountRows(100);
		expect(states.contentMaxSize).toBe(0);

		geometry.client = 200;
		geometry.width = 300;
		buildItems(100).forEach(({ id }) => (geometry.rows[id] = 50));
		resize(el);
		await sleep(80);
		await settle();
		expect(states.rebuildData.length).toBe(100);
		expect(sizeOf(99)).toBe(50);
	});
});
