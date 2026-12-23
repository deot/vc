// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc';
import * as sass from 'sass';
import {
	createChanges, exportCss, exportScss, formatColor, INPUTS, isOverridden, mixColor, parameterProperty, parameterValue,
	readParameters, readSaved, restoreParameter, setParameter, validValue
} from '../examples/theme-audit/model';
import {
	COMPONENT_COUNT, GROUPS, MOBILE_COMPONENTS, MOBILE_ONLY
} from '../examples/theme-audit/catalogue';
import { balanceGrid } from '../examples/theme-audit/grid-layout';

const path = new URL('../examples/theme-audit/parameters.module.scss',
	import.meta.url);
const compiled = sass.compile(path.pathname).css;
const exports = Object.fromEntries([...compiled.matchAll(/^\s+([\w-]+): ([^;]+);$/gm)].map(match => [match[1], match[2]]));
const parameters = readParameters(exports);
const find = (name: string) => parameters.find(parameter => parameter.name === name)!;
const findInput = (name: string) => INPUTS.find(input => input.name === name)!;
const supports = (_property: string, value: string) => value !== 'invalid';

describe('Theme audit demo: balanced grid', () => {
	it.each([[8, 15, 23, 27], [22, 13, 20], [10, 18, 32, 26, 7, 16]])('minimizes the two-column height difference for %j', (...spans) => {
		const items = spans.map(span => ({ span, wide: false }));
		const layout = balanceGrid(items, 2);
		const totals = [0, 0];
		layout.forEach((item) => { totals[item.column - 1] += item.span; });
		const sum = spans.reduce((total, span) => total + span, 0);
		let minimum = sum;
		for (let mask = 0; mask < 2 ** spans.length; mask++) {
			const left = spans.reduce((total, span, index) => total + (mask & (1 << index) ? span : 0), 0);
			minimum = Math.min(minimum, Math.abs(sum - left * 2));
		}
		expect(Math.abs(totals[0] - totals[1])).toBe(minimum);
		expect(layout[0].column).toBe(1);
		for (const column of [1, 2]) {
			const entries = layout.filter(item => item.column === column);
			entries.slice(1).forEach((item, index) => expect(item.row).toBe(entries[index].row + entries[index].span));
		}
	});
	it('puts full-row cards first without stretching and preserves source order in one column', () => {
		const items = [{ span: 5, wide: false }, { span: 12, wide: true }, { span: 9, wide: false }];
		const desktop = balanceGrid(items, 2);
		expect(desktop[1]).toEqual({ row: 1, column: 1, span: 12, width: 2 });
		expect(desktop[0].row).toBe(13);
		expect(desktop[2].row).toBe(13);
		expect(balanceGrid(items, 1).map(item => [item.row, item.width])).toEqual([[1, 1], [6, 1], [18, 1]]);
	});
	it.each([3, 4, 6])('fills %i columns evenly around cards that span two columns', (columns) => {
		const spans = [90, 40, 55, 70, 30, 65, 45, 80, 35, 60, 50, 75, 25, 85, 20, 95];
		const items = spans.map((span, index) => ({ span, wide: index === 3 || index === 8 }));
		const layout = balanceGrid(items, columns);
		// 两列以上放得下时宽卡片并排，否则上下排列
		expect(layout[3]).toEqual({ row: 1, column: 1, span: 70, width: 2 });
		expect(layout[8]).toEqual(columns > 3 ? { row: 1, column: 3, span: 35, width: 2 } : { row: 71, column: 1, span: 35, width: 2 });
		const bottoms = Array.from({ length: columns }, (_, index) => {
			const entries = layout.filter(item => item.column <= index + 1 && item.column + item.width > index + 1)
				.sort((a, b) => a.row - b.row);
			entries.slice(1).forEach((item, order) => expect(item.row).toBe(entries[order].row + entries[order].span));
			return entries.at(-1)!.row + entries.at(-1)!.span;
		});
		expect(Math.max(...bottoms) - Math.min(...bottoms)).toBeLessThanOrEqual(20);
		expect(layout.every(item => item.column + item.width - 1 <= columns)).toBe(true);
		// 高度变化时沿用分列
		const fixed = layout.map(item => item.column);
		const changed = items.map((item, index) => index === 0 ? { ...item, span: 300 } : item);
		expect(balanceGrid(changed, columns, fixed).map(item => item.column)).toEqual(fixed);
	});
	it('keeps columns stable while cards grow or shrink, without adding blank space', () => {
		const items = [8, 15, 23, 27].map(span => ({ span, wide: false }));
		const columns = balanceGrid(items, 2).map(item => item.column);
		for (const span of [2, 60, 8]) {
			const changed = items.map((item, index) => ({ ...item, span: index === 1 ? span : item.span }));
			const layout = balanceGrid(changed, 2, columns);
			expect(layout.map(item => item.column)).toEqual(columns);
			for (const column of [1, 2]) {
				const entries = layout.filter(item => item.column === column);
				expect(entries[0].row).toBe(1);
				entries.slice(1).forEach((item, index) => expect(item.row).toBe(entries[index].row + entries[index].span));
			}
		}
	});
});

describe('Theme audit demo: source parameters',
	() => {
		it('exports every source token, keeping paired and shared shapes',
			() => {
				const theme = readFileSync(new URL('../../style/theme.scss',
					import.meta.url),
				'utf8');
				// $theme-derived 的键与 $theme 相同，只取前一段
				const names = [...theme.split('$theme-derived')[0].matchAll(/^\t([a-z][a-z-]+):/gm)].map(match => match[1]);
				expect(parameters.map(parameter => parameter.name)).toEqual(names);
				expect(parameters).toHaveLength(50);
				expect(parameters.filter(parameter => parameter.mode === 'paired')).toHaveLength(33);
				expect(parameters.filter(parameter => parameter.mode === 'shared')).toHaveLength(17);
				expect(parameters.filter(parameter => parameter.kind === 'color')).toHaveLength(40);
				expect(parameters.filter(parameter => parameter.kind === 'shadow')).toHaveLength(3);
				expect(parameters.filter(parameter => parameter.kind === 'dimension')).toHaveLength(7);
			});
		it('groups the shared neutral color with its family and preserves both theme values', () => {
			const names = parameters.map(parameter => parameter.name);
			const index = names.indexOf('color-neutral');
			expect(names.slice(index, index + 3)).toEqual(['color-neutral', 'color-neutral-light', 'color-neutral-deep']);
			expect(find('color-neutral-light')).toMatchObject({ mode: 'paired', kind: 'color', light: '#EDEFF1', dark: '#3B4354' });
		});
		it('orders the existing grades without inventing missing shades', () => {
			const names = parameters.map(parameter => parameter.name);
			expect(names.filter(name => /^color-dark(?:$|-)/.test(name))).toEqual([
				'color-dark', 'color-dark-light', 'color-dark-lighter', 'color-dark-lightest', 'color-dark-extralight'
			]);
			expect(names.filter(name => /^color-light(?:$|-)/.test(name))).toEqual([
				'color-light', 'color-light-deep', 'color-light-deeper', 'color-light-deepest', 'color-light-extradeep'
			]);
			expect(names.filter(name => /^background-color(?:-(?:light|lighter|lightest))?$/.test(name))).toEqual([
				'background-color', 'background-color-light', 'background-color-lighter', 'background-color-lightest'
			]);
			expect(names.filter(name => /^color-primary(?:$|-)/.test(name))).toEqual([
				'color-primary', 'color-primary-light', 'color-primary-lighter'
			]);
			expect(new Set(names).size).toBe(50);
			expect(names.some(name => name.endsWith('-muted'))).toBe(false);
		});
		it.each([
			['background-color-light', '#F7F8FA', '#2D3444'],
			['background-color-lighter', '#FAFAFA', '#292F3E'],
			['background-color-lightest', '#fff', '#252b3a'],
			['background-color-primary-light', '#E6F7FF', '#273E5E'],
			['background-color-error-light', 'rgba(245, 63, 63, 0.15)', 'rgba(245, 63, 63, 0.15)'],
			['foreground-color-light', '#667383', '#C9C9C9']
		])('preserves the paired values and transparency of %s', (name, light, dark) => {
			expect(find(name)).toMatchObject({ light, dark, kind: 'color' });
		});
		it('keeps SCSS and CSS export order tied to the source while values change', () => {
			const changes = createChanges();
			setParameter(find('background-color-light'), changes, 'dark', '#abcdef');
			setParameter(find('color-neutral-light'), changes, 'light', '#123456');
			const names = parameters.map(parameter => parameter.name);
			const scss = exportScss(parameters, changes);
			expect([...scss.matchAll(/^\t([a-z][a-z-]+):/gm)].map(match => match[1])).toEqual(names);
			const cssNames = [...exportCss(parameters, changes).matchAll(/--vc-([a-z-]+):/g)].map(match => match[1]);
			// 只输出改动：跟随系统与强制各一份，先亮后暗
			expect(cssNames).toEqual(['color-neutral-light', 'background-color-light', 'color-neutral-light', 'background-color-light']);
		});
		it('matches all seven sidebar groups and covers every family plus Theme',
			() => {
				const names = GROUPS.flatMap(group => [...group.names]);
				expect(new Set(names).size).toBe(names.length);
				expect(COMPONENT_COUNT).toBe(names.length + 1);
				const html = readFileSync(new URL('../../../../index.html', import.meta.url), 'utf8');
				const source = html.slice(html.indexOf('const componentGroups ='), html.indexOf('const componentName ='));
				const sidebar = runInNewContext(source + 'componentGroups').filter((group: any) => group.label.zh !== '配置');
				expect(GROUPS.map(group => ({ label: group.label, names: [...group.names] }))).toEqual(sidebar.map((group: any) => ({
					label: group.label.zh,
					names: group.items.map((item: string) => item.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join(''))
				})));
				expect(MOBILE_COMPONENTS.has('Button')).toBe(false);
				expect(MOBILE_COMPONENTS.has('TimePicker')).toBe(false);
				expect([...MOBILE_ONLY].every(name => MOBILE_COMPONENTS.has(name))).toBe(true);
			});
		it('has exactly one compilable SFC per component without old group wrappers',
			() => {
				const directory = new URL('../examples/theme-audit/modules/', import.meta.url);
				const expected = [...GROUPS.flatMap(group => [...group.names]), 'Theme']
					.map(name => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase() + '.vue').sort();
				expect(readdirSync(directory).sort()).toEqual(expected);
				for (const filename of expected) {
					const text = readFileSync(new URL(filename, directory), 'utf8');
					const { descriptor, errors } = parse(text, { filename });
					expect(errors, filename).toEqual([]);
					expect(descriptor.template, filename).not.toBeNull();
					expect(descriptor.script, filename).toBeNull();
					expect(descriptor.scriptSetup, filename).not.toBeNull();
					expect(descriptor.template!.content, filename).not.toMatch(/(?:^|\s)style\s*=/);
					expect(() => compileScript(descriptor, { id: filename }), filename).not.toThrow();
					expect(compileTemplate({ id: filename, filename, source: descriptor.template!.content }).errors, filename).toEqual([]);
					expect(text, filename).not.toContain('PortalView');
					expect(text, filename).toContain('from \'@deot/vc\'');
					expect(text).not.toMatch(/(?:Control|Data|Display|Media|Feedback|Inherit)Samples/);
				}
			});
		it('maps validation to actual CSS property types',
			() => {
				expect(parameterProperty(find('color-primary'))).toBe('color');
				expect(parameterProperty(find('box-shadow'))).toBe('box-shadow');
				expect(parameterProperty(find('font-size-large'))).toBe('font-size');
				expect(parameterProperty(find('line-height-limit'))).toBe('line-height');
				expect(parameterProperty(find('border-radius'))).toBe('border-radius');
			});
	});

describe('Theme audit demo: BEM styles', () => {
	it('limits media previews without shrinking the component cards or stretching result images', () => {
		const css = sass.compile(new URL('../examples/theme-audit/style.scss', import.meta.url).pathname).css;
		const declarations = (selector: string) => css.slice(css.indexOf(`${selector} {`)).split('}')[0];
		expect(declarations('.audit-image-crop__workspace')).toContain('max-width: 360px');
		expect(declarations('.audit-carousel')).toContain('max-width: 480px');
		expect(declarations('.audit-image')).toContain('max-width: 360px');
		expect(declarations('.audit-result-image')).toContain('align-self: flex-start');
		expect(declarations('.audit-result-image')).toContain('max-width: min(100%, 360px)');
		expect(declarations('.audit-result-image')).toContain('height: auto');
		expect(declarations('.audit-card')).not.toContain('max-width:');
	});
	it('compiles the page stylesheet and preserves theme, grid and state selectors', () => {
		const stylesheet = new URL('../examples/theme-audit/style.scss', import.meta.url);
		const css = sass.compile(stylesheet.pathname).css;
		for (const selector of [
			'.theme-audit.is-dark', '.audit-panel__heading', '.audit-gallery__controls',
			'.audit-card.is-wide', '.audit-cards.is-masonry', '.audit-parameter.is-changed .audit-parameter__name',
			'.audit-carousel__image.is-card', '.audit-calendar .audit-calendar__date.is-disabled', '.audit-popup__content'
		]) expect(css).toContain(selector);
		expect(css).not.toMatch(/(?:varfix|tablevarfix)\(/);
	});
});

describe('Theme audit demo: changes and persistence',
	() => {
		it('edits shared values for both modes and paired values independently',
			() => {
				const changes = createChanges();
				setParameter(find('color-success'),
					changes,
					'light',
					'#123456');
				setParameter(find('background-color-lightest'),
					changes,
					'dark',
					'#334455');
				expect(parameterValue(find('color-success'),
					changes,
					'dark')).toBe('#123456');
				expect(parameterValue(find('background-color-lightest'),
					changes,
					'dark')).toBe('#334455');
				expect(parameterValue(find('background-color-lightest'),
					changes,
					'light')).toBe('#fff');
			});
		it('restores a single parameter without clearing other changes',
			() => {
				const changes = createChanges();
				setParameter(find('color-success'),
					changes,
					'light',
					'#123456');
				setParameter(find('background-color-lightest'),
					changes,
					'light',
					'#abcdef');
				setParameter(find('background-color-lightest'),
					changes,
					'dark',
					'#334455');
				restoreParameter(find('background-color-lightest'),
					changes);
				expect(changes).toEqual({
					shared: { 'color-success': '#123456' },
					light: {},
					dark: {}
				});
				setParameter(find('color-success'),
					changes,
					'light',
					find('color-success').light);
				expect(changes).toEqual(createChanges());
			});
		it.each([
			'', 'invalid', '#fff; color: red', 'var(--other)', 'url(x)',
			'color-mix(in srgb, red, blue)', 'currentColor', 'inherit'
		])('rejects unsafe or invalid value %s',
			(value) => {
				expect(validValue(find('color-success'),
					value,
					supports)).toBe(false);
			});
		it('accepts concrete colors, transparent values, shadows and dimensions',
			() => {
				expect(validValue(find('color-success'),
					'#123456',
					supports)).toBe(true);
				expect(validValue(find('color-mask'),
					'rgba(1, 2, 3, .4)',
					supports)).toBe(true);
				expect(validValue(find('box-shadow'),
					'0 2px 8px rgba(0, 0, 0, .2)',
					supports)).toBe(true);
				expect(validValue(find('font-size'),
					'16px',
					supports)).toBe(true);
			});
		it('merges only known, valid and correctly scoped saved values',
			() => {
				const saved = readSaved(JSON.stringify({
					mode: 'system',
					changes: {
						shared: {
							'color-success': '#123456',
							'background-color-lightest': '#ff0000',
							'unknown-token': '#abc'
						},
						light: {
							'background-color-lightest': '#abcdef',
							'color-success': '#000'
						},
						dark: { 'background-color-lightest': 'invalid' }
					}
				}),
				parameters,
				supports);
				expect(saved).toEqual({
					mode: 'system',
					changes: {
						shared: { 'color-success': '#123456' },
						light: { 'background-color-lightest': '#abcdef' },
						dark: {}
					}
				});
			});
		it('recovers malformed storage and unsupported modes',
			() => {
				expect(readSaved('{broken',
					parameters,
					supports)).toEqual({
					mode: 'light',
					changes: createChanges()
				});
				expect(readSaved('null',
					parameters,
					supports)).toEqual({
					mode: 'light',
					changes: createChanges()
				});
				expect(readSaved('{"mode":"wrong"}',
					parameters,
					supports).mode).toBe('light');
			});
	});

describe('Theme audit demo: copy output',
	() => {
		it('compiles complete SCSS preserving maps and shared values',
			() => {
				const changes = createChanges();
				setParameter(find('color-success'),
					changes,
					'light',
					'rgba(12, 34, 56, .7)');
				setParameter(find('background-color-lightest'),
					changes,
					'dark',
					'#334455');
				const output = exportScss(parameters,
					changes);
				expect(output).toContain('color-success: rgba(12, 34, 56, .7),');
				expect(output).toContain('background-color-lightest: (light: #fff, dark: #334455),');
				expect([...output.matchAll(/^\t[a-z][a-z-]+:/gm)]).toHaveLength(50);
				expect(() => sass.compileString(output + '\n@use "sass:map"; .proof { color: map.get($theme, color-success); }')).not.toThrow();
			});
		it('outputs only the changes, with system and forced modes in the correct order', () => {
			const changes = createChanges();
			expect(exportCss(parameters, changes)).toBe('');
			setParameter(find('color-success'), changes, 'light', '#123456');
			setParameter(find('background-color-lightest'), changes, 'light', '#eeeeee');
			setParameter(find('background-color-lightest'), changes, 'dark', '#334455');
			setParameter(findInput('theme-black'), changes, 'light', '#080216');
			setParameter(findInput('theme-primary'), changes, 'light', '#12a150');
			expect(exportCss(parameters, changes)).toBe([
				'html {\n\t--vc-theme-primary: #12a150;\n\t--vc-theme-black: #080216;\n}',
				':root,\n[data-vc-theme] {\n\t--vc-color-success: #123456;\n}',
				'@media (prefers-color-scheme: light) {\n\t:root {\n\t\t--vc-background-color-lightest: #eeeeee;\n\t}\n}',
				'@media (prefers-color-scheme: dark) {\n\t:root {\n\t\t--vc-background-color-lightest: #334455;\n\t}\n}',
				'[data-vc-theme="light"] {\n\t--vc-background-color-lightest: #eeeeee;\n}',
				'[data-vc-theme="dark"] {\n\t--vc-background-color-lightest: #334455;\n}'
			].join('\n\n'));
		});
		it('isolates the live style to this page and leaves system mode available', () => {
			const changes = createChanges();
			setParameter(find('background-color-lightest'), changes, 'dark', '#334455');
			setParameter(find('color-success'), changes, 'light', '#123456');
			const output = exportCss(parameters, changes, 'body.vc-theme-audit-page');
			expect(output).toContain('body.vc-theme-audit-page:not([data-vc-theme]),\nbody.vc-theme-audit-page[data-vc-theme] {');
			expect(output).toContain('body.vc-theme-audit-page[data-vc-theme="dark"]');
			expect(output).not.toContain(':root');
		});
	});

describe('Theme audit demo: derived color families', () => {
	it('lists every input used by the source rules', () => {
		const names = parameters.flatMap(({ rules }) => [rules.light, rules.dark]).flatMap(rule => rule ? [rule.input] : []);
		expect(new Set(INPUTS.map(input => input.name))).toEqual(new Set(names));
	});
	it.each([
		['#000', 0.8, '#fff', '#333333'],
		['#12A150', 0.2, 'transparent', 'rgba(18, 161, 80, 0.2)'],
		['rgb(0 0 0 / 50%)', 0.5, '#fff', 'rgba(170, 170, 170, 0.75)'],
		['transparent', 0.5, 'transparent', 'rgba(0, 0, 0, 0)']
	])('mixes %s by %d with %s like color-mix', (value, percent, other, expected) => {
		expect(mixColor(value, percent, other)).toBe(expected);
	});
	it('formats picked colors as hex, keeping transparency and empty values', () => {
		expect(formatColor('rgba(18, 161, 80, 1)')).toBe('#12A150');
		expect(formatColor('rgba(18, 161, 80, .5)')).toBe('rgba(18, 161, 80, 0.5)');
		expect(formatColor('')).toBe('');
	});
	it('derives both modes from one input and falls back once it is cleared', () => {
		const changes = createChanges();
		const input = findInput('theme-primary');
		setParameter(input, changes, 'light', '#000');
		expect(parameterValue(find('color-primary'), changes, 'light')).toBe('#000');
		expect(parameterValue(find('color-primary'), changes, 'dark')).toBe('#333333');
		expect(parameterValue(find('border-color'), changes, 'dark')).toBe(find('border-color').dark);
		expect(validValue(input, '', supports)).toBe(true);
		expect(validValue(find('color-primary'), '', supports)).toBe(false);
		setParameter(input, changes, 'light', '');
		expect(changes).toEqual(createChanges());
	});
	it('follows a referenced parameter when mixing', () => {
		const changes = createChanges();
		setParameter(findInput('theme-primary'), changes, 'light', '#fff');
		setParameter(find('background-color'), changes, 'dark', '#000');
		expect(parameterValue(find('background-color-primary-light'), changes, 'dark')).toBe('#404040');
	});
	it('keeps separately set values over the derived ones, even when they equal the default', () => {
		const changes = createChanges();
		setParameter(findInput('theme-primary'), changes, 'light', '#000');
		const parameter = find('color-primary');
		setParameter(parameter, changes, 'light', parameter.light);
		expect(isOverridden(parameter, changes, 'light')).toBe(true);
		expect(isOverridden(parameter, changes, 'dark')).toBe(false);
		expect(parameterValue(parameter, changes, 'light')).toBe(parameter.light);
		expect(readSaved(JSON.stringify({ mode: 'dark', changes }), parameters, supports).changes).toEqual(changes);
		setParameter(parameter, changes, 'light', '#000');
		expect(isOverridden(parameter, changes, 'light')).toBe(false);
	});
	it('writes the derived values into the complete SCSS', () => {
		const changes = createChanges();
		setParameter(findInput('theme-primary'), changes, 'light', '#000');
		const output = exportScss(parameters, changes);
		expect(output).toContain('color-primary: (light: #000, dark: #333333),');
		expect(output).not.toContain('theme-primary');
		expect(() => sass.compileString(output)).not.toThrow();
	});
});
