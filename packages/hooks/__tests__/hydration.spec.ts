// @vitest-environment jsdom

import { createSSRApp, defineComponent, h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { vi } from 'vitest';
import { useHydrating, useUid } from '@deot/vc-hooks';

describe('hydration.ts', () => {
	const renders: boolean[] = [];
	const App = defineComponent(() => {
		const isHydrating = useHydrating();
		const id = useUid('vc-test');
		return () => {
			renders.push(isHydrating.value);
			return h('p', { id }, String(isHydrating.value));
		};
	});

	beforeEach(() => {
		renders.length = 0;
	});

	it('普通的客户端渲染：始终为 false，不多渲染一次', async () => {
		const wrapper = mount(App);
		await nextTick();
		expect(renders).toEqual([false]);
		expect(wrapper.text()).toBe('false');
	});

	it('水合：首次渲染为 true，与服务端一致，挂载后变为 false', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const container = document.createElement('div');
		// 服务端的输出，见 hydration.server.spec.ts
		container.innerHTML = '<p id="vc-test-v-0">true</p>';
		document.body.append(container);
		const el = container.firstChild;

		const app = createSSRApp(App);
		app.mount(container);
		expect(renders).toEqual([true]);
		await nextTick();
		expect(renders).toEqual([true, false]);
		expect(container.innerHTML).toBe('<p id="vc-test-v-0">false</p>');
		expect(container.firstChild).toBe(el);
		expect(warn).not.toHaveBeenCalled();
		expect(error).not.toHaveBeenCalled();

		app.unmount();
		container.remove();
		vi.restoreAllMocks();
	});

	it('useUid：客户端渲染时各个应用之间不重复', () => {
		const ids = [mount(App), mount(App)].map(it => it.attributes('id'));
		expect(ids[0]).toMatch(/^vc-test-/);
		expect(ids[0]).not.toBe(ids[1]);
	});
});
