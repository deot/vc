// @vitest-environment node
import * as sass from 'sass';
import postcss from 'postcss';

const css = postcss.parse(sass.compile(new URL('../style.scss', import.meta.url).pathname).css);

const declarationsFor = (selector: string) => {
	const values: Record<string, string> = {};
	css.walkRules((rule) => {
		if (rule.selectors.includes(selector)) {
			rule.walkDecls((declaration) => {
				values[declaration.prop] = declaration.value;
			});
		}
	});
	return values;
};

describe('TableFilter styles', () => {
	it('highlights only enabled single and multiple options with the shared option surface', () => {
		expect(declarationsFor('.vc-table-filter__item:not(.is-disabled):hover')).toMatchObject({
			'background-color': expect.stringContaining('var(--vc-table-filter-hover-background, color-mix(')
		});
		expect(declarationsFor('.vc-table-filter__item:hover')).not.toHaveProperty('background-color');
	});

	it('draws the header icons with the same size, and hover never overrides the active color', () => {
		expect(declarationsFor('.vc-table-filter')).toMatchObject({ 'font-size': 'var(--vc-table-filter-font-size, 14px)' });
		expect(declarationsFor('.vc-table')).toMatchObject({ '--vc-table-tooltip-font-size': '14px', '--vc-table-th-icon-gap': '4px' });
		expect(declarationsFor('.vc-table-filter__icon')).toMatchObject({
			color: 'var(--vc-table-filter-color-dark-extralight, var(--vc-color-dark-extralight))'
		});
		expect(declarationsFor('.vc-table-sort__icon.is-ascending')).toMatchObject({
			color: 'var(--vc-table-sort-color-primary, var(--vc-color-primary))'
		});
		expect(declarationsFor('.vc-table-filter:hover .vc-table-filter__icon')).toEqual({});
	});

	it('uses compact 26px multiple rows and the Tree checkbox label spacing', () => {
		expect(declarationsFor('.vc-table-filter__item')).toMatchObject({
			'font-size': '12px',
			'border-width': 'var(--vc-table-filter-gap, 1px) var(--vc-table-filter-inset, 6px)'
		});
		expect(declarationsFor('.vc-table-filter__item.vc-checkbox')).toMatchObject({
			'display': 'flex', 'padding': '2px 10px', 'line-height': '20px'
		});
		expect(declarationsFor('.vc-table-filter__item.vc-checkbox .vc-checkbox__wrapper')).toMatchObject({ 'margin-right': '8px' });
	});

	it('spaces native small buttons without overriding their size or corner radius', () => {
		expect(declarationsFor('.vc-table-filter__footer')).toMatchObject({
			'gap': '6px', 'padding': '8px', 'justify-content': 'flex-end',
			'border-top': '1px solid var(--vc-table-filter-color-neutral-light, var(--vc-color-neutral-light))'
		});
		expect(declarationsFor('.vc-table-filter__footer > .vc-button')).toEqual({});
	});
});
