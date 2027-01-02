// @vitest-environment node
import * as sass from 'sass';
import postcss from 'postcss';

const css = postcss.parse(sass.compile(new URL('../style.scss', import.meta.url).pathname).css);

describe('Table layers', () => {
	it('isolates the root so inner z-indexes never compete with the page', () => {
		const values: string[] = [];
		css.walkRules('.vc-table', (rule) => {
			rule.walkDecls('isolation', declaration => void values.push(declaration.value));
		});
		expect(values).toEqual(['isolate']);
	});
});
