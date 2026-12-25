// @vitest-environment jsdom

import { MRecycleList, RecycleList, RecycleListStore } from '@deot/vc-components';
import { mount, enableAutoUnmount } from '@vue/test-utils';
import { nextTick, ref, shallowRef } from 'vue';
import { vi } from 'vitest';
import { VcInstance } from '../../vc';
import { collectRejections, createRequests, mockViewport } from './fixtures/load';

enableAutoUnmount(afterEach);

const sleep = (time = 0) => new Promise(resolve => setTimeout(resolve, time));
const settle = async (rounds = 12) => {
	for (let i = 0; i < rounds; i++) {
		await nextTick();
		await sleep(0);
	}
};
const buildItems = (count: number, start = 0) => Array.from({ length: count }, (_, i) => ({ id: start + i }));

const rejections = collectRejections();
mockViewport(500);
const estimateSize = () => 10;

describe('RecycleList load error', () => {
	const setup = async (props: any = {}, slots: any = {}, Component: any = RecycleList) => {
		const requests = createRequests();
		const list = ref<any>();
		const states: any[] = [];
		const wrapper = mount(() => (
			<Component ref={list} estimateSize={estimateSize} loadData={requests.loadData} onLoadChange={(v: any) => states.push(v)} {...props}>
				{{ default: ({ row }: any) => <div class="row">{row.id}</div>, ...slots }}
			</Component>
		), { attachTo: document.body });
		await settle(3);
		const last = () => states[states.length - 1];
		return { ...requests, list, states, last, wrapper };
	};

	it('stops loading, reports isError and does not request again by itself', async () => {
		const { pending, loadData, list, last, wrapper } = await setup();
		pending[0].reject(new Error('offline'));
		await settle();

		expect(last()).toMatchObject({ isLoading: false, isError: true, isEnd: false, loaded: 0 });
		expect(wrapper.find('.vc-recycle-list__loading').exists()).toBe(false);
		expect(wrapper.find('.vc-recycle-list__retry').text()).toBe('加载失败，点击重试');
		expect(rejections.map(e => e.message)).toEqual(['offline']);

		wrapper.find('.vc-recycle-list__wrapper').trigger('scroll');
		await settle();
		expect(loadData).toHaveBeenCalledTimes(1);
		expect(list.value.store.states.isLoading).toBe(false);
	});

	it('retries the same page and continues after success', async () => {
		const { pending, loadData, list, last, wrapper } = await setup();
		pending[0].resolve(buildItems(2));
		await settle();
		// 2 行不足一屏，自动请求第 2 页
		expect(loadData).toHaveBeenLastCalledWith({ page: 2, loaded: 2 });
		pending[1].reject(new Error('offline'));
		await settle();
		expect(last().isError).toBe(true);

		await wrapper.find('.vc-recycle-list__retry').trigger('click');
		await settle(3);
		expect(last()).toMatchObject({ isError: false, isLoading: true });
		expect(loadData).toHaveBeenLastCalledWith({ page: 2, loaded: 2 });

		pending[2].resolve({ data: buildItems(2, 2), finished: true });
		await settle();
		expect(last()).toMatchObject({ isError: false, isEnd: true, loaded: 4 });
		expect(list.value.store.local.originalData.map((i: any) => i.id)).toEqual([0, 1, 2, 3]);
		expect(rejections).toHaveLength(1);
	});

	it('treats a synchronous throw as a failure', async () => {
		const list = ref<any>();
		let isBroken = true;
		const loadData = () => {
			if (isBroken) throw new Error('sync');
			return { data: buildItems(1), finished: true };
		};
		const wrapper = mount(() => <RecycleList ref={list} loadData={loadData} />, { attachTo: document.body });
		await settle();
		expect(list.value.store.states).toMatchObject({ isError: true, isLoading: false });

		isBroken = false;
		await wrapper.find('.vc-recycle-list__retry').trigger('click');
		await settle();
		expect(list.value.store.states).toMatchObject({ isError: false, isEnd: true, loaded: 1 });
		expect(rejections.map(e => e.message)).toEqual(['sync']);
	});

	it('renders the error slot, then renderError, then the global config, with retry and mobile', async () => {
		const contents = [
			[{}, { error: ({ retry, mobile }: any) => <b class="custom" onClick={retry}>{`slot ${mobile}`}</b> }, 'slot false'],
			[{ renderError: ({ retry, mobile }: any) => <b class="custom" onClick={retry}>{`prop ${mobile}`}</b> }, {}, 'prop false']
		] as const;
		for (const [props, slots, text] of contents) {
			const { pending, loadData, wrapper } = await setup(props, slots);
			pending[0].reject(new Error('offline'));
			await settle();
			expect(wrapper.find('.custom').text()).toBe(text);
			await wrapper.find('.custom').trigger('click');
			await settle(3);
			expect(loadData).toHaveBeenCalledTimes(2);
		}

		VcInstance.configure({ RecycleList: { renderError: ({ mobile }: any) => <b class="custom">{`global ${mobile}`}</b> } });
		const { pending, wrapper } = await setup({}, {}, MRecycleList);
		pending[0].reject(new Error('offline'));
		await settle();
		expect(wrapper.find('.custom').text()).toBe('global true');
		VcInstance.configure({ RecycleList: { renderError: undefined } });
	});

	it.each([false, true])('removes the placeholders of the failed page (inverted=%s)', async (inverted) => {
		const { pending, list, wrapper } = await setup({ inverted, batchCount: 3, renderPlaceholder: () => <i class="skeleton" /> });
		pending[0].resolve(buildItems(2));
		await settle();
		expect(list.value.store.states.rebuildData.length).toBe(5);

		pending[1].reject(new Error('offline'));
		await settle();
		expect(list.value.store.states.rebuildData.length).toBe(2);
		expect(wrapper.find('.vc-recycle-list__retry').exists()).toBe(true);
	});

	it('keeps the old rows when a silent refresh fails, and retries it as a refresh', async () => {
		const { pending, loadData, list, last } = await setup();
		pending[0].resolve({ data: buildItems(3), finished: true });
		await settle();

		const failed = list.value.reset(true);
		await settle(3);
		pending[1].reject(new Error('offline'));
		await expect(failed).rejects.toThrow('offline');
		await settle();
		const { store } = list.value;
		expect(last()).toMatchObject({ isError: true, isSilentRefresh: false, isLoading: false });
		expect(store.states.rebuildData.length).toBe(3);
		expect(store.local.originalData.length).toBe(3);

		store.states.isError && (document.querySelector('.vc-recycle-list__retry') as HTMLElement).click();
		await settle(3);
		expect(loadData).toHaveBeenLastCalledWith({ page: 1, loaded: 0 });
		expect(store.states.isSilentRefresh).toBe(true);
		pending[2].resolve({ data: buildItems(1, 10), finished: true });
		await settle();
		expect(store.states.rebuildData.map((node: any) => node.raw.data.id)).toEqual([10]);
		expect(last()).toMatchObject({ isError: false, isEnd: true, loaded: 1 });
	});

	it('retries as a refresh from another view sharing the store', async () => {
		const { pending, loadData } = createRequests();
		const store = new RecycleListStore({ loadData, estimateSize });
		const first = ref<any>();
		const wrapper = mount(() => (
			<div>
				<RecycleList ref={first} store={store} />
				<RecycleList store={store} class="second" disabled={!first.value} />
			</div>
		), { attachTo: document.body });
		await settle(3);
		pending[0].resolve({ data: buildItems(3), finished: true });
		await settle();
		const requested = loadData.mock.calls.length;

		const failed = first.value.reset(true);
		await settle(3);
		pending[requested].reject(new Error('offline'));
		await expect(failed).rejects.toThrow('offline');
		await settle();

		await wrapper.find('.second .vc-recycle-list__retry').trigger('click');
		await settle(3);
		expect(loadData).toHaveBeenLastCalledWith({ page: 1, loaded: 0 });
		pending[requested + 1].resolve({ data: buildItems(1, 10), finished: true });
		await settle();
		expect(store.states.rebuildData.map((node: any) => node.raw.data.id)).toEqual([10]);
	});

	it('clears the error on reset', async () => {
		const { pending, loadData, list, last } = await setup();
		pending[0].reject(new Error('offline'));
		await settle();
		list.value.reset();
		await settle(3);
		expect(last()).toMatchObject({ isError: false, isLoading: true });
		expect(loadData).toHaveBeenLastCalledWith({ page: 1, loaded: 0 });
	});
});

describe('RecycleList stale requests', () => {
	it.each([
		['resolve', false], ['reject', false], ['resolve', true], ['reject', true]
	] as const)('ignores a request that %ss after reset (silent=%s)', async (type, silent) => {
		const { pending, loadData } = createRequests();
		const list = ref<any>();
		mount(() => <RecycleList ref={list} loadData={loadData} />, { attachTo: document.body });
		await settle(3);

		list.value.reset(silent);
		await settle(3);
		expect(loadData).toHaveBeenCalledTimes(2);

		type === 'resolve' ? pending[0].resolve({ data: buildItems(5), finished: true }) : pending[0].reject(new Error('stale'));
		await settle();
		const { store } = list.value;
		expect(store.states).toMatchObject({ isLoading: true, isEnd: false, isError: false });
		expect(store.states.rebuildData.length).toBe(0);

		pending[1].resolve({ data: buildItems(2, 10), finished: true });
		await settle();
		expect(store.local.originalData.map((i: any) => i.id)).toEqual([10, 11]);
		expect(store.states).toMatchObject({ isLoading: false, isEnd: true, loaded: 2 });
	});

	it('returns null from fetchPage when the store is reset meanwhile', async () => {
		const { pending, loadData } = createRequests();
		const store = new RecycleListStore({ loadData });
		const result = store.fetchPage();
		store.reset();
		pending[0].resolve(buildItems(1));
		expect(await result).toBe(null);
		expect(store.local.originalData.length).toBe(0);
	});
});

describe('RecycleList data written by loadData', () => {
	it('waits for the written rows to be laid out before deciding whether to continue', async () => {
		// 业务在 loadData 里自己追加 data，只返回是否结束
		const data = shallowRef<any[]>([]);
		const seen: number[] = [];
		const list = ref<any>();
		const loadData = vi.fn(async ({ loaded }: any) => {
			seen.push(loaded);
			await sleep(0);
			data.value = data.value.concat(buildItems(2, data.value.length));
			return { data: [], finished: seen.length === 3 };
		});
		mount(() => <RecycleList ref={list} data={data.value} estimateSize={estimateSize} loadData={loadData} />, { attachTo: document.body });
		await settle(20);
		// 不足一屏时逐页续载，每页都以已排版的行数为准，没有重复请求
		expect(seen).toEqual([0, 2, 4]);
		expect(list.value.store.states).toMatchObject({ isEnd: true, loaded: 6 });
	});

	it('uses the written rows as the result of a silent refresh', async () => {
		const data = shallowRef<any[]>(buildItems(4));
		const list = ref<any>();
		const loadData = async () => {
			data.value = buildItems(2, 10);
			return { data: [], finished: true };
		};
		mount(() => <RecycleList ref={list} data={data.value} estimateSize={estimateSize} loadData={loadData} />, { attachTo: document.body });
		await settle();
		data.value = buildItems(4);
		await settle();
		await list.value.reset(true);
		await settle();
		expect(list.value.store.states.rebuildData.map((node: any) => node.raw.data.id)).toEqual([10, 11]);
		expect(list.value.store.states.isSilentRefresh).toBe(false);
	});
});
