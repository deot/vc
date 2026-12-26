// @vitest-environment node
import * as sass from 'sass';
import postcss from 'postcss';
import { Launch } from '@deot/dev-test';

const css = postcss.parse(sass.compile(new URL('../style.scss', import.meta.url).pathname).css);
const selector = '.vc-button.is-disabled.is-primary.is-solid';
const surface = 'var(--vc-button-background-color-lightest, var(--vc-background-color-lightest))';
const fallback = 'var(--vc-button-color-primary-lighter, var(--vc-color-primary-lighter))';

describe('Button neutral hover styles', () => {
	it('uses the same locally overridable fill and border in both themes, without theme-specific rules', () => {
		const values: Record<string, string> = {};
		css.walkRules((rule) => {
			expect(rule.selector).not.toContain('data-vc-theme');
			if (rule.selectors.includes('.vc-button.is-default:hover')) {
				rule.walkDecls((declaration) => { values[declaration.prop] = declaration.value; });
			}
		});
		const fill = 'var(--vc-button-color-light-deeper, var(--vc-color-light-deeper))';
		expect(values).toEqual({ 'background-color': fill, 'border-color': fill });
	});
});

describe('Button disabled primary solid styles', () => {
	it('keeps an outlined surface and matching text/border in ordinary and hover states', () => {
		const matching: postcss.Rule[] = [];
		css.walkRules((rule) => { if (rule.selectors.includes(selector)) matching.push(rule); });
		const base = matching.find(rule => rule.parent?.type === 'root');
		expect(base).toBeDefined();
		expect(base!.selectors).toContain(`${selector}:hover`);
		const values = Object.fromEntries(base!.nodes.filter(node => node.type === 'decl').map(node => [node.prop, node.value]));
		expect(values).toMatchObject({ 'color': fallback, 'background-color': surface, 'border-color': 'currentcolor' });
	});

	it('enhances only the disabled foreground inside the color-mix support guard', () => {
		const matching: postcss.Rule[] = [];
		css.walkRules((rule) => { if (rule.selectors.includes(selector)) matching.push(rule); });
		const enhanced = matching.find(rule => rule.parent?.type === 'atrule' && rule.parent.name === 'supports');
		expect(enhanced).toBeDefined();
		expect((enhanced!.parent as postcss.AtRule).params).toContain('color-mix');
		expect(enhanced!.selectors).toContain(`${selector}:hover`);
		const declarations = enhanced!.nodes.filter(node => node.type === 'decl');
		expect(declarations.map(node => node.prop)).toEqual(['color']);
		expect(declarations[0].value).toBe(`color-mix(in srgb, var(--vc-button-color-primary-light, var(--vc-color-primary-light)) 30%, ${surface})`);
	});
});

describe('Button semantic solid styles', () => {
	it.each(['success', 'error', 'warning'])('%s: outlines the ordinary state and mirrors the primary disabled treatment', (type) => {
		const color = (suffix = '') => `var(--vc-button-color-${type}${suffix}, var(--vc-color-${type}${suffix}))`;
		const find = (target: string, guarded = false) => {
			let found: postcss.Rule | undefined;
			css.walkRules((rule) => {
				if (rule.selectors.includes(target) && (rule.parent?.type === 'atrule') === guarded) found = rule;
			});
			expect(found).toBeDefined();
			return Object.fromEntries(found!.nodes.filter(node => node.type === 'decl').map(node => [node.prop, node.value]));
		};

		expect(find(`.vc-button.is-${type}.is-solid`)).toMatchObject({ 'color': color(), 'background-color': surface });
		// 悬停只在能悬停的设备上（@media (hover: hover)），按下（:active）使用同一套颜色
		expect(find(`.vc-button.is-${type}.is-solid:hover`, true)).toMatchObject({ 'color': color('-light'), 'border-color': color('-light') });
		expect(find(`.vc-button.is-${type}.is-solid:active`)).toMatchObject({ 'color': color('-light'), 'border-color': color('-light') });

		const disabled = `.vc-button.is-disabled.is-${type}.is-solid`;
		expect(find(disabled)).toMatchObject({ 'color': color('-light'), 'background-color': surface, 'border-color': 'currentcolor' });
		expect(find(`${disabled}:hover`, true)).toEqual({ color: `color-mix(in srgb, ${color('-light')} 30%, ${surface})` });
	});
});

const launch = new Launch();
let page: Awaited<ReturnType<Launch['createPage']>>;

beforeAll(async () => {
	page = await launch.createPage();
}, 30000);

// 无头 Chrome 退出要 10s 左右，超过默认的 10s hook 超时
afterAll(async () => {
	await launch.browser.close();
}, 30000);

describe('ButtonGroup clipped viewport layout', () => {
	describe.each([true, false].flatMap(solid => [
		{ vertical: false, circle: false, count: 3 },
		{ vertical: true, circle: false, count: 3 },
		{ vertical: false, circle: true, count: 3 },
		{ vertical: true, circle: true, count: 3 },
		{ vertical: false, circle: false, count: 1 },
		{ vertical: true, circle: false, count: 1 },
		{ vertical: false, circle: true, count: 1 },
		{ vertical: true, circle: true, count: 1 }
	].map(item => ({ ...item, solid }))))('vertical=$vertical circle=$circle count=$count solid=$solid', ({ vertical, circle, count, solid }) => {
		// 带边框的按钮叠边，填充按钮之间留 1px 缝
		const gap = solid ? -1 : 1;
		it.each(['small', 'medium', 'large'] as const)('%s: contains every edge and separates adjacent buttons', async (size) => {
			const classes = `is-${size} ${vertical ? 'is-vertical' : ''} ${circle ? 'is-circle' : ''}`;
			const buttons = Array.from({ length: count }, () => `
				<button class="vc-button is-default ${solid ? 'is-solid' : ''} is-${size} ${circle ? 'is-circle' : ''}"><span>Button</span></button>
			`).join('');
			await page.setContent(`
				<style>
					${css.toString()}
					* { box-sizing: border-box; }
					.viewport { display: flow-root; width: max-content; overflow: hidden; font-size: 0; line-height: 0; }
				</style>
				<div class="viewport"><div class="vc-button-group ${classes}">
					${buttons}
				</div></div>
			`);
			const layout = await page.evaluate(() => {
				const viewport = document.querySelector('.viewport')!;
				const group = document.querySelector('.vc-button-group')!;
				const rect = (element: Element) => element.getBoundingClientRect().toJSON();
				return {
					viewport: rect(viewport),
					group: rect(group),
					overflow: getComputedStyle(viewport).overflow,
					buttons: Array.from(group.children, (button) => {
						const style = getComputedStyle(button);
						return {
							...rect(button),
							marginLeft: style.marginLeft,
							marginTop: style.marginTop,
							radii: [
								style.borderTopLeftRadius, style.borderTopRightRadius,
								style.borderBottomRightRadius, style.borderBottomLeftRadius
							]
						};
					})
				};
			});
			const radius = circle ? { small: '24px', medium: '30px', large: '36px' }[size] : size === 'small' ? '3px' : '8px';
			expect(layout.overflow).toBe('hidden');
			expect(layout.buttons[0].left).toBe(layout.group.left);
			expect(layout.buttons[0].top).toBe(layout.group.top);
			expect(layout.group.left).toBe(layout.viewport.left);
			expect(layout.group.top).toBe(layout.viewport.top);
			layout.buttons.forEach((button, index) => {
				expect(button.marginLeft).toBe(!vertical && index > 0 ? `${gap}px` : '0px');
				expect(button.marginTop).toBe(vertical && index > 0 ? `${gap}px` : '0px');
				expect(button.left).toBeGreaterThanOrEqual(layout.viewport.left);
				expect(button.top).toBeGreaterThanOrEqual(layout.viewport.top);
				expect(button.right).toBeLessThanOrEqual(layout.viewport.right);
				expect(button.bottom).toBeLessThanOrEqual(layout.viewport.bottom);
				expect(button.height).toBe({ small: 26, medium: 32, large: 38 }[size]);
				if (index > 0) {
					const previous = layout.buttons[index - 1];
					expect(vertical ? button.top - previous.bottom : button.left - previous.right).toBe(gap);
				}
				const first = index === 0;
				const last = index === count - 1;
				expect(button.radii).toEqual([
					first ? radius : '0px',
					(vertical ? first : last) ? radius : '0px',
					last ? radius : '0px',
					(vertical ? last : first) ? radius : '0px'
				]);
			});
			await page.hover('.vc-button');
			expect(await page.$eval('.vc-button', button => getComputedStyle(button).zIndex)).toBe('2');
		});
	});
});

const button = (text: string, classes = '', style = '') => (
	`<button class="vc-button is-primary is-medium ${classes}" style="${style}"><span>${text}</span></button>`
);

describe('Button press', () => {
	const render = (html: string) => page.setContent(`
		<style>${css.toString()} body { margin: 20px; } .box { width: 260px; }</style>
		<div class="box">${html}</div>
	`);
	const rect = (target: string): Promise<DOMRect> => page.$eval(target, el => el.getBoundingClientRect().toJSON());
	// 直接跳到过渡的终点
	const settle = () => page.evaluate(() => document.getAnimations().forEach(it => it.finish()));

	it('缩小只在绘制时，同一行、换行后的元素与父容器都不动', async () => {
		await render(`${button('Button')} ${button('Button')} ${button('Button')} ${button('Button')}<p>text</p>`);
		const read = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.vc-button')].map((el, index) => {
			const { left, top, width, height } = el.getBoundingClientRect();
			// 第一个是被按下的按钮，只比较占位
			return [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight, ...(index ? [left, top, width, height] : [])];
		}).concat([...document.querySelectorAll('.box, p')].map(el => Object.values(el.getBoundingClientRect().toJSON()))));
		const before = await read();
		const { left, top, width } = await rect('.vc-button');

		expect(new Set(before.slice(0, 4).map(item => item[1])).size).toBe(2);
		await page.mouse.move(left + 20, top + 16);
		await page.mouse.down();
		await settle();
		expect((await rect('.vc-button')).width).toBeCloseTo(width * 0.97, 1);
		expect(await read()).toEqual(before);
		await page.mouse.up();
	});

	it.each([[60, 0.97], [240, 0.97], [240, 0.9]])('宽 %ipx、缩到 %f：按在四条边上再松开，都触发一次 click', async (width, scale) => {
		await render(button('A', '', `width: ${width}px; --vc-button-press-scale: ${scale}`));
		await page.evaluate(() => {
			(window as any).count = 0;
			document.querySelector('.vc-button')!.addEventListener('click', () => (window as any).count++);
		});
		const { left, top, height } = await rect('.vc-button');
		const points = [[1, height / 2], [width - 1, height / 2], [width / 2, 1], [width / 2, height - 1]];
		for (const [index, [x, y]] of points.entries()) {
			await page.mouse.move(left + x, top + y);
			await page.mouse.down();
			await settle();
			await page.mouse.up();
			expect(await page.evaluate(() => (window as any).count)).toBe(index + 1);
			// 回弹结束后再按下一条边
			await settle();
		}
	});

	it.each([
		['long', button('A', 'is-long')],
		['组内', `<div class="vc-button-group">${button('A')}${button('B')}</div>`],
		['加载中', button('A', 'is-loading')],
		['禁用', button('A', 'is-disabled')]
	])('%s不缩放', async (_, html) => {
		await render(html);
		const { left, top, width } = await rect('.vc-button');
		await page.mouse.move(left + 10, top + 10);
		await page.mouse.down();
		await settle();
		expect((await rect('.vc-button')).width).toBe(width);
		await page.mouse.up();
	});

	it('外部写的 position 不被覆盖', async () => {
		await page.setContent(`<style>.custom { position: absolute; } ${css.toString()}</style>${button('A', 'custom')}`);
		expect(await page.$eval('.vc-button', el => getComputedStyle(el).position)).toBe('absolute');
	});
});

describe('ButtonGroup wrapped and long', () => {
	const read = async (html: string) => {
		await page.setContent(`<style>${css.toString()} * { box-sizing: border-box; } .box { width: 400px; }</style><div class="box">${html}</div>`);
		return page.evaluate(() => [...document.querySelectorAll('.vc-button')].map((el) => {
			const { left, right, width, height } = el.getBoundingClientRect();
			return { left, right, width, height, radius: getComputedStyle(el).borderRadius };
		}));
	};
	it.each([['', 1], ['is-solid', -1]] as const)('分裂按钮（%s）：包裹里的按钮同样连接', async (classes, gap) => {
		const wrapped = `<div class="vc-popover" style="position: relative;">${button('A', classes)}</div>`;
		const [first, last] = await read(`<div class="vc-button-group">${button('A', classes)}${wrapped}</div>`);

		expect(first.radius).toBe('8px 0px 0px 8px');
		expect(last.radius).toBe('0px 8px 8px 0px');
		expect(last.left - first.right).toBe(gap);
		expect(last.height).toBe(first.height);
	});

	it('long：撑满父元素并等分', async () => {
		const items = await read(`<div class="vc-button-group is-long">${button('A')}${button('Button text')}</div>`);

		expect(items[1].right - items[0].left).toBe(400);
		expect(items[0].width).toBeCloseTo(items[1].width, 0);
	});
});
