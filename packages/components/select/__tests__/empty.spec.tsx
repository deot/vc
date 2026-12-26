// @vitest-environment jsdom

import { MSelect, MSelectView, Select, TreeSelect, MTreeSelect, VcInstance } from '@deot/vc-components';
import { enUS, zhCN } from '@deot/vc-locale';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { onTestFinished, vi } from 'vitest';

const SOURCE = [
	{ value: 1, label: '条目 1' },
	{ value: 2, label: '条目 2' },
	{ value: 3, label: '条目 3', disabled: true }
];

const flush = async () => {
	await nextTick();
	await nextTick();
};
const typeInto = async (selector: string, value: string) => {
	const input = document.querySelector<HTMLInputElement>(selector)!;
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	await flush();
};
const getEmpty = () => document.querySelector('.vc-select-empty');
const hasSpin = () => !!getEmpty()?.querySelector('.vc-spin');
const getOptions = () => Array.from(document.querySelectorAll('.vc-select-option')).map(i => i.textContent);

const mountOpen = async (render: () => any, selector?: string) => {
	const wrapper = mount(render, { attachTo: document.body });
	onTestFinished(() => wrapper.unmount());
	await flush();
	await (selector ? wrapper.find(selector) : wrapper).trigger('click');
	await flush();
	return wrapper;
};

// 每次调用由用例放行：resolvers[i] 对应第 i 次
const createRemote = (data: { value: any[] }) => {
	const resolvers: Array<(v?: any[]) => Promise<void>> = [];
	const loadData = vi.fn(() => new Promise<void>((resolve) => {
		resolvers.push(async (v) => {
			v && (data.value = v);
			resolve();
			await vi.advanceTimersByTimeAsync(0);
			await flush();
		});
	}));
	return { loadData, resolvers };
};

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
	VcInstance.configure({ locale: zhCN });
	document.body.innerHTML = '';
});

describe('Select 空状态', () => {
	it('没有数据、搜不到分别提示，跟随语言；有选项时不显示', async () => {
		const data = ref<any[]>([]);
		await mountOpen(() => (<Select data={data.value} searchable />));
		expect(getEmpty()!.textContent).toBe('暂无数据');
		expect(document.querySelector('.vc-select-list')).toBeNull();

		data.value = SOURCE;
		await flush();
		expect(getEmpty()).toBeNull();
		expect(getOptions().length).toBe(3);

		await typeInto('.vc-select input', 'zzz');
		expect(getEmpty()!.textContent).toBe('暂无匹配数据');
		VcInstance.configure({ locale: enUS });
		await flush();
		expect(getEmpty()!.textContent).toBe('No matching data');

		// 重新有结果后仍默认高亮第一项
		await typeInto('.vc-select input', '条目');
		expect(getEmpty()).toBeNull();
		expect(document.querySelector('.vc-select-option[data-active]')!.textContent).toBe('条目 1');
	});

	it('emptyText：字符串、空字符串、渲染函数', async () => {
		const emptyText = ref<any>('自定义');
		await mountOpen(() => (<Select data={[]} emptyText={emptyText.value} />));
		expect(getEmpty()!.textContent).toBe('自定义');
		emptyText.value = '';
		await flush();
		expect(getEmpty()!.textContent).toBe('');
		emptyText.value = () => (<button>新建</button>);
		await flush();
		expect(getEmpty()!.querySelector('button')!.textContent).toBe('新建');
	});

	it('empty 插槽优先于 emptyText', async () => {
		await mountOpen(() => (<Select data={[]} emptyText="属性" v-slots={{ empty: () => (<i>插槽</i>) }} />));
		expect(getEmpty()!.textContent).toBe('插槽');
	});

	it('远程搜索：从输入到结果返回之间只显示加载图标，不提示无数据', async () => {
		const data = ref<any[]>(SOURCE);
		const { loadData, resolvers } = createRemote(data);
		await mountOpen(() => (<Select data={data.value} searchable loadData={loadData} emptyText="自定义" />));

		// 防抖期间：请求还没发出
		await typeInto('.vc-select input', 'zzz');
		expect(loadData).not.toHaveBeenCalled();
		expect([hasSpin(), getEmpty()!.textContent]).toEqual([true, '']);

		await vi.advanceTimersByTimeAsync(250);
		expect(loadData).toHaveBeenCalledTimes(1);
		expect([hasSpin(), getEmpty()!.textContent]).toEqual([true, '']);

		await resolvers[0]([]);
		expect([hasSpin(), getEmpty()!.textContent]).toEqual([false, '自定义']);
	});

	it('远程搜索：先发的请求先返回时仍在加载，直到最后一次返回', async () => {
		const data = ref<any[]>(SOURCE);
		const { loadData, resolvers } = createRemote(data);
		const wrapper = await mountOpen(() => (<Select data={data.value} searchable loadData={loadData} />));
		const isLoading = () => wrapper.find('.vc-select__append .vc-spin').exists();

		await typeInto('.vc-select input', 'zzz');
		await vi.advanceTimersByTimeAsync(250);
		await typeInto('.vc-select input', 'zzzz');
		await vi.advanceTimersByTimeAsync(250);
		expect(loadData).toHaveBeenCalledTimes(2);

		await resolvers[0]([]);
		expect([isLoading(), hasSpin()]).toEqual([true, true]);
		await resolvers[1]([]);
		expect([isLoading(), hasSpin()]).toEqual([false, false]);
		expect(getEmpty()!.textContent).toBe('暂无匹配数据');
	});

	it('远程搜索：防抖期间关闭，请求取消且不再等待', async () => {
		const data = ref<any[]>(SOURCE);
		const { loadData } = createRemote(data);
		await mountOpen(() => (<Select data={data.value} searchable loadData={loadData} />));
		await typeInto('.vc-select input', 'zzz');
		expect(hasSpin()).toBe(true);
		document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await flush();
		await vi.advanceTimersByTimeAsync(300);
		expect(loadData).not.toHaveBeenCalled();
		expect(hasSpin()).toBe(false);
	});
});

describe('MSelect 空状态', () => {
	const getMobileEmpty = () => document.querySelector('.vcm-select-view__empty');

	it('没有数据、搜不到分别提示；emptyText', async () => {
		const options = ref<any>({ data: [] });
		const wrapper = mount(() => (<MSelectView searchable {...options.value} />), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await flush();
		expect(getMobileEmpty()!.textContent).toBe('暂无数据');
		options.value = { data: SOURCE };
		await flush();
		expect(getMobileEmpty()).toBeNull();
		await typeInto('.vcm-select-view__search input', 'zzz');
		expect(getMobileEmpty()!.textContent).toBe('暂无匹配数据');
		options.value = { data: SOURCE, emptyText: '自定义' };
		await flush();
		expect(getMobileEmpty()!.textContent).toBe('自定义');
	});

	it('MSelect 把 empty 插槽带进弹层，优先于 emptyText', async () => {
		await mountOpen(() => (<MSelect data={[]} emptyText="属性" v-slots={{ empty: () => (<i>插槽</i>) }} />), '.vcm-select');
		expect(getMobileEmpty()!.textContent).toBe('插槽');
	});

	it('远程搜索：防抖与加载期间不提示', async () => {
		const data = ref<any[]>(SOURCE);
		const { loadData, resolvers } = createRemote(data);
		await mountOpen(() => (<MSelect data={data.value} searchable loadData={loadData} />), '.vcm-select');
		await typeInto('.vcm-select-view__search input', 'zzz');
		expect(document.querySelectorAll('.vcm-select-view__option').length).toBe(0);
		expect(getMobileEmpty()).toBeNull();
		await vi.advanceTimersByTimeAsync(250);
		expect(loadData).toHaveBeenCalledTimes(1);
		expect(getMobileEmpty()).toBeNull();
		await resolvers[0]([]);
		expect(getMobileEmpty()!.textContent).toBe('暂无匹配数据');
	});
});

describe('TreeSelect 远程搜索的加载态', () => {
	it.each([false, true])('没有数据时显示加载图标，返回后才提示（cascader=%s）', async (cascader) => {
		const data = ref<any[]>([]);
		const { loadData, resolvers } = createRemote(data);
		await mountOpen(() => (<TreeSelect data={data.value} cascader={cascader} searchable loadData={loadData} />));
		const getContent = () => document.querySelector(cascader ? '.vc-select-empty' : '.vc-tree__empty-block')!;
		const getState = () => [!!getContent().querySelector('.vc-spin'), getContent().textContent];

		// 打开即按空关键词加载
		expect(loadData).toHaveBeenCalledTimes(1);
		expect(getState()).toEqual([true, '']);
		await resolvers[0]();
		expect(getState()).toEqual([false, '暂无数据']);

		await typeInto('.vc-tree-select input', 'zzz');
		expect(getState()).toEqual([true, '']);
		await vi.advanceTimersByTimeAsync(250);
		expect(getState()).toEqual([true, '']);
		await resolvers[1]();
		expect(getState()).toEqual([false, '暂无匹配数据']);
	});

	it('MTreeSelect：加载期间不提示', async () => {
		const data = ref<any[]>([]);
		const { loadData, resolvers } = createRemote(data);
		await mountOpen(() => (<MTreeSelect data={data.value} searchable loadData={loadData} />), '.vcm-tree-select');
		const getText = () => document.querySelector('.vc-tree__empty-block')!.textContent;
		expect(getText()).toBe('');
		await resolvers[0]();
		expect(getText()).toBe('暂无数据');
		await typeInto('.vcm-tree-select-panel__search input', 'zzz');
		expect(getText()).toBe('');
		await vi.advanceTimersByTimeAsync(250);
		await resolvers[1]();
		expect(getText()).toBe('暂无匹配数据');
	});
});
