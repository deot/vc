// @vitest-environment jsdom

import {
	Cascader, MCascader, MCascaderView, MSelectView, MTable, MTree, MTreeSelect,
	Select, Table, TableColumn, Tree, TreeSelect, VcInstance
} from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { onTestFinished, vi } from 'vitest';

const DATA = [{ value: 1, label: '条目 1' }];

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));
const flush = async () => {
	await nextTick();
	await sleep(0);
	await nextTick();
};

const mountOpen = async (render: () => any, trigger?: string) => {
	const wrapper = mount(render, { attachTo: document.body });
	onTestFinished(() => wrapper.unmount());
	await flush();
	trigger && await wrapper.find(trigger).trigger('click');
	await flush();
	return wrapper;
};

const typeInto = async (selector: string, value: string) => {
	const input = document.querySelector<HTMLInputElement>(selector)!;
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	await flush();
};

const has = (text: string) => document.body.textContent!.includes(text);

// [名称, 是否移动端, 渲染（属性与插槽）, 点开弹层的节点, 搜索框]
type Case = [string, boolean, (props: any, slots?: any) => any, string?, string?];
const CASES: Case[] = [
	['Select', false, (p, s) => <Select searchable {...p} v-slots={s} />, '.vc-select', '.vc-select input'],
	['Select', true, (p, s) => <MSelectView searchable {...p} v-slots={s} />, undefined, '.vcm-select-view__search input'],
	['TreeSelect', false, (p, s) => <TreeSelect searchable {...p} v-slots={s} />, '.vc-tree-select', '.vc-tree-select input'],
	['TreeSelect', false, (p, s) => <TreeSelect cascader searchable {...p} v-slots={s} />, '.vc-tree-select', '.vc-tree-select input'],
	['TreeSelect', true, (p, s) => <MTreeSelect searchable {...p} v-slots={s} />, '.vcm-tree-select', '.vcm-tree-select-panel__search input'],
	['Cascader', false, (p, s) => <Cascader searchable {...p} v-slots={s} />, '.vc-cascader', '.vc-cascader input'],
	['Cascader', true, (p, s) => <MCascaderView searchable {...p} v-slots={s} />, undefined, '.vcm-cascader-view__search input'],
	['Cascader', true, (p, s) => <MCascader searchable {...p} v-slots={s} />, '.vcm-cascader', '.vcm-cascader-view__search input'],
	['Tree', false, (p, s) => <Tree {...p} v-slots={s} />],
	['Tree', true, (p, s) => <MTree {...p} v-slots={s} />],
	['Table', false, (p, s) => <Table {...p} v-slots={{ default: () => <TableColumn prop="label" label="名称" />, ...s }} />],
	['Table', true, (p, s) => <MTable {...p} v-slots={{ default: () => <TableColumn prop="label" label="名称" />, ...s }} />]
];

afterEach(() => {
	VcInstance.configure({ renderEmpty: undefined });
	document.body.innerHTML = '';
});

describe('空状态：empty 插槽 → emptyText → 全局 renderEmpty → 内置文案', () => {
	it.each(CASES)('%s（mobile=%s）', async (name, mobile, render, trigger, search) => {
		const renderEmpty = vi.fn(({ type }: any) => (<b class="global">{ `全局 ${type}` }</b>));
		const own = ref<any>({});
		const slots = ref<any>({});
		VcInstance.configure({ renderEmpty });
		await mountOpen(() => render({ data: [], ...own.value }, slots.value), trigger);

		expect(document.querySelector('.global')!.textContent).toBe('全局 empty');
		// 名称不区分两端；内嵌的 Tree 不再单独调用一次
		renderEmpty.mock.calls.forEach(([payload]) => {
			expect(payload).toMatchObject({ name, type: 'empty', mobile });
			expect(payload.instance).toBeTruthy();
		});

		if (search) {
			await typeInto(search, 'zzz');
			expect(document.querySelector('.global')!.textContent).toBe('全局 noMatch');
			await typeInto(search, '');
		}

		// 返回 undefined：内置文案；配置变化即时生效
		VcInstance.configure({ renderEmpty: () => undefined });
		await flush();
		expect(document.querySelector('.global')).toBeNull();
		expect(has('暂无数据')).toBe(true);

		// null：不显示内容
		VcInstance.configure({ renderEmpty: () => null });
		await flush();
		expect(has('暂无数据')).toBe(false);
	});

	it.each(CASES)('%s（mobile=%s）：emptyText 与 empty 插槽优先', async (_, __, render, trigger) => {
		const renderEmpty = vi.fn(() => '全局');
		VcInstance.configure({ renderEmpty });

		const text = await mountOpen(() => render({ data: [], emptyText: '自己的文案' }), trigger);
		expect(has('自己的文案')).toBe(true);
		text.unmount();
		document.body.innerHTML = '';

		await mountOpen(() => render({ data: [], emptyText: '自己的文案' }, { empty: () => <i class="own">插槽</i> }), trigger);
		expect(document.querySelector('.own')!.textContent).toBe('插槽');
		expect(has('自己的文案')).toBe(false);
		expect(renderEmpty).not.toHaveBeenCalled();
	});

	// 移动端的选择组件在打开时把插槽带进弹层，打开期间不更新
	it.each(CASES.filter(([, mobile]) => !mobile))('%s：显示期间更换 empty 插槽', async (_, __, render, trigger) => {
		const text = ref('甲');
		// 每次渲染都是新的插槽，内容在父级渲染时取
		await mountOpen(() => {
			const content = text.value;
			return render({ data: [] }, { empty: () => <i class="own">{ content }</i> });
		}, trigger);
		expect(document.querySelector('.own')!.textContent).toBe('甲');
		text.value = '乙';
		await flush();
		expect(document.querySelector('.own')!.textContent).toBe('乙');
	});

	it.each(CASES)('%s（mobile=%s）：有数据时不调用', async (_, __, render, trigger) => {
		const renderEmpty = vi.fn();
		VcInstance.configure({ renderEmpty });
		await mountOpen(() => render({ data: DATA }), trigger);
		expect(has('条目 1')).toBe(true);
		expect(renderEmpty).not.toHaveBeenCalled();
	});

	it.each([
		['Select', () => <Select data={[]} searchable loadData={() => new Promise(() => {})} />, '.vc-select'],
		['TreeSelect', () => <TreeSelect data={[]} searchable loadData={() => new Promise(() => {})} />, '.vc-tree-select'],
		['TreeSelect 级联', () => <TreeSelect cascader data={[]} searchable loadData={() => new Promise(() => {})} />, '.vc-tree-select'],
		['MSelectView', () => <MSelectView data={[]} searchable loadData={() => new Promise(() => {})} />, undefined],
		['MTreeSelect', () => <MTreeSelect data={[]} searchable loadData={() => new Promise(() => {})} />, '.vcm-tree-select']
	])('%s：等待远程搜索的结果时不调用', async (_, render, trigger) => {
		const renderEmpty = vi.fn(() => '全局');
		VcInstance.configure({ renderEmpty });
		await mountOpen(render, trigger);
		expect(renderEmpty).not.toHaveBeenCalled();
		expect(has('全局')).toBe(false);
	});
});
