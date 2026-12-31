// @vitest-environment jsdom

import { enableAutoUnmount } from '@vue/test-utils';
import { buildItems, CLIENT_SIZE, mockGeometry, ROW_SIZE, settle, mountList } from './fixtures/geometry';
import { sleep } from './fixtures/load';

const { geometry, resize } = mockGeometry();
enableAutoUnmount(afterEach);

const mountRows = async (count: number, props: any = {}) => {
	const base = await mountList({ inverted: true, data: buildItems(count), estimateSize: ROW_SIZE, ...props });
	const { data, el, wrapper } = base;
	return {
		...base,
		append: async (size = 1) => {
			data.value = [...data.value, ...buildItems(size, data.value.at(-1).id + 1)];
			await settle();
		},
		// 离末端的距离
		getDistance: () => el.scrollHeight - el.clientHeight - el.scrollTop,
		getRows: () => wrapper.findAll('.vc-recycle-list__column .row').map(row => Number(row.attributes('data-id'))),
		getRow: (id: number) => wrapper.find(`.vc-recycle-list__column .row[data-id="${id}"]`).element.parentElement!
	};
};

describe('RecycleList inverted：停在末端时跟随', () => {
	it('尾部追加', async () => {
		const { getDistance, append, getRows, el } = await mountRows(50);
		expect(getDistance()).toBe(0);

		await append();
		expect(getDistance()).toBe(0);
		expect(el.scrollTop).toBe(51 * ROW_SIZE - CLIENT_SIZE);
		expect(getRows()).toContain(50);

		await append(30);
		expect(getDistance()).toBe(0);
		expect(getRows()).toContain(80);
	});

	it('内容从不足一屏长到超过一屏', async () => {
		const { getDistance, append, el } = await mountRows(2);
		expect(el.scrollTop).toBe(0);
		await append(10);
		expect(getDistance()).toBe(0);
		expect(el.scrollTop).toBe(12 * ROW_SIZE - CLIENT_SIZE);
	});

	it('末端的行变高（逐字输出）', async () => {
		const { getDistance, getRow, el } = await mountRows(50);
		// 打开后短时间内的重新贴底之外，仍然跟随
		await sleep(520);
		for (const size of [60, 80, 300]) {
			geometry.rows[49] = size;
			resize(getRow(49));
			await settle();
			expect(getDistance()).toBe(0);
			expect(el.scrollTop).toBe(49 * ROW_SIZE + size - CLIENT_SIZE);
		}
	});

	it('列表末尾的插槽变高、视口变矮', async () => {
		const { getDistance, list, el } = await mountRows(50);
		await sleep(520);
		geometry.footer = 30;
		resize(list.value.scroller.content);
		expect(getDistance()).toBe(0);

		geometry.client = 120;
		resize(el);
		expect(getDistance()).toBe(0);
	});

	it('行动画的位移临时撑大滚动高度：仍贴在真正的末端，收回后继续跟随', async () => {
		const { append, getDistance, el } = await mountRows(50);
		geometry.overflow = 30;
		await append();
		expect(el.scrollTop).toBe(51 * ROW_SIZE - CLIENT_SIZE);

		geometry.overflow = 0;
		el.dispatchEvent(new Event('scroll'));
		await append();
		expect(getDistance()).toBe(0);
	});

	it('本地数据为空时打开，之后才有数据', async () => {
		const { data, getDistance, el } = await mountRows(0);
		data.value = buildItems(50);
		await settle();
		expect(el.scrollTop).toBeGreaterThan(0);
		expect(getDistance()).toBe(0);
	});
});

describe('RecycleList inverted：离开末端后不跟随', () => {
	it('向上滚动一点就不再跟随', async () => {
		const { el, scroll, append, getRow } = await mountRows(50);
		const end = el.scrollTop;
		await scroll(end - 5);
		await append();
		expect(el.scrollTop).toBe(end - 5);

		geometry.rows[49] = 90;
		resize(getRow(49));
		await settle();
		expect(el.scrollTop).toBe(end - 5);
	});

	it('滚轮刚要离开、滚动还没开始时不写滚动位置；没有滚动起来则补上', async () => {
		const { el, append, getDistance } = await mountRows(50);
		const end = el.scrollTop;
		el.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
		await append();
		expect(el.scrollTop).toBe(end);

		await sleep(100);
		expect(getDistance()).toBe(0);

		// 向末端滚动的不受影响
		el.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
		await append();
		expect(getDistance()).toBe(0);
	});

	it('滚回末端附近时恢复', async () => {
		const { el, scroll, append, getDistance } = await mountRows(50);
		const end = el.scrollTop;
		await scroll(end - 400);
		await scroll(end - 30);
		// 只在有变化时贴住，不抢用户的滚动
		expect(el.scrollTop).toBe(end - 30);
		await append();
		expect(getDistance()).toBe(0);
	});

	it('scrollTo / scrollToIndex：离开末端不跟随，到了末端就跟随', async () => {
		const { el, list, append, getDistance } = await mountRows(50);
		list.value.scrollTo(400);
		await append();
		expect(el.scrollTop).toBe(400);

		list.value.scrollTo(el.scrollHeight);
		await append();
		expect(getDistance()).toBe(0);

		list.value.scrollToIndex(10);
		await append();
		expect(el.scrollTop).toBe(10 * ROW_SIZE);

		list.value.scrollToIndex(52);
		await append();
		expect(getDistance()).toBe(0);
	});

	it('正序列表停在末端时不跟随', async () => {
		const { el, append, scroll } = await mountRows(50, { inverted: false });
		await scroll(el.scrollHeight);
		const top = el.scrollTop;
		expect(top).toBe(50 * ROW_SIZE - CLIENT_SIZE);
		await append();
		expect(el.scrollTop).toBe(top);
	});
});
