// @vitest-environment jsdom

import { RecycleList } from '@deot/vc-components';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { nextTick, ref, shallowRef } from 'vue';
import { buildItems, ROW_SIZE, settle } from './fixtures/geometry';
import { createRequests, mockViewport } from './fixtures/load';

enableAutoUnmount(afterEach);

const HEIGHT = 200;
// mockViewport 给出的内容总高
const SCROLL_SIZE = 10000;
mockViewport(HEIGHT);

// 视口高 200 的倒序列表；data 从旧到新，最新的在底部
const mountList = async (initial: any[], props: any = {}) => {
	const data = shallowRef(initial);
	const list = ref<any>();
	const wrapper = mount(() => (
		<RecycleList ref={list} inverted primaryKey="id" overscan={0} data={data.value} {...props}>
			{ ({ row }: any) => <div class="row" data-id={row.id} /> }
		</RecycleList>
	), { attachTo: document.body });
	await settle();

	const el = wrapper.find('.vc-recycle-list__wrapper').element as HTMLElement;
	return {
		data,
		list,
		el,
		scroll: async (top: number) => {
			el.scrollTop = top;
			el.dispatchEvent(new Event('scroll'));
			await settle();
		},
		getBuilt: () => list.value.store.states.rebuildData.map((node: any) => node.raw.data.id),
		// 某一行相对视口顶部的位置
		getTop: (id: number) => {
			const node = list.value.store.states.rebuildData.find((item: any) => item.raw.data.id === id);
			return node.raw.position - el.scrollTop;
		}
	};
};

describe('RecycleList inverted：打开时停在底部', () => {
	it.each([
		['一批建完', 15, ({ index }: any) => (index % 2 ? ROW_SIZE : 0)],
		['分几批建完', 60, ({ index }: any) => (index % 2 ? ROW_SIZE : 0)],
		['有预估尺寸', 60, ROW_SIZE]
	])('本地数据：%s', async (_, count, estimateSize) => {
		const { el } = await mountList(buildItems(count), { disabled: true, estimateSize });
		// jsdom 不把滚动位置限制在边界内：分批构建时在底部的位置上继续叠加增量
		expect(el.scrollTop).toBeGreaterThanOrEqual(SCROLL_SIZE - HEIGHT);
	});

	it('只在打开时：之后换数据不再移动', async () => {
		const { data, el, scroll } = await mountList(buildItems(50), { disabled: true, estimateSize: ROW_SIZE });
		await scroll(1000);
		data.value = [...data.value, ...buildItems(1, 50)];
		await settle();
		expect(el.scrollTop).toBe(1000);
	});
});

describe('RecycleList 在隐藏的容器里打开', () => {
	it('显示后整体重测：打开时量到 0 的行也重新测量', async () => {
		// 隐藏时所有元素的尺寸都是 0，显示后每行高 40
		const origin = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
		let isShown = false;
		Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
			configurable: true,
			get(this: HTMLElement) {
				return isShown && this.matches('.vc-recycle-list__item, .vc-recycle-list__hidden') ? ROW_SIZE : 0;
			}
		});
		const { list } = await mountList(buildItems(15), { disabled: true });
		expect(list.value.store.states.contentMaxSize).toBe(0);

		isShown = true;
		await list.value.refreshLayout();
		expect(list.value.store.states.contentMaxSize).toBe(15 * ROW_SIZE);
		Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origin);
	});
});

describe('RecycleList 刚定位之后', () => {
	const rows = buildItems(300);
	// 定位之后短时间内，尺寸校正、预估值变化时会重新定位
	const mountPlain = () => {
		const estimateSize = shallowRef<any>(ROW_SIZE);
		const list = ref<any>();
		const wrapper = mount(() => (
			<RecycleList ref={list} data={rows} disabled overscan={0} estimateSize={estimateSize.value}>
				{ ({ row }: any) => <div class="row" data-id={row.id} /> }
			</RecycleList>
		), { attachTo: document.body });
		const el = wrapper.find('.vc-recycle-list__wrapper').element as HTMLElement;
		// 第一行变高 60
		const grow = async () => {
			estimateSize.value = ({ index }: any) => (index === 0 ? ROW_SIZE + 60 : ROW_SIZE);
			await settle();
		};
		return { list, el, grow };
	};

	it('没有滚动过：重新定位', async () => {
		const { list, el, grow } = mountPlain();
		await settle();
		list.value.scrollToIndex(100);
		await grow();
		expect(el.scrollTop).toBe(100 * ROW_SIZE + 60);
	});

	it('用户滚动了（不论用什么输入设备）：不再拉回去', async () => {
		const { list, el, grow } = mountPlain();
		await settle();
		list.value.scrollToIndex(100);
		el.scrollTop = 2000;
		el.dispatchEvent(new Event('scroll'));
		await grow();
		expect(el.scrollTop).toBe(2060);
	});

	it('随后调用 scrollTo：不再拉回去', async () => {
		const { list, el, grow } = mountPlain();
		await settle();
		list.value.scrollToIndex(100);
		list.value.scrollTo(8000);
		await grow();
		expect(el.scrollTop).toBe(8060);
	});
});

describe('RecycleList inverted：数据增加时画面不动', () => {
	it('尾部追加：最早的几行仍然是已构建的', async () => {
		const { data, scroll, getBuilt } = await mountList(buildItems(20), { disabled: true });
		// 离开顶部：停在顶部时会自动补建
		await scroll(600);

		data.value = [...data.value, ...buildItems(2, 20)];
		await settle();
		expect(getBuilt()).toEqual(buildItems(22).map(item => item.id));
	});

	it('头部插入：滚到那里再构建，并补偿滚动', async () => {
		const { data, el, scroll, getBuilt, getTop } = await mountList(buildItems(50, 100), { disabled: true, estimateSize: ROW_SIZE });
		await scroll(1000);
		expect(getTop(125)).toBe(0);

		data.value = [...buildItems(20, 80), ...data.value];
		await settle();
		expect(getTop(125)).toBe(0);

		await scroll(50);
		expect(getBuilt()[0]).toBe(80);
		expect(el.scrollTop).toBe(50 + 20 * ROW_SIZE);
	});

	it('两端同时增加、替换为另一批数据', async () => {
		const { data, scroll, getBuilt, getTop } = await mountList(buildItems(50, 100), { disabled: true, estimateSize: ROW_SIZE });
		await scroll(1000);
		data.value = [...buildItems(20, 80), ...data.value, ...buildItems(3, 150)];
		await settle();
		expect(getTop(125)).toBe(0);
		expect(getBuilt().at(-1)).toBe(152);

		data.value = buildItems(30, 1000);
		await settle();
		expect(getBuilt()).toEqual(buildItems(30, 1000).map(item => item.id));
	});

	it('反转数据：已构建的条数不减少', async () => {
		const { data, list } = await mountList(buildItems(50), { disabled: true, estimateSize: ROW_SIZE });
		data.value = [...data.value].reverse();
		await nextTick();
		expect(list.value.store.local.buildCount).toBe(50);
	});

	it('加载历史：离顶部还有一段距离时触发，加载后保留这段距离', async () => {
		const { pending, loadData } = createRequests();
		const { el, scroll } = await mountList([], { loadData, estimateSize: ROW_SIZE });
		pending[0].resolve(buildItems(20));
		await settle();

		await scroll(60);
		expect(loadData).toHaveBeenCalledTimes(2);
		pending[1].resolve(buildItems(20, 20));
		await settle();
		expect(el.scrollTop).toBe(60 + 20 * ROW_SIZE);
	});

	it('已有本地数据时加载第一页历史', async () => {
		const { pending, loadData } = createRequests();
		const { el, scroll } = await mountList(buildItems(20), { loadData, estimateSize: ROW_SIZE });
		await scroll(60);
		pending[0].resolve(buildItems(20, 20));
		await settle();
		expect(el.scrollTop).toBe(60 + 20 * ROW_SIZE);
	});

	it('加载历史时在 loadData 里更新 data', async () => {
		const { pending, loadData } = createRequests();
		const { data, el, scroll, getTop } = await mountList([], { loadData, estimateSize: ROW_SIZE });
		const resolveWith = async (index: number, items: any[]) => {
			data.value = [...items, ...data.value];
			pending[index].resolve({ data: [], finished: false });
			await settle();
		};
		await resolveWith(0, buildItems(20, 100));
		expect(el.scrollTop).toBe(SCROLL_SIZE - HEIGHT);

		await scroll(60);
		await resolveWith(1, buildItems(20, 80));
		expect(el.scrollTop).toBe(60 + 20 * ROW_SIZE);
		expect(getTop(100)).toBe(-60);
		expect(loadData).toHaveBeenCalledTimes(2);
	});
});
