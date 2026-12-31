// @vitest-environment jsdom

import { enableAutoUnmount } from '@vue/test-utils';
import { vi } from 'vitest';
import { buildItems, mockGeometry, settle, mountList } from './fixtures/geometry';

const { geometry, getDrawnRows } = mockGeometry();
enableAutoUnmount(afterEach);

const COUNT = 200;

/**
 * 各行高度带小数的列表（移动端多数屏宽、浏览器缩放时）
 * @param sizeOf 按 id 取行高
 * @param props 列表的属性
 * @returns 列表实例与所在的列
 */
const mountRows = async (sizeOf: (id: number) => number, props: any = {}) => {
	buildItems(COUNT).forEach(({ id }) => (geometry.rows[id] = sizeOf(id)));
	const handleResize = vi.fn();
	const base = await mountList({ data: buildItems(COUNT), ...props, onRowResize: handleResize });
	const { wrapper, list } = base;
	const { store } = list.value;
	const columnOf = () => wrapper.find('.vc-recycle-list__column').element as HTMLElement;
	return {
		...base,
		store,
		handleResize,
		columnOf
	};
};

describe('RecycleList：行高带小数', () => {
	it('按实际高度累加：滚动时行在内容里的位置不变，内容尺寸准确', async () => {
		const sizeOf = (id: number) => 30.4 + (id % 7) * 3.3;
		const { store, scroll, wrapper } = await mountRows(sizeOf);
		const positions: number[] = [];
		buildItems(COUNT).reduce((sum, { id }) => (positions.push(sum), sum + sizeOf(id)), 0);

		for (let top = 0; top < 2000; top += 90) {
			await scroll(top);
			const rows = getDrawnRows(wrapper);
			expect(rows.length).toBeGreaterThan(3);
			rows.forEach(({ id, start }) => expect(start).toBeCloseTo(positions[id!], 2));
		}
		await scroll(100000);
		await scroll(100000);
		expect(store.nodes.get(COUNT - 1).raw.size).toBeCloseTo(sizeOf(COUNT - 1), 2);
	});

	it('列平移整数像素，小数部分留给布局：平移带小数时文字与边线会发虚', async () => {
		const { scroll, columnOf } = await mountRows(() => 40.4, { estimateSize: 40.4 });
		await scroll(7 * 40.4 + 10);
		const { transform, paddingTop } = columnOf().style;
		expect(transform).toBe('translateY(282px)');
		expect(parseFloat(paddingTop)).toBeCloseTo(0.8, 2);
	});

	it('行高是整数时不写多余的样式', async () => {
		const { scroll, columnOf } = await mountRows(() => 40, { estimateSize: 40 });
		await scroll(7 * 40 + 10);
		expect(columnOf().style.transform).toBe('translateY(280px)');
		expect(columnOf().style.paddingTop).toBe('');
	});

	it('浏览器把尺寸取整到 1/64px，与预估值相差的这一点不必校正', async () => {
		const { store, scroll, handleResize } = await mountRows(() => 42.234375, { estimateSize: 42.24 });
		await scroll(3000);
		expect(handleResize).not.toBeCalled();
		expect(store.states.contentMaxSize).toBeCloseTo(COUNT * 42.24, 2);
	});

	it('有吸顶的标题时精确校正：标题按记录的位置放置，相差的这一点逐行累积会看得出来', async () => {
		const { store, scroll } = await mountRows(() => 42.234375, { estimateSize: 42.24, sticky: ({ row }: any) => row.id === 0 });
		await scroll(420);
		expect(store.nodes.get(12).raw.size).toBe(42.234375);
	});

	it('没有 estimateSize、各行等高：其余的行直接按这个高度预估，渲染出来不必再校正', async () => {
		const { store, scroll, handleResize } = await mountRows(() => 42.3);
		expect(store.states.contentMaxSize).toBeCloseTo(COUNT * 42.3, 2);
		handleResize.mockClear();
		await scroll(3000);
		await settle();
		expect(handleResize).not.toBeCalled();
	});
});
