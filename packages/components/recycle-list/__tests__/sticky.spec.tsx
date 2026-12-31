// @vitest-environment jsdom

import { MRecycleList } from '@deot/vc-components';
import { enableAutoUnmount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { buildItems, CLIENT_SIZE, mockGeometry, ROW_SIZE, settle, mountList } from './fixtures/geometry';

const { geometry, getDrawnRows } = mockGeometry();
enableAutoUnmount(afterEach);

// 每 10 行一段，段首是标题
const SECTION = 10;
const isTitle = ({ row }: any) => row.id % SECTION === 0;

const mountRows = async (props: any = {}, Component?: any) => {
	const render = vi.fn(({ row }: any) => <div class="row" data-id={row.id}>{ row.text ?? row.id }</div>);
	const base = await mountList({ data: buildItems(100), sticky: isTitle, estimateSize: ROW_SIZE, ...props }, { Component, render });
	const { wrapper, el, options } = base;
	return {
		...base,
		render,
		stage: () => wrapper.find('.vc-recycle-list__stage'),
		titles: () => wrapper.findAll('.vc-recycle-list__sticky'),
		/**
		 * 停在吸附线上的标题与它被顶出的位移；没有时为 null。
		 * jsdom 不做布局，按 CSS sticky 的规则换算：标题停在吸附线上，不超出所在的框
		 * @returns [标题, 位移]
		 */
		current: () => {
			const line = el.scrollTop - geometry.header + (parseFloat(options.stickyOffset) || 0);
			for (const section of wrapper.findAll('.vc-recycle-list__section').map(item => item.element as HTMLElement)) {
				const { top, height, visibility } = section.style;
				const end = parseFloat(top) + parseFloat(height);
				if (visibility === 'hidden' || line < parseFloat(top) || line >= end) continue;
				const title = section.firstElementChild as HTMLElement;
				return [title.textContent, Math.min(0, end - line - title.offsetHeight)];
			}
			return null;
		}
	};
};

describe('RecycleList：行内吸顶', () => {
	it('没有设置 sticky 时不渲染舞台', async () => {
		const { stage } = await mountRows({ sticky: undefined });
		expect(stage().exists()).toBe(false);
	});

	it('滚过标题后吸顶，下一个标题到来时顶出', async () => {
		const { scroll, current } = await mountRows();
		expect(current()).toEqual(['0', 0]);
		await scroll(5 * ROW_SIZE);
		expect(current()).toEqual(['0', 0]);
		await scroll(10 * ROW_SIZE - 15);
		expect(current()).toEqual(['0', -25]);
		await scroll(10 * ROW_SIZE);
		expect(current()).toEqual(['10', 0]);
	});

	it('标题只渲染一次，从原位到停在吸附线上是同一个元素；列里留等高的空位', async () => {
		geometry.rows[10] = 60;
		const { wrapper, scroll } = await mountRows();
		await scroll(8 * ROW_SIZE);
		const row = wrapper.findAll('[data-id="10"]');
		expect(row.length).toBe(1);
		const spaces = () => wrapper.findAll('.vc-recycle-list__column > div:not(.vc-recycle-list__item)');
		expect(spaces().map(item => (item.element as HTMLElement).style.height)).toEqual(['60px']);

		// 它的位置已经在可见范围之外
		await scroll(15 * ROW_SIZE);
		expect(spaces().length).toBe(0);
		expect(wrapper.find('[data-id="10"]').element).toBe(row[0].element);
	});

	it('标题之前的行没有标题；列表没有标题时不吸顶', async () => {
		const { options, scroll, current } = await mountRows({ sticky: ({ row }: any) => row.id === 20 });
		await scroll(5 * ROW_SIZE);
		expect(current()).toBe(null);
		await scroll(30 * ROW_SIZE);
		expect(current()).toEqual(['20', 0]);
		options.sticky = () => false;
		await settle();
		expect(current()).toBe(null);
	});

	it('sticky 返回 \'end\' 的行只顶出上一个标题，自己随内容滚动', async () => {
		const sticky = ({ row }: any) => row.id === 10 || (row.id === 20 && 'end');
		const { list, el, wrapper, scroll, current } = await mountRows({ sticky });
		await scroll(20 * ROW_SIZE - 10);
		expect(current()).toEqual(['10', 10 - ROW_SIZE]);
		expect(wrapper.find('[data-id="20"]').element.closest('.vc-recycle-list__column')).not.toBe(null);
		await scroll(25 * ROW_SIZE);
		expect(current()).toBe(null);

		// 没有标题盖着，定位时不必让出
		list.value.scrollToIndex(24);
		await settle();
		expect(el.scrollTop).toBe(24 * ROW_SIZE);
	});

	it('标题的位置没有渲染过：渲染出来后按实际高度校正', async () => {
		geometry.rows[50] = 60;
		const { list, el, scroll, current } = await mountRows();
		await scroll(59 * ROW_SIZE);
		expect(list.value.store.nodes.get(50).raw.size).toBe(60);
		// 正在看的行不动
		expect(el.scrollTop).toBe(59 * ROW_SIZE + 20);
		expect(current()).toEqual(['50', -20]);

		list.value.scrollToIndex(57);
		await settle();
		expect(el.scrollTop).toBe(57 * ROW_SIZE + 20 - 60);
	});

	it('行高带小数：标题的框与列里的行首尾相接', async () => {
		buildItems(100).forEach(({ id }) => (geometry.rows[id] = 40.4));
		const { wrapper, scroll } = await mountRows();
		await scroll(8 * 40.4);
		// 列里的行按实际高度依次排列，标题的框按记录的位置放置
		const spaces = getDrawnRows(wrapper).filter(({ id }) => id === undefined);
		expect(spaces.length).toBe(1);
		const section = wrapper.findAll('.vc-recycle-list__section').at(-1)!.element as HTMLElement;
		expect(section.textContent).toBe('10');
		expect(parseFloat(section.style.top)).toBeCloseTo(spaces[0].start, 2);
	});

	it('数据、sticky 变化后更新，行的内容变化随之更新', async () => {
		const { options, scroll, current } = await mountRows();
		await scroll(15 * ROW_SIZE);
		expect(current()?.[0]).toBe('10');

		options.data = options.data.map((item: any) => (item.id === 10 ? { ...item, text: '新标题' } : item));
		await settle();
		expect(current()?.[0]).toBe('新标题');

		options.sticky = ({ index }: any) => index === 3;
		await settle();
		expect(current()?.[0]).toBe('3');

		options.data = options.data.slice(5);
		await settle();
		expect(current()?.[0]).toBe('8');
	});

	it('可见范围不变时，滚动不重绘', async () => {
		const { el, render, current } = await mountRows({ overscan: 5000 });
		render.mockClear();
		el.scrollTop = 11 * ROW_SIZE;
		el.dispatchEvent(new Event('scroll'));
		await nextTick();
		expect(current()).toEqual(['10', 0]);
		expect(render).not.toHaveBeenCalled();
	});

	it('stickyOffset：吸附线下移，数字按平台换算', async () => {
		const { options, titles, scroll, current } = await mountRows({ stickyOffset: 30 });
		const topOf = (list: any) => (list[0].element as HTMLElement).style.top;
		expect(topOf(titles())).toBe('30px');
		await scroll(10 * ROW_SIZE - 40);
		expect(current()).toEqual(['0', -30]);
		await scroll(10 * ROW_SIZE - 30);
		expect(current()).toEqual(['10', 0]);
		options.stickyOffset = 'var(--offset)';
		await nextTick();
		expect(topOf(titles())).toBe('var(--offset)');

		const mobile = await mountRows({ stickyOffset: 30 }, MRecycleList);
		expect(topOf(mobile.titles())).toBe('calc(var(--vc-rem) * 30)');
	});

	it('scrollToIndex 让出吸顶的标题', async () => {
		const { list, el, options } = await mountRows();
		const scrollTo = async (...args: any[]) => {
			list.value.scrollToIndex(...args);
			await settle();
			return el.scrollTop;
		};
		expect(await scrollTo(25)).toBe(24 * ROW_SIZE);
		// 自己是标题：会顶出上一个，不必让出
		expect(await scrollTo(30)).toBe(30 * ROW_SIZE);
		// 被标题盖住的不算可见
		expect(await scrollTo(35)).toBe(34 * ROW_SIZE);
		expect(await scrollTo(35, { ifNeeded: true })).toBe(34 * ROW_SIZE);
		expect(await scrollTo(34, { align: 'nearest' })).toBe(33 * ROW_SIZE);
		expect(await scrollTo(60, { align: 'nearest' })).toBe(61 * ROW_SIZE - CLIENT_SIZE);
		// 在标题以下的范围内居中
		expect(await scrollTo(55, { align: 'center' })).toBe(55 * ROW_SIZE - ROW_SIZE - (CLIENT_SIZE - 2 * ROW_SIZE) / 2);

		options.stickyOffset = 20;
		await settle();
		expect(await scrollTo(25)).toBe(24 * ROW_SIZE - 20);
	});

	it('舞台的位置：内部滚动在内容最前面，外部滚动在列表的滚动容器之外、与内容对齐（不取整）', async () => {
		geometry.header = 24.4;
		const inner = await mountRows();
		expect(inner.stage().element).toBe(inner.wrapper.find('.vc-recycle-list__content').element.firstElementChild);
		expect((inner.stage().element as HTMLElement).style.top).toBe('0px');
		const external = await mountRows({ fill: false });
		expect(external.stage().element.closest('.vc-recycle-list__wrapper')).toBe(null);
		expect((external.stage().element as HTMLElement).style.top).toBe('24.4px');
	});

	it('inverted：看历史时吸顶', async () => {
		const { scroll, current } = await mountRows({ inverted: true });
		await scroll(25 * ROW_SIZE);
		expect(current()).toEqual(['20', 0]);
	});

	it('inverted 分批构建：所属的标题还没构建时也能吸顶', async () => {
		geometry.header = 30;
		geometry.rows[80] = 60;
		const sticky = ({ row }: any) => row.id === 80 || row.id === 94;
		// 挂载时构建两批：内容从第 84 行开始，第 94 行是下一个标题
		const { list, el, scroll, current } = await mountRows({ inverted: true, estimateSize: undefined, batchCount: 8, threshold: 0, sticky });
		expect(list.value.store.nodes.get(80)).toBe(undefined);
		// 直接跳到下一个标题顶出它的位置
		await scroll(30 + 10 * ROW_SIZE - 20);
		expect(current()).toEqual(['80', -40]);
		await scroll(30 + 5 * ROW_SIZE);
		expect(current()).toEqual(['80', 0]);
		// 还看得到内容之前的部分：不盖住第一行
		await scroll(30);
		expect(current()).toBe(null);
		await scroll(31);
		expect(current()).toEqual(['80', 0]);

		// 继续向上：构建出来后换成列表里的那一行
		await scroll(0);
		expect(list.value.store.nodes.get(80).raw.size).toBe(60);
		await scroll(el.scrollTop + 10);
		expect(current()).toEqual(['80', 0]);
	});
});
