// @vitest-environment jsdom

import { Breadcrumb, VcInstance } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { h } from 'vue';
import { vi } from 'vitest';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));
const createData = (): any[] => [
	{ label: '首页', to: '/' },
	{ label: '订单', href: '/order' },
	{ label: '没有链接' },
	{ label: '禁用', to: '/disabled', href: '/disabled', disabled: true },
	{ label: '详情', to: '/detail', href: '/detail' }
];
const getTriggers = (wrapper: any) => wrapper.findAll('.vc-breadcrumb__trigger');
const press = (key: string) => {
	document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
};
const getOptions = () => [...document.querySelectorAll<HTMLElement>('.vc-dropdown-item')];

describe('Breadcrumb', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		VcInstance.options.Breadcrumb = undefined;
		vi.restoreAllMocks();
	});

	it('有 to 或 href 才可点；最后一项是当前页，始终是文字', () => {
		const wrapper = mount(() => (<Breadcrumb data={createData()} />));
		const triggers = getTriggers(wrapper);
		expect(triggers.map((it: any) => it.element.tagName)).toEqual(['BUTTON', 'A', 'SPAN', 'SPAN', 'SPAN']);
		expect(triggers[3].attributes('aria-disabled')).toBe('true');
		expect(triggers[3].attributes('href')).toBeUndefined();
		expect(triggers[4].attributes('aria-current')).toBe('page');
		expect(triggers[4].attributes('title')).toBe('详情');
		expect(wrapper.findAll('.vc-breadcrumb__separator .vc-icon').length).toBe(4);
		expect(wrapper.attributes('aria-label')).toBe('面包屑');
		wrapper.unmount();
	});

	it('点击：item-click → to 钩子；preventDefault 后不跳转；修饰键交给浏览器', async () => {
		const steps: string[] = [];
		const to = vi.fn(() => {
			steps.push('to');
			return true;
		});
		VcInstance.options.Breadcrumb = { to };
		const data = [
			{ label: '甲', to: '/a', href: '/a', attrs: { 'onClick': () => steps.push('attrs'), 'data-tracking': 'a', 'href': '/b' } },
			{ label: '乙', to: '/b' },
			{ label: '丙' }
		];
		const onItemClick = vi.fn(({ index, event }: any) => {
			steps.push('item-click');
			index === 1 && event.preventDefault();
		});
		const onContextmenu = vi.fn();
		const wrapper = mount(() => (<Breadcrumb data={data} onItemClick={onItemClick} onItemContextmenu={onContextmenu} />));
		const [a, b, c] = getTriggers(wrapper);
		expect(a.attributes()).toMatchObject({ 'data-tracking': 'a', 'href': '/a' });
		const event = new MouseEvent('click', { bubbles: true, cancelable: true });
		a.element.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
		expect(steps).toEqual(['attrs', 'item-click', 'to']);
		expect(to).toHaveBeenCalledWith(expect.objectContaining({ value: '/a', item: data[0] }));
		expect(onItemClick.mock.calls[0][0].item).toBe(data[0]);

		await b.trigger('click');
		await c.trigger('click');
		expect(to).toHaveBeenCalledTimes(1);
		expect(onItemClick).toHaveBeenCalledTimes(2);

		const modified = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
		a.element.dispatchEvent(modified);
		expect(modified.defaultPrevented).toBe(false);
		expect(to).toHaveBeenCalledTimes(1);

		await a.trigger('contextmenu');
		await c.trigger('contextmenu');
		expect(onContextmenu).toHaveBeenCalledTimes(1);
		// 空格与点击走同一条路径
		await a.trigger('keydown', { key: ' ' });
		expect(to).toHaveBeenCalledTimes(2);
		wrapper.unmount();
	});

	it.each([
		[0, 6, ['1', '2', '3', '4', '5', '6']],
		[6, 6, ['1', '2', '3', '4', '5', '6']],
		[3, 6, ['1', '…', '5', '6']],
		[1, 6, ['1', '…', '6']],
		[1, 2, ['1', '2']]
	])('max 为 %i、共 %i 项', (max, count, expected) => {
		const data = Array.from({ length: count }, (_, index) => ({ label: `${index + 1}`, to: '/' }));
		const wrapper = mount(() => (<Breadcrumb data={data} max={max} />));
		expect(wrapper.findAll('.vc-breadcrumb__item').map(it => it.text())).toEqual(expected);
		wrapper.unmount();
	});

	it('收进“…”的项可以点：链接交给浏览器，键盘与 to 相同', async () => {
		const to = vi.fn();
		const onItemClick = vi.fn();
		const onContextmenu = vi.fn();
		const data = [
			{ label: '1', to },
			{ label: '2', to, attrs: { 'data-tracking': '2' } },
			{ label: '3', href: '/3', attrs: { 'data-tracking': '3', 'target': '_blank' } },
			{ label: '4' },
			{ label: '5' }
		];
		const wrapper = mount(() => (
			<Breadcrumb data={data} max={2} dropdownOptions={{ modelValue: true, portalClass: 'custom' }} onItemClick={onItemClick} onItemContextmenu={onContextmenu} />
		), { attachTo: document.body });
		await sleep(20);
		expect(document.querySelector('.vc-dropdown-wrapper.custom')).not.toBe(null);
		expect(wrapper.find('.vc-breadcrumb__dropdown').attributes('aria-label')).toBe('更多层级');
		const options = getOptions();
		expect(options.map(it => it.textContent)).toEqual(['2', '3', '4']);
		expect(options[0].dataset.tracking).toBe('2');
		const link = options[1].querySelector('a')!;
		expect(link.dataset.tracking).toBe('3');
		expect(link.getAttribute('href')).toBe('/3');
		expect(options[1].dataset.tracking).toBe(undefined);
		expect(options[2].classList).toContain('is-disabled');

		options[0].click();
		expect(to).toHaveBeenCalledTimes(1);
		expect(onItemClick.mock.calls[0][0]).toMatchObject({ index: 1 });
		expect(onItemClick.mock.calls[0][0].item).toBe(data[1]);

		// 鼠标点在链接上：不拦截
		const event = new MouseEvent('click', { bubbles: true, cancelable: true });
		link.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
		// 键盘：焦点在菜单项上，点击的是里面的链接，业务只收到一次
		const open = vi.spyOn(HTMLAnchorElement.prototype, 'click');
		onItemClick.mockClear();
		options[1].focus();
		press('Enter');
		expect(open).toHaveBeenCalledTimes(1);
		expect(onItemClick).toHaveBeenCalledTimes(1);
		options[2].click();
		expect(onItemClick).toHaveBeenCalledTimes(1);

		options[0].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
		options[2].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
		expect(onContextmenu).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});

	it('用键盘选择带 to 的项后关闭下拉', async () => {
		const to = vi.fn();
		const onVisibleChange = vi.fn();
		const data = [{ label: '1', to }, { label: '2', to }, { label: '3', to, href: '/3' }, { label: '4' }];
		const wrapper = mount(() => (<Breadcrumb data={data} max={2} dropdownOptions={{ onVisibleChange } as any} />), { attachTo: document.body });
		for (const index of [0, 1]) {
			onVisibleChange.mockClear();
			wrapper.find<HTMLElement>('.vc-breadcrumb__dropdown').element.focus();
			press('ArrowDown');
			await sleep(20);
			getOptions()[index].focus();
			press('Enter');
			await sleep(20);
			expect(to).toHaveBeenCalledTimes(index + 1);
			expect(onVisibleChange.mock.calls.map(it => it[0])).toEqual([true, false]);
		}
		wrapper.unmount();
	});

	it('children 用下拉展示，标题仍可点', async () => {
		const to = vi.fn();
		const onItemClick = vi.fn();
		const child = { label: '子', to };
		const data = [{ label: '父', to, children: [child] }, { label: '末' }];
		const wrapper = mount(() => (<Breadcrumb data={data} onItemClick={onItemClick} />), { attachTo: document.body });
		const trigger = getTriggers(wrapper)[0];
		expect(trigger.attributes('aria-haspopup')).toBe('menu');
		expect(wrapper.find('.vc-dropdown__icon').exists()).toBe(true);
		await trigger.trigger('click');
		await trigger.trigger('keydown', { key: 'ArrowDown' });
		await sleep(20);
		getOptions()[0].click();
		expect(onItemClick.mock.calls.map(([e]) => e.item)).toEqual([data[0], child]);
		expect(to).toHaveBeenCalledTimes(2);
		wrapper.unmount();
	});

	it('separator 与插槽', () => {
		const text = mount(() => (<Breadcrumb data={createData()} separator="/" />));
		expect(text.find('.vc-breadcrumb__separator').text()).toBe('/');
		text.unmount();
		const render = mount(() => (<Breadcrumb data={createData()} separator={({ index }: any) => h('i', index)} />));
		expect(render.findAll('.vc-breadcrumb__separator').map(it => it.text())).toEqual(['0', '1', '2', '3']);
		render.unmount();

		const wrapper = mount(() => (
			<Breadcrumb data={createData()} max={2}>
				{{
					icon: () => (<u class="icon" />),
					label: ({ item, active }: any) => `${item.label}-${active}`,
					separator: ({ index }: any) => `s${index}`,
					more: ({ items }: any) => `+${items.length}`
				}}
			</Breadcrumb>
		));
		expect(wrapper.text()).toBe('首页-falses0+3s3详情-true');
		expect(wrapper.findAll('.vc-breadcrumb__icon .icon').length).toBe(2);
		wrapper.unmount();

		const item = mount(() => (
			<Breadcrumb data={[{ label: '甲', icon: 'search' }]}>{{ item: ({ item: it }: any) => (<b>{it.label}</b>) }}</Breadcrumb>
		));
		expect(item.find('.vc-breadcrumb__trigger').element.innerHTML).toContain('<b>甲</b>');
		expect(item.find('.vc-icon').exists()).toBe(false);
		item.unmount();
	});
});
