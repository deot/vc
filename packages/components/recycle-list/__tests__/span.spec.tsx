// @vitest-environment jsdom

import { MRecycleList, RecycleList } from '@deot/vc-components';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { mockGeometry, settle, mountList } from './fixtures/geometry';

const { geometry } = mockGeometry();
enableAutoUnmount(afterEach);

// 每项为 [高, 跨几列]
const buildSpans = (list: [number, number?][]) => list.map(([size, colspan = 1], id) => ({ id, size, colspan }));

const mountRows = async (props: any = {}, Component?: any) => {
	props.data.forEach(({ id, size }: any) => (geometry.rows[id] = size));
	const base = await mountList({
		columns: 3,
		gap: 12,
		overscan: 5000,
		getSpan: ({ row }: any) => [1, row.colspan],
		estimateSize: ({ row }: any) => row.size,
		...props
	}, { Component });
	const { options, list, wrapper } = base;
	const { store } = list.value;
	const itemOf = (id: number) => wrapper.find(`.vc-recycle-list__column [data-id="${id}"]`).element.parentElement!;
	return {
		...base,
		store,
		itemOf,
		// 各项 [起始列, 位置]
		layout: () => store.states.rebuildData.map(({ raw }: any) => [raw.column, raw.position]),
		// 按 DOM 的排布（列的位移 + 前面各项的高度与间距）算出的位置，应与排版一致
		rendered: () => {
			const result: [number, number, number][] = [];
			wrapper.findAll('.vc-recycle-list__column').forEach((column, index) => {
				let position = parseFloat(column.attributes('style')!.match(/translate[XY]\((-?[\d.]+)px/)![1]);
				column.findAll('.vc-recycle-list__item').forEach((item) => {
					const el = item.element as HTMLElement;
					position += parseFloat(el.style.marginTop || el.style.marginLeft) || 0;
					const id = Number(item.find('.row').attributes('data-id'));
					result.push([id, index, position]);
					position += geometry.rows[id];
				});
			});
			// 按数据的顺序，与 layout 对应
			const order = options.data.map(({ id }: any) => id);
			return result.sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([, column, position]) => [column, position]);
		}
	};
};

describe('RecycleList：跨列项', () => {
	it('整行：从最高的列之下放下，之后的项接在它下面', async () => {
		const { layout, rendered, store } = await mountRows({
			data: buildSpans([[40, Infinity], [100], [60], [80], [50], [40, 3], [70], [30]])
		});
		expect(layout()).toEqual([[0, 0], [0, 40], [1, 40], [2, 40], [1, 100], [0, 150], [0, 190], [1, 190]]);
		expect(rendered()).toEqual(layout());
		expect(store.states.contentMaxSize).toBe(260);
	});

	it('跨部分列：放在最高处最矮的相邻几列', async () => {
		const { layout, rendered } = await mountRows({
			data: buildSpans([[100], [60], [80], [50, 2], [20], [30, 2]])
		});
		// 0-1 列最高 100，1-2 列最高 80：放在 1-2 列；随后第 0 列最矮
		expect(layout()).toEqual([[0, 0], [1, 0], [2, 0], [1, 80], [0, 100], [0, 130]]);
		expect(rendered()).toEqual(layout());
	});

	it('返回对象、未返回、小于 1、超过列数', async () => {
		const spans = [{ colspan: 2 }, undefined, [1, 0], { colspan: 9 }, [2]];
		const { layout, options } = await mountRows({
			data: buildSpans([[10], [20], [30], [40], [50]]),
			getSpan: ({ index }: any) => spans[index]
		});
		expect(layout()).toEqual([[0, 0], [2, 0], [0, 10], [0, 40], [0, 80]]);
		// 列数变化后按新的列数取
		options.columns = 2;
		await settle();
		expect(layout()).toEqual([[0, 0], [0, 10], [1, 10], [0, 40], [0, 80]]);
	});

	it('宽度含跨过的列间距，隐藏池按同样的宽度测量', async () => {
		const pooled: string[] = [];
		const list = ref<any>();
		const wrapper = mount(() => (
			<RecycleList
				ref={list}
				data={buildSpans([[40, 2], [30], [20, 3]])}
				columns={3}
				gap={12}
				getSpan={({ row }: any) => [1, row.colspan]}
				disabled
			>
				{{
					default: ({ row }: any) => (
						<div
							class="row"
							data-id={row.id}
							{...{ onVnodeMounted: ({ el }: any) => {
								const hidden = el.closest('.vc-recycle-list__hidden');
								hidden && pooled.push(hidden.style.width);
							} }}
						/>
					)
				}}
			</RecycleList>
		), { attachTo: document.body });
		await settle();
		expect(pooled).toEqual(['calc(200% + 12px)', '', 'calc(300% + 24px)']);
		const widths = wrapper.findAll('.vc-recycle-list__column .vc-recycle-list__item').map(item => (item.element as HTMLElement).style.width);
		expect(widths.sort()).toEqual(['', 'calc(200% + 12px)', 'calc(300% + 24px)']);
	});

	it('没有设置 getSpan、只有一列时不加任何样式', async () => {
		const data = buildSpans([[40, 3], [30], [20]]);
		const plain = await mountRows({ data, getSpan: undefined });
		expect(plain.itemOf(0).getAttribute('style')).toBe(null);
		expect(plain.wrapper.classes()).not.toContain('is-span');
		const single = await mountRows({ data, columns: 1 });
		expect(single.itemOf(0).getAttribute('style')).toBe(null);
		expect(single.wrapper.classes()).not.toContain('is-span');
		expect(single.layout()).toEqual([[0, 0], [0, 40], [0, 70]]);
	});

	it('横向：跨行的项沿交叉轴展开', async () => {
		const { rendered, layout, itemOf } = await mountRows({ data: buildSpans([[40], [30], [50], [60, 3], [20]]), vertical: false });
		expect(itemOf(3).style.height).toBe('calc(300% + 24px)');
		expect(itemOf(4).style.marginLeft).toBe('');
		expect(layout()).toEqual([[0, 0], [1, 0], [2, 0], [0, 50], [0, 110]]);
		expect(rendered()).toEqual(layout());
	});

	it('inverted：从末端排起，位置都是内容里的实际位置', async () => {
		const { layout, rendered, store } = await mountRows({
			data: buildSpans([[30], [70], [40, 3], [80], [60], [100]]),
			inverted: true
		});
		// 末端三项分在三列，底边对齐；整行接在最高的一列之上
		expect(store.states.contentMaxSize).toBe(210);
		const bottoms = store.states.rebuildData.map(({ raw }: any) => raw.position + raw.size);
		expect(bottoms.slice(3)).toEqual([210, 210, 210]);
		expect(bottoms.slice(0, 3)).toEqual([70, 70, 110]);
		expect(rendered()).toEqual(layout());
	});

	it('getSpan、数据变化后重排；取值没变时不重排', async () => {
		const { options, layout, rendered, store } = await mountRows({ data: buildSpans([[40], [30], [50], [60]]) });
		expect(layout()).toEqual([[0, 0], [1, 0], [2, 0], [1, 30]]);

		const refresh = vi.spyOn(store.layout, 'refresh');
		options.getSpan = ({ row }: any) => [1, row.colspan];
		await settle();
		expect(refresh).not.toHaveBeenCalled();

		options.getSpan = ({ row }: any) => (row.id === 0 ? [1, 3] : undefined);
		await settle();
		expect(layout()).toEqual([[0, 0], [0, 40], [1, 40], [2, 40]]);
		expect(rendered()).toEqual(layout());

		geometry.rows[9] = 20;
		options.data = [{ id: 9, size: 20, colspan: 1 }, ...options.data];
		await nextTick();
		await settle();
		expect(layout()).toEqual([[0, 0], [0, 20], [0, 60], [1, 60], [2, 60]]);
		expect(rendered()).toEqual(layout());
	});

	it('吸顶：多列时只有占满整行的行才算', async () => {
		const cards = Array.from({ length: 30 }, (): [number] => [90]);
		const data = buildSpans([[40, 3], ...cards, [40, 2], ...cards]);
		const { wrapper } = await mountRows({ data, sticky: ({ row }: any) => row.size === 40 });
		const el = wrapper.find('.vc-recycle-list__wrapper').element as HTMLElement;
		el.scrollTop = 1500;
		el.dispatchEvent(new Event('scroll'));
		await settle();
		expect(wrapper.find('.vc-recycle-list__sticky .row').attributes('data-id')).toBe('0');
	});

	it('MRecycleList：列间距按 750 稿换算', async () => {
		const { itemOf, store } = await mountRows({ data: buildSpans([[40, 2]]) }, MRecycleList);
		expect(itemOf(0).style.width).toBe(`calc(200% + ${12 * store.states.unit}px)`);
	});
});
