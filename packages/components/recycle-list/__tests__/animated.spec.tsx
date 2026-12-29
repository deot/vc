// @vitest-environment jsdom

import { IndexBar, MCalendarPickerView, MRecycleList, RecycleList, VcInstance } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { Utils } from '@deot/dev-test';
import { mockListMotion } from '../../transition/__tests__/fixtures/motion';

const buildItems = (count: number) => Array.from({ length: count }, (_, i) => ({ id: i }));

describe('RecycleList primaryKey & animated', () => {
	let motion: ReturnType<typeof mockListMotion>;
	let wrapper: any;

	beforeEach(() => {
		motion = mockListMotion({ rows: '.vc-recycle-list__item' });
	});
	afterEach(() => {
		wrapper.unmount();
		motion.restore();
		VcInstance.configure({ RecycleList: {} });
	});

	const setup = async (props: Record<string, any> = {}, count = 10, Component: any = RecycleList) => {
		const data = ref<any[]>(buildItems(count));
		const listRef = ref<any>();
		wrapper = mount(() => (
			<Component ref={listRef} data={data.value} estimateSize={40} disabled {...props}>
				{{ default: ({ row }: any) => <div class="x">{row.id}</div> }}
			</Component>
		), { attachTo: document.body });
		await Utils.sleep(20);
		motion.calls.length = 0;
		return { data, list: listRef.value, states: listRef.value.store.states };
	};

	it('primaryKey, keeps nodes for refetched rows', async () => {
		const { data, states } = await setup({ primaryKey: 'id' }, 100);
		const ids = states.rebuildData.map((node: any) => node.id);
		// 视口之外的行：不会被渲染出来的实际尺寸校正
		states.rebuildData[80].raw.size = 55;

		data.value = data.value.filter(row => row.id !== 1).map(row => ({ ...row }));
		await Utils.sleep(0);
		expect(states.rebuildData.map((node: any) => node.id)).toEqual(ids.filter((_: any, i: number) => i !== 1));
		// 尺寸跟着数据走
		expect(states.rebuildData[79].raw.size).toBe(55);
		expect(states.rebuildData[79].raw.data).toEqual({ id: 80 });
	});

	it('primaryKey, only reads keys of the changed part', async () => {
		const primaryKey = vi.fn((row: any) => row.id);
		const { data, states } = await setup({ primaryKey }, 100);
		const ids = states.rebuildData.map((node: any) => node.id);
		primaryKey.mockClear();

		data.value = [...data.value.slice(0, 50), { id: 999 }, ...data.value.slice(51)];
		await Utils.sleep(0);
		expect(primaryKey.mock.calls.map(([row]) => row.id)).toEqual([50, 999]);
		// 其余的行认领原来的节点；不播放动画时换掉的位置也复用旧节点
		expect(states.rebuildData.map((node: any) => node.id)).toEqual(ids);
		expect(states.rebuildData.map((node: any) => node.raw.index)).toEqual(ids.map((_: any, i: number) => i));
	});

	it('primaryKey, function & nested field; falls back to the row itself', async () => {
		const { list } = await setup({ primaryKey: (row: any) => `k${row.id}` });
		expect(list.store.getKey({ id: 1 })).toBe('k1');
		list.store.props.primaryKey = 'a.b';
		expect(list.store.getKey({ a: { b: 2 } })).toBe(2);
		const row = { a: {} };
		expect(list.store.getKey(row)).toBe(row);
	});

	it.each([
		['RecycleList', undefined, undefined, false],
		['RecycleList', undefined, true, true],
		['RecycleList', false, true, false],
		['MRecycleList', undefined, undefined, false],
		['MRecycleList', undefined, true, true]
	])('%s, animated=%s, global=%s', async (name, animated, global, expected) => {
		VcInstance.configure({ RecycleList: { animated: global } });
		const { data } = await setup({ animated }, 10, name === 'MRecycleList' ? MRecycleList : RecycleList);
		data.value = data.value.toReversed();
		await Utils.sleep(0);
		expect(motion.calls.length > 0).toBe(expected);
	});

	it.each([
		['IndexBar', RecycleList, () => <IndexBar data={[{ value: 'A', label: 'A', children: buildItems(3) }]} height={300} />],
		['MCalendarPickerView', MRecycleList, () => <MCalendarPickerView />]
	])('the list inside %s ignores the global option', async (_, List, render) => {
		VcInstance.configure({ RecycleList: { animated: true } });
		wrapper = mount(render, { attachTo: document.body });
		await nextTick();
		expect(wrapper.findComponent(List as any).props('animated')).toBe(false);
	});

	it('animated, moves, fades in and out', async () => {
		const { data } = await setup({ animated: true });
		data.value = [data.value[1], { id: 99 }, ...data.value.slice(2)];
		await Utils.sleep(0);

		expect(motion.find('0')!.keyframes).toEqual([{}, { opacity: 0 }]);
		expect(motion.find('99')!.keyframes).toEqual([{ opacity: 0 }, {}]);
		expect(motion.find('1')!.keyframes[0].transform).toBe('translate(0px, 40px)');
		// 位置没变的不动
		expect(motion.find('2')).toBeUndefined();
	});

	it('animated, refetched rows need a primaryKey', async () => {
		const { data } = await setup({ animated: true });
		data.value = data.value.slice(1).map(row => ({ ...row }));
		await Utils.sleep(0);
		expect(motion.calls).toHaveLength(0);
	});

	it('animated, a row updated in place keeps its node without a primaryKey', async () => {
		const { data, states } = await setup({ animated: true });
		const ids = states.rebuildData.map((node: any) => node.id);
		data.value = [{ id: 0 }, ...data.value.slice(1, -1)];
		await Utils.sleep(0);
		expect(states.rebuildData.map((node: any) => node.id)).toEqual(ids.slice(0, -1));
		expect(motion.find('0')).toBeUndefined();

		// 位置相同，但原来的行还在数据里：不是原地更新
		data.value = [{ id: 99 }, ...data.value.slice(1), data.value[0]];
		await Utils.sleep(0);
		expect(states.rebuildData[0].id).not.toBe(ids[0]);
		expect(motion.find('99')!.keyframes[0]).toEqual({ opacity: 0 });
	});

	it('animated, a different row at the same place gets a new node with a primaryKey', async () => {
		const { data, states } = await setup({ animated: true, primaryKey: 'id' });
		const { id } = states.rebuildData[0];
		data.value = [{ id: 99 }, ...data.value.slice(1)];
		await Utils.sleep(0);
		expect(states.rebuildData[0].id).not.toBe(id);
		expect(motion.find('0')!.keyframes[1]).toEqual({ opacity: 0 });
		expect(motion.find('99')!.keyframes[0]).toEqual({ opacity: 0 });
	});

	it('animated, refetched rows with a primaryKey', async () => {
		const { data } = await setup({ animated: true, primaryKey: 'id' });
		data.value = data.value.slice(1).map(row => ({ ...row }));
		await Utils.sleep(0);
		expect(motion.find('1')!.keyframes[0].transform).toBe('translate(0px, 40px)');
		expect(motion.find('0')!.keyframes[1]).toEqual({ opacity: 0 });
	});

	it('animated, skips clearing, paging and loaded pages', async () => {
		let resolve: any;
		const loadData = vi.fn(() => new Promise(r => (resolve = r)));
		const { data, list } = await setup({ animated: true, primaryKey: 'id', loadData, disabled: false }, 3);
		expect(loadData).toHaveBeenCalledTimes(1);
		// 加载中由使用方追加（如 Table）
		data.value = [...data.value, { id: 3 }];
		await Utils.sleep(0);
		expect(motion.calls).toHaveLength(0);
		resolve([]);
		await Utils.sleep(20);
		expect(list.store.states.isEnd).toBe(true);

		// 自己追加的淡入
		data.value = [...data.value, { id: 4 }];
		await Utils.sleep(0);
		expect(motion.texts()).toEqual(['4']);
		motion.calls.length = 0;

		data.value = [{ id: 10 }, { id: 11 }];
		await Utils.sleep(0);
		expect(motion.calls).toHaveLength(0);

		data.value = [];
		await Utils.sleep(0);
		expect(motion.calls).toHaveLength(0);
	});
});
