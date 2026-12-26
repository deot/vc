// @vitest-environment jsdom

import { Cascader, Select, TreeSelect, VcInstance } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { onTestFinished } from 'vitest';

const DATA = [{ value: 1, label: '条目 1' }];

const flush = async () => {
	await nextTick();
	await new Promise<void>(r => setTimeout(r, 0));
	await nextTick();
};

describe('全局共用的 searchMode', () => {
	const CONTROLS: Array<[string, (props: any) => any]> = [
		['select', p => <Select {...p} />],
		['tree-select', p => <TreeSelect {...p} />],
		['cascader', p => <Cascader {...p} />]
	];

	it.each(CONTROLS)('%s：searchable 为 true 时读取，运行时修改即时生效', async (name, render) => {
		onTestFinished(() => {
			VcInstance.configure({ searchMode: undefined });
		});
		const wrapper = mount(() => render({ data: DATA, searchable: true }), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await flush();
		const isInline = () => !wrapper.find(`.vc-${name} input`).attributes('readonly') && wrapper.find('.is-searchable').exists();
		expect(isInline()).toBe(true);

		VcInstance.configure({ searchMode: 'popover' });
		await flush();
		expect(isInline()).toBe(false);
		await wrapper.find(`.vc-${name}`).trigger('click');
		await flush();
		expect(document.querySelector('.vc-select-search input')).toBeTruthy();
	});
});
