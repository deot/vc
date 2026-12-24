// @vitest-environment jsdom

import { h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { vi } from 'vitest';
import * as Entry from '@deot/vc';
import { createCase, pickComponents } from './fixtures/ssr';
import type { Case } from './fixtures/ssr';

const Client = pickComponents(Entry);

// 图标已缓存（如再次访问）：服务端没有图标数据，客户端首次渲染时已有；不发请求
const { IconManager } = Entry;
IconManager.load = () => Promise.resolve();
IconManager.icons = new Proxy({}, {
	get: () => ({ viewBox: '0 0 10 10', path: [{ d: 'M0 0', fill: '' }] })
});

const mismatched: Case = { name: 'Button', slots: { default: () => (typeof document === 'undefined' ? 'a' : 'b') } };

// 默认属性；PopoverView 依赖 triggerElement，由 Popover 在挂载后渲染，不会单独水合
const DEFAULTS = Object.keys(Client).filter(name => name !== 'PopoverView').map((name): [string, Case] => [name, { name }]);
const MENUS = [{ value: 'a', label: 'a', icon: 'close', children: [{ value: 'b', label: 'b' }] }, { value: 'c', label: 'c', badge: 1 }];
const EXTRAS: Array<[string, Case]> = [
	['Theme pseudo', { name: 'Theme', props: { pseudo: { hover: { color: 'red' } } } }],
	['Icon type', { name: 'Icon', props: { type: 'close' } }],
	['Switch text', { name: 'Switch', props: { checkedText: 'on' } }],
	['Popover open', { name: 'Popover', props: { modelValue: true, content: 'content' } }],
	['Modal open', { name: 'Modal', props: { modelValue: true, title: 'title' } }],
	['Drawer open', { name: 'Drawer', props: { modelValue: true, title: 'title' } }],
	['MPopup open', { name: 'MPopup', props: { modelValue: true } }],
	['MDropdown open', { name: 'MDropdown', props: { modelValue: true }, slots: { default: () => 'x', content: () => 'content' } }],
	['Watermark fullscreen', { name: 'Watermark', props: { value: 'x', fullscreen: true } }],
	['PortalView content', { name: 'PortalView', slots: { default: () => 'x', content: () => h('i', 'content') } }],
	['Scroller native=false', { name: 'Scroller', props: { native: false } }],
	['Splitter panels', { name: 'Splitter', slots: { default: ({ SplitterPanel }) => ['a', 'b'].map(key => h(SplitterPanel, { key }, () => key)) } }],
	['Menu horizontal', { name: 'Menu', props: { type: 'horizontal', data: MENUS, modelValue: 'b' } }],
	['Menu collapsed', { name: 'Menu', props: { collapsed: true, data: MENUS } }],
	['Menu expanded', { name: 'Menu', props: { data: MENUS, modelValue: 'b' } }],
	['LayoutSidebar breakpoint', { name: 'LayoutSidebar', props: { breakpoint: 2000, collapsible: true } }],
	['MLayoutSidebar expanded', { name: 'MLayoutSidebar', props: { collapsed: false } }],
	['LayoutTabs data', { name: 'LayoutTabs', props: { data: [{ value: 1, label: 'a' }, { value: 2, label: 'b' }], modelValue: 2 } }],
	['Breadcrumb max', { name: 'Breadcrumb', props: { data: ['a', 'b', 'c', 'd'].map(label => ({ label, to: '/' })), max: 2 } }],
	['MRecycleList columns', { name: 'MRecycleList', props: { data: [{ id: 1 }, { id: 2 }], disabled: true, columns: 2, gap: 20 } }]
];
const CASES = Object.fromEntries([...DEFAULTS, ...EXTRAS]);

describe('hydration', () => {
	const htmls = new Map<Case, string>();
	let warn: ReturnType<typeof vi.spyOn>;

	beforeAll(async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 15, 10, 30) });
		// 滚动条占 15px（如 Windows）：服务端测不到，与客户端的默认值不同
		vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
			return this.parentElement?.className === 'vc-scrollbar__wrap' ? 85 : 100;
		});
		// 750 宽（useRem 的探针）：1 单位为 1px，服务端按 375 宽为 0.5px
		const getRect = HTMLElement.prototype.getBoundingClientRect;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
			return this.style.width.includes('750') ? new DOMRect(0, 0, 750, 0) : getRect.call(this);
		});

		// 没有 window / document 时重新加载一份，作为服务端的组件；先渲染完再水合，客户端的定时器不会在没有 document 时执行
		vi.resetModules();
		vi.stubGlobal('window', undefined);
		vi.stubGlobal('document', undefined);
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const Server = pickComponents(await import('@deot/vc'));
		for (const item of [...Object.values(CASES), mismatched]) {
			htmls.set(item, await renderToString(createCase(Server, item)));
		}
		vi.unstubAllGlobals();
	});

	beforeEach(() => {
		warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		warn.mockClear();
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterAll(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	const hydrate = async (options: Case) => {
		const html = htmls.get(options)!;
		const container = document.createElement('div');
		container.innerHTML = html;
		document.body.prepend(container);
		const app = createCase(Client, options);
		app.mount(container);
		const mismatches = warn.mock.calls
			.map(args => args.filter(arg => typeof arg === 'string').join(' '))
			.filter(text => /hydration/i.test(text));
		await nextTick();
		return {
			html,
			container,
			mismatches,
			unmount: () => {
				app.unmount();
				container.remove();
			}
		};
	};

	it('detects a mismatch', async () => {
		const { mismatches, unmount } = await hydrate(mismatched);
		expect(mismatches).not.toEqual([]);
		unmount();
	});

	it.each(Object.keys(CASES))('%s', async (key) => {
		const { mismatches, unmount } = await hydrate(CASES[key]);
		expect(mismatches).toEqual([]);
		unmount();
	});

	it('Scroller：水合时沿用服务端的原生滚动条，挂载后按实际宽度切换', async () => {
		const { html, container, unmount } = await hydrate(CASES.Scroller);
		expect(html).toContain('is-native');
		// 显式设置时服务端已按设置输出
		expect(htmls.get(CASES['Scroller native=false'])).toContain('is-hidden');
		const scroller = container.querySelector('.vc-scroller')!;
		expect(scroller.classList.contains('is-hidden')).toBe(true);
		expect(scroller.classList.contains('is-native')).toBe(false);
		unmount();
	});

	it('MRecycleList：列间距先与服务端一致，挂载后按实际宽度换算', async () => {
		const { html, container, unmount } = await hydrate(CASES['MRecycleList columns']);
		expect(html).toContain('padding-right:5px');
		await vi.waitFor(() => {
			expect(container.querySelector<HTMLElement>('.vc-recycle-list__column')!.style.paddingRight).toBe('10px');
		});
		unmount();
	});

	it.each(['BackTop', 'FloatButton', 'MBackTop', 'MFloatButton'])('%s：服务端只留占位，挂载后渲染到 body', async (name) => {
		const { html, unmount } = await hydrate(CASES[name]);
		expect(html).toContain('__placeholder');
		expect(html).not.toContain('<button');
		const button = [...document.body.children].find(el => el.tagName === 'BUTTON')!;
		expect(button).toBeTruthy();
		// FloatButton 出现后已定位
		name.includes('FloatButton') && expect(button.getAttribute('style')).toMatch(/left|top|transform|--vc-float-button/);
		unmount();
		expect([...document.body.children].some(el => el.tagName === 'BUTTON')).toBe(false);
	});

	it('Icon：服务端留空，挂载后显示', async () => {
		const { html, container, unmount } = await hydrate(CASES['Icon type']);
		expect(html).not.toContain('<path');
		expect(container.querySelector('path')!.getAttribute('d')).toBe('M0 0');
		expect(container.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 10 10');
		unmount();
	});

	it('PortalView：content 在挂载后传送', async () => {
		const { html, unmount } = await hydrate(CASES['PortalView content']);
		expect(html).not.toContain('teleport');
		expect([...document.body.children].some(el => el.outerHTML === '<i>content</i>')).toBe(true);
		unmount();
	});

	it('自动生成的标识两端一致，客户端单独渲染的不与之重复', async () => {
		const { html, container, unmount } = await hydrate(CASES.Table);
		const [id] = html.match(/table-v-\d+/)!;
		expect(container.querySelector('.vc-table')!.classList.contains(id)).toBe(true);
		unmount();

		const app = createCase(Client, { name: 'Table' });
		const target = document.createElement('div');
		app.mount(target);
		expect(target.innerHTML).toMatch(/table-\d+-\d+/);
		app.unmount();
	});
});
