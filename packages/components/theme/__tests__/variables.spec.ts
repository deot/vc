// @vitest-environment node
import { globSync, readFileSync } from 'node:fs';
import * as sass from 'sass';
import postcss from 'postcss';
import { Launch } from '@deot/dev-test';

const css = sass.compile(new URL('../../style/variables.scss', import.meta.url).pathname).css;
const root = postcss.parse(css);

// 指定模式下的全部声明，含 @supports 内的混合结果
const getText = (mode: string) => {
	const rules: string[] = [];
	root.walkRules(`[data-vc-theme=${mode}]`, (rule) => { rules.push(rule.toString()); });
	return rules.join('\n');
};

describe('主题变量', () => {
	it('只声明混合的结果，不声明输入；混合的结果都在 @supports 内，且都被使用', () => {
		root.walkDecls(/^--vc-theme-/, (it) => {
			expect(it.prop).toMatch(/^--vc-theme-mix-/);
			expect(it.parent!.parent).toMatchObject({ name: 'supports' });
		});
		for (const mode of ['light', 'dark']) {
			const text = getText(mode);
			const mixes = [...text.matchAll(/(--vc-theme-mix-[\w-]+):/g)].map(match => match[1]);
			const used = [...text.matchAll(/var\((--vc-theme-mix-[\w-]+)/g)].map(match => match[1]);
			expect(mixes.length).toBeGreaterThan(0);
			expect(mixes.sort()).toEqual(used.sort());
		}
	});

	it('亮色不受 --vc-theme-black 影响', () => {
		expect(getText('light')).not.toContain('--vc-theme-black');
	});

	it('各组件 README 中的色值与阴影和默认配色一致', () => {
		// 统一 #fff / #FFFFFF、rgb(0 0 0 / 10%) / rgba(0, 0, 0, 0.1) 的写法
		const normalize = (value: string) => value.toLowerCase()
			.replace(/#([\da-f])([\da-f])([\da-f])\b/g, '#$1$1$2$2$3$3')
			.replace(/rgba?\(([^)]+)\)/g, (_, channels: string) => channels.split(/[\s,/]+/)
				.map(it => it.endsWith('%') ? parseFloat(it) / 100 : Number(it)).join());
		const defaults = new Map<string, Set<string>>();
		root.walkDecls(/^--vc-(?!theme-).*(color|shadow)/, ({ prop, value }) => {
			const name = prop.slice('--vc-'.length);
			if (!defaults.has(name)) defaults.set(name, new Set());
			defaults.get(name)!.add(normalize(value.replace(/^var\(--vc-theme-[\w-]+, (.+)\)$/, '$1')));
		});

		const cwd = new URL('../../', import.meta.url).pathname;
		const rows = globSync('*/README.md', { cwd }).flatMap(file => (
			[...readFileSync(cwd + file, 'utf8').matchAll(/^\| `?([\w-]+)`? \| .* \| (.*`(?:#|rgb|\d).*) \|$/gm)]
				.filter(([, name]) => defaults.has(name))
				.map(([, name, cell]) => ({ file, name, values: [...cell.matchAll(/`([^`]+)`/g)].map(it => normalize(it[1])) }))
		));
		expect(rows.length).toBeGreaterThan(300);
		expect(rows).toEqual(rows.map(row => ({ ...row, values: [...defaults.get(row.name)!] })));
	});

	describe('浏览器中的取值', () => {
		const launch = new Launch();
		let page: Awaited<ReturnType<Launch['createPage']>>;

		beforeAll(async () => {
			page = await launch.createPage();
		}, 30000);

		// browser.close() 要等 10s 左右，直接结束本测试启动的进程
		afterAll(async () => {
			const child = launch.browser.process()!;
			const exited = new Promise((resolve) => { child.once('exit', resolve); });
			child.kill();
			await exited;
		});

		// html 上设置输入，body 带 data-vc-theme（业务的常见写法），取 body 内的计算结果
		const read = async (mode: string, inputs: string, names: string[]) => {
			await page.setContent(`<html><head><style>${css} html { ${inputs} }</style></head><body data-vc-theme="${mode}"><i></i></body></html>`);
			return page.evaluate((keys: string[]) => {
				const el = document.querySelector('i')!;
				return keys.map((key) => {
					el.style.color = `var(--vc-${key})`;
					const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
					canvas.fillStyle = getComputedStyle(el).color;
					canvas.fillRect(0, 0, 1, 1);
					return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
				});
			}, names);
		};

		it('不设置时为默认配色', async () => {
			const names = ['color-primary', 'color-primary-light', 'background-color', 'border-color'];
			expect(await read('light', '', names)).toEqual(['456cf6', '4a96ff', 'f5f6fa', 'd5d9e1']);
			expect(await read('dark', '', names)).toEqual(['6d8cff', '4a96ff', '252b3a', '4c566b']);
		});

		it('写在 html 上的一个值，在带 data-vc-theme 的 body 内整组生效', async () => {
			const primary = ['color-primary', 'color-primary-light', 'background-color-primary-light'];
			expect(await read('light', '--vc-theme-primary: #000', primary)).toEqual(['000000', '333333', 'e6e6e6']);
			expect((await read('dark', '--vc-theme-primary: #000', primary)).slice(0, 2)).toEqual(['333333', '595959']);

			const surface = ['color-light', 'background-color', 'background-color-light', 'border-color', 'color-primary'];
			expect(await read('dark', '--vc-theme-black: #000', surface)).toEqual(['000000', '0f0f0f', '1a1a1a', '3d3d3d', '6d8cff']);
		});
	});
});
