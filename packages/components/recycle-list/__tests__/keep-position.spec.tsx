// @vitest-environment jsdom

import { RecycleListStore } from '@deot/vc-components';
import { enableAutoUnmount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { vi } from 'vitest';
import { buildItems, CLIENT_SIZE, mockGeometry, ROW_SIZE, settle, mountList } from './fixtures/geometry';
import { collectRejections, createRequests, sleep } from './fixtures/load';

const { geometry, resize, getDrawnRows } = mockGeometry();
collectRejections();
enableAutoUnmount(afterEach);

const mountRows = async (count: number, props: any = {}) => {
	const base = await mountList({ data: buildItems(count), estimateSize: ROW_SIZE, ...props });
	const { data, el, list, wrapper } = base;
	const { store } = list.value;
	const rowOf = (id: number) => wrapper.find(`.vc-recycle-list__column [data-id="${id}"]`);
	return {
		...base,
		rowOf,
		change: async (next: any[]) => {
			data.value = next;
			await settle();
		},
		// 某一行相对视口顶边的位置
		topOf: (id: number) => {
			const node = store.states.rebuildData.find((item: any) => item.raw.data.id === id);
			return geometry.header + node.raw.position - el.scrollTop;
		},
		// 某一行变高
		grow: async (id: number, size: number) => {
			geometry.rows[id] = size;
			resize(rowOf(id).element.parentElement!);
			await settle();
		}
	};
};

describe('RecycleList：增删行时画面不动', () => {
	it('在上方插入、删除行', async () => {
		const { data, scroll, change, topOf, rowOf } = await mountRows(100);
		await scroll(50 * ROW_SIZE + 10);
		const row = rowOf(51).element;

		await change([...buildItems(10, 1000), ...data.value]);
		expect(topOf(50)).toBe(-10);
		// 正在看的行不重新挂载
		expect(rowOf(51).element).toBe(row);

		await change(data.value.filter(item => item.id < 20 || item.id >= 40));
		expect(topOf(50)).toBe(-10);
	});

	it('在下方增删不影响', async () => {
		const { data, el, scroll, change } = await mountRows(100);
		await scroll(1000);
		await change([...data.value.slice(0, 60), ...buildItems(5, 1000), ...data.value.slice(70)]);
		expect(el.scrollTop).toBe(1000);
	});

	it('压在视口顶边的行之后插入（如展开这一行）：插入的行露出来', async () => {
		const { data, el, scroll, change, topOf } = await mountRows(100);
		await scroll(50 * ROW_SIZE + 10);
		await change([...data.value.slice(0, 51), ...buildItems(3, 1000), ...data.value.slice(51)]);
		expect(el.scrollTop).toBe(50 * ROW_SIZE + 10);
		expect(topOf(1000)).toBe(ROW_SIZE - 10);
	});

	it('压在视口顶边的行被删：以后面第一个还在的行为准', async () => {
		const { data, scroll, change, topOf } = await mountRows(100);
		await scroll(50 * ROW_SIZE + 10);
		await change(data.value.filter(item => item.id < 45 || item.id > 51));
		expect(topOf(52)).toBe(2 * ROW_SIZE - 10);
	});

	describe('正吸顶的标题所在的一组里删行（如点它收起），压在视口顶边的行也被删', () => {
		// 每 10 行一组，组首是标题
		const sticky = ({ row }: any) => row.id % 10 === 0;
		const mountGroups = async (offset: number, props: any = {}) => {
			const base = await mountRows(100, { sticky, ...props });
			await base.scroll(offset);
			// 删掉 [start, end]
			return { ...base, remove: (start: number, end: number) => base.change(base.data.value.filter(item => item.id < start || item.id > end)) };
		};

		it.each([
			['停在吸附线上', 25 * ROW_SIZE + 10, 0, 0],
			['离视口起点有距离', 25 * ROW_SIZE + 10, 24, 24],
			['被下一个标题顶出了一部分', 29 * ROW_SIZE + 10, 0, -10],
			['它自己的位置还露着一部分', 20 * ROW_SIZE + 10, 0, 0]
		])('整组都删了：标题留在原处，下一组紧跟其后（%s）', async (_, offset, stickyOffset, top) => {
			const { remove, topOf } = await mountGroups(offset, { stickyOffset });
			await remove(21, 29);
			expect(topOf(20)).toBe(top);
			expect(topOf(30)).toBe(top + ROW_SIZE);
		});

		it('最后一组都删了', async () => {
			// 列表末尾有别的内容，滚动位置不会被收回
			geometry.footer = 1000;
			const { remove, topOf } = await mountGroups(95 * ROW_SIZE + 10);
			await remove(91, 99);
			expect(topOf(90)).toBe(0);
		});

		it('只删了一部分：标题不离开吸附线', async () => {
			const { remove, topOf } = await mountGroups(25 * ROW_SIZE + 10);
			await remove(24, 29);
			expect(topOf(20)).toBe(0);
			expect(topOf(30)).toBe(4 * ROW_SIZE);
		});

		it('只删了一部分、下一组还没露出来：标题不被它顶出', async () => {
			const { remove, topOf } = await mountGroups(24 * ROW_SIZE);
			await remove(24, 29);
			// 下一组的开头在标题之后，标题停在吸附线上
			expect(topOf(30)).toBe(ROW_SIZE);
		});

		it('剩下的行足够多：以后面第一个还在的行为准', async () => {
			const { remove, topOf } = await mountGroups(25 * ROW_SIZE + 10);
			await remove(22, 26);
			// 标题自己的位置露出了一部分，也不再挪动
			expect(topOf(27)).toBe(2 * ROW_SIZE - 10);
		});

		it('标题也一起删了：以后面第一个还在的行为准', async () => {
			const { remove, topOf } = await mountGroups(25 * ROW_SIZE + 10);
			await remove(20, 29);
			expect(topOf(30)).toBe(5 * ROW_SIZE - 10);
		});

		it('inverted：看得见的行都删了，标题留在原处', async () => {
			const { remove, topOf } = await mountGroups(22 * ROW_SIZE + 10, { inverted: true });
			await remove(21, 29);
			expect(topOf(20)).toBe(0);
		});
	});

	it('在压着视口顶边的行之前插入新的标题：这一行不动，换成新的标题吸顶', async () => {
		const { data, scroll, change, topOf } = await mountRows(100, { sticky: ({ row }: any) => row.id % 10 === 0 });
		await scroll(25 * ROW_SIZE + 10);
		await change([...data.value.slice(0, 23), { id: 1000 }, ...data.value.slice(23)]);
		expect(topOf(25)).toBe(-10);
	});

	it('靠近末端时删除上方的行：滚动位置被浏览器收回后仍补到位', async () => {
		const { data, el, scroll, change, topOf } = await mountRows(100);
		await scroll(94 * ROW_SIZE);
		await change(data.value.slice(30));
		expect(el.scrollTop).toBe(64 * ROW_SIZE);
		expect(topOf(94)).toBe(0);
	});

	it('行高不等、插入的行还没有尺寸', async () => {
		buildItems(100).forEach(({ id }) => (geometry.rows[id] = 30 + (id % 3) * 10));
		const { data, scroll, change, topOf } = await mountRows(100, { estimateSize: undefined });
		await scroll(1500);
		const id = data.value.find(item => topOf(item.id) >= 0).id;
		const top = topOf(id);
		await change([...buildItems(10, 1000), ...data.value]);
		expect(topOf(id)).toBe(top);
	});

	it('行高不足 1px（如视口极小，rem 随之缩小）：完整可见的行仍是锚点', async () => {
		buildItems(2000).forEach(({ id }) => (geometry.rows[id] = 0.5));
		const { scroll, grow, topOf } = await mountRows(2000, { estimateSize: 0.5 });
		await scroll(100);
		expect(topOf(200)).toBe(0);
		await grow(200, 40);
		expect(topOf(200)).toBe(0);
	});

	it('多列：逐项实测的插入项测完后仍补到位', async () => {
		const { data, scroll, change, topOf } = await mountRows(100, { estimateSize: undefined, columns: 2, batchCount: 100 });
		await scroll(1000);
		await change([...buildItems(10, 1000), ...data.value]);
		expect(topOf(50)).toBe(0);
	});

	it('inverted：看历史时在上方删除、插入行', async () => {
		const { data, scroll, change, topOf } = await mountRows(100, { inverted: true });
		await scroll(50 * ROW_SIZE);
		await change(data.value.filter(item => item.id < 20 || item.id >= 30));
		expect(topOf(50)).toBe(0);

		const measured = await mountRows(100, { inverted: true, estimateSize: undefined, batchCount: 100 });
		await measured.scroll(50 * ROW_SIZE);
		await measured.change([measured.data.value[0], ...buildItems(10, 1000), ...measured.data.value.slice(1)]);
		expect(measured.topOf(50)).toBe(0);
	});

	it('inverted：插入的行还在隐藏池里时往上滚，原有的行照常渲染', async () => {
		const { data, el, list, scroll, rowOf } = await mountRows(20, { inverted: true, estimateSize: undefined, batchCount: 100, overscan: 0 });
		await scroll(100);
		data.value = [data.value[0], ...buildItems(25, 1000), ...data.value.slice(1)];
		await nextTick();
		el.scrollTop = 0;
		el.dispatchEvent(new Event('scroll'));
		await nextTick();
		expect(list.value.store.nodes.pending.size).toBeGreaterThan(0);
		expect(rowOf(0).exists()).toBe(true);
	});

	it('inverted：看得见的行都被删掉，以前面最近的一行为准', async () => {
		const { data, scroll, change, topOf } = await mountRows(100, { inverted: true });
		await scroll(50 * ROW_SIZE);
		await change(data.value.filter(item => item.id < 45 || item.id > 60));
		expect(topOf(44)).toBe(CLIENT_SIZE - ROW_SIZE);
	});

	it('inverted：看得见的行变高时往起点一侧撑开，压在末端的行往末端一侧', async () => {
		const { scroll, topOf, grow } = await mountRows(100, { inverted: true });
		await scroll(50 * ROW_SIZE + 10);
		// 完整可见
		await grow(52, 100);
		expect(topOf(53)).toBe(3 * ROW_SIZE - 10);
		// 压在末端
		await grow(55, 100);
		expect(topOf(55)).toBe(5 * ROW_SIZE - 10);
		expect(topOf(53)).toBe(3 * ROW_SIZE - 10);
	});

	it('滚动位置取整后与行差不到 1px：只露出一线的行不作锚点，只被裁掉一线的行算完整可见', async () => {
		const mountAt = async (offset: number, inverted = false) => {
			geometry.rows = {};
			const base = await mountRows(100, { inverted });
			await base.scroll(50 * ROW_SIZE + offset);
			const insertAt = (index: number) => base.change([
				...base.data.value.slice(0, index),
				...buildItems(3, 1000),
				...base.data.value.slice(index)
			]);
			return { ...base, insertAt };
		};
		// 第 49 行只露出 0.4px：插在它后面，正在看的第 50 行不动
		const peeking = await mountAt(-0.4);
		await peeking.insertAt(50);
		expect(peeking.topOf(50)).toBeCloseTo(0.4);
		// 第 50 行只被裁掉 0.4px：它变高时往下撑开
		const cut = await mountAt(0.4);
		await cut.grow(50, 100);
		expect(cut.topOf(50)).toBeCloseTo(-0.4);

		// inverted 以末端为准：第 55 行只露出 0.4px，插在它前面
		const invertedPeeking = await mountAt(0.4, true);
		await invertedPeeking.insertAt(55);
		expect(invertedPeeking.topOf(54)).toBeCloseTo(4 * ROW_SIZE - 0.4);
		// 第 54 行只被裁掉 0.4px：它变高时往上撑开
		const invertedCut = await mountAt(-0.4, true);
		await invertedCut.grow(54, 100);
		expect(invertedCut.topOf(55)).toBeCloseTo(5 * ROW_SIZE + 0.4);
	});

	it('停在顶部、排序、整批换掉时不补偿', async () => {
		const top = await mountRows(100);
		await top.change([...buildItems(10, 1000), ...top.data.value]);
		expect(top.el.scrollTop).toBe(0);

		const sorted = await mountRows(100);
		await sorted.scroll(1000);
		await sorted.change([...sorted.data.value].reverse());
		expect(sorted.el.scrollTop).toBe(1000);

		const replaced = await mountRows(100);
		await replaced.scroll(1000);
		await replaced.change(buildItems(100, 1000));
		expect(replaced.el.scrollTop).toBe(1000);
	});

	it('同时滚动到别处时以它为准', async () => {
		const { data, list, el, scroll } = await mountRows(100);
		// 数据还没进入列表就回到顶部（如搜索后）
		await scroll(1000);
		data.value = [...buildItems(10, 1000), ...data.value];
		list.value.scrollTo(0);
		await settle();
		expect(el.scrollTop).toBe(0);

		// 数据进入之后、补偿之前滚动
		await scroll(1000);
		data.value = [...buildItems(10, 3000), ...data.value];
		await Promise.resolve();
		list.value.scrollTo(200);
		await settle();
		expect(el.scrollTop).toBe(200);

		await scroll(1000);
		data.value = [...buildItems(10, 2000), ...data.value];
		await Promise.resolve();
		list.value.scrollToIndex(30);
		await settle();
		expect(el.scrollTop).toBe(30 * ROW_SIZE);
	});

	it('列间距变化后重新测量的期间又插入行', async () => {
		const { options, data, scroll, topOf } = await mountRows(300, { columns: 2, gap: 0, batchCount: 300, estimateSize: undefined });
		await scroll(60 * ROW_SIZE);
		expect(topOf(120)).toBe(0);
		options.gap = 20;
		await nextTick();
		data.value = [...buildItems(6, 1000), ...data.value];
		await settle();
		expect(topOf(120)).toBe(0);
	});

	it('共用 store 的各个列表都保持不动', async () => {
		const store = new RecycleListStore({ primaryKey: 'id', estimateSize: ROW_SIZE });
		const data = buildItems(200);
		const first = await mountList({ store, data });
		const second = await mountList({ store, data });
		await second.scroll(100 * ROW_SIZE);
		expect(first.el.scrollTop).toBe(100 * ROW_SIZE);

		first.data.value = [...buildItems(10, 1000), ...data];
		await settle();
		expect([first.el.scrollTop, second.el.scrollTop]).toEqual([110 * ROW_SIZE, 110 * ROW_SIZE]);
	});

	it('refreshLayout：行高变了，重新测量后仍停在原来的行', async () => {
		const { list, scroll, topOf } = await mountRows(200, { estimateSize: undefined });
		await scroll(75 * ROW_SIZE);
		buildItems(200).forEach(({ id }) => (geometry.rows[id] = 50));
		await list.value.refreshLayout();
		await settle();
		expect(topOf(75)).toBe(0);
	});

	it('一行比视口还高时，上方的行变高', async () => {
		geometry.rows[60] = 1000;
		const estimateSize = ({ row }: any) => geometry.rows[row.id] ?? ROW_SIZE;
		const { scroll, topOf, grow } = await mountRows(100, { overscan: 500, estimateSize });
		await scroll(60 * ROW_SIZE + 300);
		expect(topOf(60)).toBe(-300);
		await grow(59, 90);
		expect(topOf(60)).toBe(-300);
	});
});

// data 从旧到新；加载更早的一页时由 loadData 直接插到 data 的头部
describe('RecycleList inverted：加载更早的行时画面不动', () => {
	const TITLE = { id: 9999 };

	// 隐藏池分片渲染，片与片之间让出主线程：放慢一些，绘制可能落在其间
	beforeEach(() => {
		const port = Object.getPrototypeOf(new MessageChannel().port2);
		const { postMessage } = port;
		vi.spyOn(port, 'postMessage').mockImplementation(function (this: MessagePort, ...args: any[]) {
			setTimeout(() => postMessage.apply(this, args), 5);
		});
	});
	afterEach(() => vi.restoreAllMocks());

	/**
	 * @param earlier 更早的行
	 * @param props 列表的属性
	 * @returns 停在顶部、正在请求的列表
	 */
	const mountLoading = async (earlier: any[], props: any = {}) => {
		const { pending, loadData } = createRequests();
		const base = await mountRows(0, {
			data: [TITLE, ...buildItems(20, 100)],
			estimateSize: undefined,
			inverted: true,
			disabled: false,
			loadData,
			...props
		});
		const { data, scroll } = base;
		await scroll(0);
		expect(loadData).toHaveBeenCalledTimes(1);

		// 某一行画出来的位置：行在列里依次排列，前面的行的记录与实际尺寸不一致时，它就会偏离记录的位置
		const drawnTopOf = (id: number) => {
			return geometry.header + getDrawnRows(base.wrapper).find(row => row.id === id)!.start - base.el.scrollTop;
		};
		// 每个任务结束时某一行的位置：浏览器可能在其中任何一个之后绘制
		const trace = async (id: number, onTick?: (tick: number) => void) => {
			const tops = new Set<number>();
			for (let i = 0; i < 40; i++) {
				await sleep();
				tops.add(drawnTopOf(id));
				onTick?.(i);
			}
			await settle();
			tops.add(drawnTopOf(id));
			return [...tops];
		};
		return {
			...base,
			pending,
			trace,
			// 请求返回更早的行
			load: (id: number, onTick?: (tick: number) => void, response: any = { data: [] }) => {
				const index = data.value[0] === TITLE ? 1 : 0;
				data.value = [...data.value.slice(0, index), ...earlier, ...data.value.slice(index)];
				pending[pending.length - 1].resolve(response);
				return trace(id, onTick);
			}
		};
	};

	it('插在分组标题与原来的第一行之间', async () => {
		const { load, topOf } = await mountLoading(buildItems(6));
		const top = topOf(102);
		expect(await load(102)).toEqual([top]);
	});

	it('一次插入多批、行高不等', async () => {
		buildItems(60).forEach(({ id }) => (geometry.rows[id] = 30 + (id % 4) * 15));
		const { load, topOf } = await mountLoading(buildItems(60));
		const top = topOf(102);
		expect(await load(102)).toEqual([top]);
	});

	it('插入的行都量完后一起出现，不会先出现一部分', async () => {
		buildItems(10).forEach(({ id }) => (geometry.rows[id] = 30 + (id % 4) * 15));
		const { load, topOf, rowOf } = await mountLoading(buildItems(10), { data: [TITLE, ...buildItems(8, 100)], overscan: 1000 });
		const top = topOf(102);
		const counts = new Set<number>();
		expect(await load(102, () => counts.add(buildItems(10).filter(({ id }) => rowOf(id).exists()).length))).toEqual([top]);
		expect([...counts]).toEqual([0, 10]);
	});

	it('量的期间已渲染的行变高：立即校正，不等隐藏池', async () => {
		const { load, topOf, rowOf, list } = await mountLoading(buildItems(10), { overscan: 1000 });
		const top = topOf(102);
		let isPending = false;
		expect(await load(102, (tick) => {
			if (tick !== 0) return;
			isPending = list.value.store.nodes.pending.size > 0;
			geometry.rows[101] = 90;
			resize(rowOf(101).element.parentElement!);
		})).toEqual([top]);
		expect(isPending).toBe(true);
	});

	it('构建期间末尾来了新的行', async () => {
		const { data, load, topOf } = await mountLoading(buildItems(60), { data: buildItems(20, 100) });
		const top = topOf(102);
		// 每隔一个任务追加一行，总有几行落在更早的行还在构建的时候
		const tops = await load(102, tick => tick < 10 && (data.value = [...data.value, { id: 500 + tick }]));
		expect(tops).toEqual([top]);
	});

	it('加载完成，首部的加载状态变高', async () => {
		geometry.header = 40;
		const { el, load, topOf } = await mountLoading(buildItems(6));
		const top = topOf(102);
		const content = el.querySelector('.vc-scroller__content')!;
		await load(102, (tick) => {
			if (tick !== 20) return;
			geometry.header = 64;
			resize(content);
		}, { data: [], finished: true });
		expect(topOf(102)).toBe(top);
	});

	it('排序之后再加载', async () => {
		const { data, load, scroll, topOf } = await mountLoading(buildItems(60));
		data.value = [TITLE, ...data.value.slice(1).reverse()];
		await settle();
		await scroll(0);
		const top = topOf(117);
		expect(await load(117)).toEqual([top]);
	});

	it('请求失败后重试：骨架插入、收回', async () => {
		const { list, wrapper, pending, load, trace, topOf } = await mountLoading(buildItems(6), {
			batchCount: 10,
			renderPlaceholder: () => h('div', { class: 'row' })
		});
		pending[0].reject(new Error('offline'));
		await settle();
		const top = topOf(102);

		wrapper.find('.vc-recycle-list__retry').trigger('click');
		expect(await trace(102)).toEqual([top]);
		expect(list.value.store.states.rebuildData.length).toBe(31);
		expect(await load(102)).toEqual([top]);
	});
});
