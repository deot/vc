import { h, defineComponent } from 'vue';
import { mount } from '@vue/test-utils';
import { useAttrs } from '@deot/vc-hooks';

describe('use-scrollbar.ts', () => {
	it('merge: true', async () => {
		const Wrapper = defineComponent(() => {
			const it = useAttrs();
			return () => h('div', h('span', it.value, 'any'));
		});

		const handleAny = vi.fn();
		const root = mount(Wrapper, {
			attrs: {
				class: 'any',
				any: 'any',
				onAny: handleAny
			}
		});

		expect(root.find('span').attributes()).toEqual({ class: 'any', any: 'any' });
		await root.find('span').trigger('any');
		expect(handleAny).toBeCalledTimes(2);
	});

	it('merge: false', async () => {
		const Wrapper = defineComponent(() => {
			const it = useAttrs({ merge: false });
			return () => h('div', h('span', it.value.attrs, 'any'));
		});

		const handleAny = vi.fn();
		const root = mount(Wrapper, {
			attrs: {
				class: 'any',
				any: 'any',
				onAny: handleAny
			}
		});

		expect(root.find('span').attributes()).toEqual({ any: 'any' });
		await root.find('span').trigger('any');
		expect(handleAny).toBeCalledTimes(1);
	});

	it('merge: false 时，名字里含 class / style 的属性（portal-style 等）仍在 attrs 中', () => {
		const Wrapper = defineComponent({
			inheritAttrs: false,
			setup() {
				const it = useAttrs({ merge: false });
				return () => h('div', h('span', { ...it.value.attrs, class: it.value.class, style: it.value.style }, 'any'));
			}
		});

		const root = mount(Wrapper, {
			attrs: {
				'class': 'any',
				'style': 'color: red;',
				'portal-style': 'width: 220px;',
				'contentClass': 'content'
			}
		});

		expect(root.find('span').attributes()).toEqual({
			'class': 'any',
			'style': 'color: red;',
			'portal-style': 'width: 220px;',
			'contentclass': 'content'
		});
	});

	it('merge: false 时，初始为空的 attrs 之后新增属性也会更新', async () => {
		const Wrapper = defineComponent({
			inheritAttrs: false,
			setup() {
				const it = useAttrs({ merge: false });
				return () => h('div', h('span', it.value.attrs, 'any'));
			}
		});

		const root = mount(Wrapper);
		expect(root.find('span').attributes()).toEqual({});

		await root.setProps({ any: 'any' } as any);
		expect(root.find('span').attributes()).toEqual({ any: 'any' });
	});

	it('exclude', async () => {
		const Wrapper = defineComponent(() => {
			const it = useAttrs({ merge: false, exclude: ['any'] });
			return () => h('div', h('span', it.value.attrs, 'any'));
		});

		const handleAny = vi.fn();
		const root = mount(Wrapper, {
			attrs: {
				class: 'any',
				any: 'any',
				onAny: handleAny
			}
		});

		expect(root.find('span').attributes()).toEqual({});
		await root.find('span').trigger('any');
		expect(handleAny).toBeCalledTimes(1);
	});

	it('merge, exclude', async () => {
		const Wrapper = defineComponent(() => {
			const it = useAttrs({ merge: true, exclude: ['any'] });
			return () => h('div', h('span', it.value.attrs, 'any'));
		});

		const handleAny = vi.fn();
		const root = mount(Wrapper, {
			attrs: {
				class: 'any',
				any: 'any',
				onAny: handleAny
			}
		});

		expect(root.find('span').attributes()).toEqual({});
		await root.find('span').trigger('any');
		expect(handleAny).toBeCalledTimes(1);
	});
});
