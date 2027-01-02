// @vitest-environment node

import { createSSRApp, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { useHydrating, useUid } from '@deot/vc-hooks';

describe('hydration.ts, server', () => {
	it('在服务端为 true，标识由 useId 生成', async () => {
		const App = defineComponent(() => {
			const isHydrating = useHydrating();
			const id = useUid('vc-test');
			return () => h('p', { id }, String(isHydrating.value));
		});
		expect(typeof window).toBe('undefined');
		// 每次请求的结果相同
		expect(await renderToString(createSSRApp(App))).toBe('<p id="vc-test-v-0">true</p>');
		expect(await renderToString(createSSRApp(App))).toBe('<p id="vc-test-v-0">true</p>');
	});
});
