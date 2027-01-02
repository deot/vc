// @vitest-environment jsdom

import { defineComponent, h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { useControlled } from '@deot/vc-hooks';

describe('use-controlled.ts', () => {
	const create = (nullable?: boolean) => defineComponent({
		props: { activeKey: { type: String, default: undefined } },
		setup(props, { expose }) {
			const { current, set } = useControlled(props, 'activeKey', nullable);
			expose({ set });
			return () => h('div', String(current.value));
		}
	});
	const set = async (wrapper: any, value?: string) => {
		wrapper.vm.set(value);
		await nextTick();
		return wrapper.text();
	};

	it('没传属性时由组件自己记录', async () => {
		const wrapper = mount(create());
		expect(wrapper.text()).toBe('undefined');
		expect(await set(wrapper, 'a')).toBe('a');
	});

	it('传了属性时以属性为准，修改不生效', async () => {
		const wrapper = mount(create(), { props: { activeKey: 'a' } });
		expect(await set(wrapper, 'b')).toBe('a');
		await wrapper.setProps({ activeKey: 'c' });
		expect(wrapper.text()).toBe('c');
	});

	it('传入 undefined：默认与没传相同，nullable 时仍为受控', async () => {
		expect(await set(mount(create(), { props: { activeKey: undefined } }), 'a')).toBe('a');
		expect(await set(mount(create(true), { props: { activeKey: undefined } }), 'a')).toBe('undefined');
		expect(await set(mount(create(true)), 'a')).toBe('a');
	});

	it('nullable：模板里的短横线写法也认作传了', async () => {
		const Child = create(true);
		const wrapper = mount(() => h(Child, { 'active-key': undefined }));
		expect(await set(wrapper.findComponent(Child), 'a')).toBe('undefined');
	});

	it('nullable：受控的值变为 undefined 后不回到自己记录的值', async () => {
		const wrapper = mount(create(true));
		expect(await set(wrapper, 'a')).toBe('a');
		await wrapper.setProps({ activeKey: 'b' });
		expect(wrapper.text()).toBe('b');
		await wrapper.setProps({ activeKey: undefined });
		expect(wrapper.text()).toBe('undefined');
	});
});
