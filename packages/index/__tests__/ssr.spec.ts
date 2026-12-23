// @vitest-environment node

import { renderToString } from 'vue/server-renderer';
import * as Entry from '@deot/vc';
import { createCase, pickComponents } from './fixtures/ssr';

const Components = pickComponents(Entry);

const render = (name: string) => renderToString(createCase(Components, { name }));

describe('SSR', () => {
	it('runs without DOM', () => {
		expect(typeof window).toBe('undefined');
		expect(typeof document).toBe('undefined');
	});

	it.each(Object.keys(Components))('%s', async (name) => {
		await expect(render(name)).resolves.toEqual(expect.any(String));
	});

	it('renders real content', async () => {
		expect(await render('Button')).toMatch(/<button[^>]*vc-button[\s\S]*x[\s\S]*<\/button>/);
	});
});
