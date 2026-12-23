// @vitest-environment node
import * as sass from 'sass';
import postcss from 'postcss';

const valuesFor = (css: postcss.Root, selector: string) => {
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

describe.each([
	['desktop', 'vc-switch', '../style.scss', 'color-light-deepest'],
	['mobile', 'vcm-switch', '../mobile/style.scss', 'color-light-deeper']
])('Switch %s theme contrast', (platform, component, path, parameter) => {
	const css = postcss.parse(sass.compile(new URL(path, import.meta.url).pathname).css);
	const wrapper = platform === 'desktop' ? ` .${component}__wrapper` : '';
	it('uses the same unchecked track parameter in both themes', () => {
		const track = `var(--vc-switch-${parameter}, var(--vc-${parameter}))`;
		const values = valuesFor(css, platform === 'desktop' ? `.${component}__wrapper` : `.${component}`);
		expect(values['background-color']).toBe(track);
		// 桌面端轨道带同色边框，移动端没有边框
		expect(values.border).toBe(platform === 'desktop' ? `1px solid ${track}` : undefined);
		expect(css.toString()).not.toMatch(/data-vc-theme|prefers-color-scheme/);
	});

	it('uses the primary track when checked and dims the whole control when disabled', () => {
		expect(valuesFor(css, `.${component}.is-checked${wrapper}`)).toMatchObject({
			'background-color': 'var(--vc-switch-color-primary, var(--vc-color-primary))'
		});
		expect(valuesFor(css, `.${component}.is-disabled`)).toMatchObject({
			opacity: '0.5'
		});
	});

	it('keeps the thumb and loading colors independent of the track', () => {
		const contrast = 'var(--vc-switch-color-contrast-light, var(--vc-color-contrast-light))';
		expect(valuesFor(css, `.${component}__inner`)['background-color']).toBe(contrast);
		// 浅色底环 + 主色转动弧，线宽加粗（通过 Spin 的局部变量）
		expect(valuesFor(css, `.${component}__loading`)).toEqual({
			'--vc-spin-color': 'var(--vc-switch-color-primary, var(--vc-color-primary))',
			'--vc-spin-track-color': 'var(--vc-switch-color-primary-lighter, var(--vc-color-primary-lighter))',
			'--vc-spin-stroke-width': '4'
		});
	});

	it('shows a focus ring for keyboard focus only', () => {
		const focusable = platform === 'desktop' ? `.${component}__wrapper` : `.${component}`;
		expect(valuesFor(css, `${focusable}:focus-visible`)['box-shadow'])
			.toBe('0 0 0 3px var(--vc-switch-color-primary-lighter, var(--vc-color-primary-lighter))');
	});
});

describe('Switch text colors', () => {
	const contrast = 'var(--vc-switch-color-contrast-light, var(--vc-color-contrast-light))';
	it('keeps white text on the desktop track', () => {
		const css = postcss.parse(sass.compile(new URL('../style.scss', import.meta.url).pathname).css);
		expect(valuesFor(css, '.vc-switch__content').color).toBe(contrast);
	});

	it('uses secondary text on the light mobile track and white text when checked', () => {
		const css = postcss.parse(sass.compile(new URL('../mobile/style.scss', import.meta.url).pathname).css);
		expect(valuesFor(css, '.vcm-switch__content').color)
			.toBe('var(--vc-switch-foreground-color-light, var(--vc-foreground-color-light))');
		expect(valuesFor(css, '.vcm-switch.is-checked .vcm-switch__content').color).toBe(contrast);
	});
});
