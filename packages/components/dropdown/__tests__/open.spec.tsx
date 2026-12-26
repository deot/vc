// @vitest-environment jsdom

import { Dropdown, DropdownItem, DropdownMenu, MDropdownItem, Popover, Portal } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { h } from 'vue';
import { vi } from 'vitest';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));
const createEvent = (options: MouseEventInit = {}) => {
	return new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 100, clientY: 80, button: 2, ...options });
};
const getWrappers = () => [...document.querySelectorAll<HTMLElement>('.vc-dropdown-context')];
const getItems = () => [...document.querySelectorAll<HTMLElement>('.vc-dropdown-context .vc-dropdown-item')];
const press = (key: string) => {
	document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
};

describe('Dropdown.open', () => {
	afterEach(async () => {
		Portal.clearAll();
		document.body.innerHTML = '';
		vi.restoreAllMocks();
		await sleep();
	});

	it('在鼠标位置打开，阻止浏览器的右键菜单；点击后给出原对象并关闭', async () => {
		const onClick = vi.fn();
		const onClose = vi.fn();
		const event = createEvent();
		const data = [
			{ value: 'copy', label: '复制', icon: 'link', custom: 1 },
			{ value: 'del', label: () => h('b', '删除'), divider: true, class: 'custom', attrs: { 'data-tracking': 'del' } }
		];
		Dropdown.open({ event, data, onClick, onClose, portalClass: 'from-user' });
		await sleep(20);
		expect(event.defaultPrevented).toBe(true);
		const trigger = document.querySelector<HTMLElement>('.vc-dropdown')!;
		expect(trigger.style).toMatchObject({ position: 'fixed', left: '100px', top: '80px' });
		expect(trigger.getAttribute('role')).toBe('none');
		expect(trigger.tabIndex).toBe(-1);
		expect(getWrappers()[0].classList).toContain('from-user');
		const items = getItems();
		expect(items.map(it => it.textContent)).toEqual(['复制', '删除']);
		expect(items[0].querySelector('.vc-dropdown-item__prefix .vc-icon')).not.toBe(null);
		expect([...items[1].classList]).toEqual(expect.arrayContaining(['is-divider', 'custom']));
		expect(items[1].dataset.tracking).toBe('del');

		items[0].click();
		expect(onClick.mock.calls[0][0]).toMatchObject({ value: 'copy' });
		expect(onClick.mock.calls[0][0].item).toBe(data[0]);
		await sleep(300);
		expect(getWrappers().length).toBe(0);
		expect(document.querySelector('.vc-dropdown')).toBe(null);
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('attrs.onClick 先执行；preventDefault 或 closable 为 false 时不关闭；禁用的不触发', async () => {
		const steps: string[] = [];
		Dropdown.open({
			event: createEvent(),
			data: [
				{ value: 'a', label: '甲', attrs: { onClick: (e: Event) => steps.push(`attrs-${e.type}`) } },
				{ value: 'b', label: '乙', closable: false },
				{ value: 'c', label: '丙', disabled: true, attrs: { onClick: () => steps.push('disabled') } }
			],
			onClick: ({ value, event }: any) => {
				steps.push(value);
				value === 'a' && event.preventDefault();
			}
		});
		await sleep(20);
		getItems().forEach(it => it.click());
		await sleep(300);
		expect(steps).toEqual(['attrs-click', 'a', 'b']);
		expect(getWrappers().length).toBe(1);
	});

	it('content 自定义内容', async () => {
		const onClick = vi.fn();
		Dropdown.open({
			event: createEvent(),
			content: () => h(DropdownMenu, () => h(DropdownItem, { value: 'x' }, () => '自定义')),
			onClick
		});
		await sleep(20);
		expect(getItems()[0].textContent).toBe('自定义');
		getItems()[0].click();
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(onClick.mock.calls[0][0]).toMatchObject({ value: 'x' });
	});

	it('同时只有一个；destroy 主动关闭；焦点还给最初的元素', async () => {
		document.body.innerHTML = '<button id="origin"></button>';
		const origin = document.querySelector<HTMLElement>('#origin')!;
		origin.focus();
		Dropdown.open({ event: createEvent(), data: [{ value: 'a', label: '甲' }] });
		await sleep(20);
		const leaf = Dropdown.open({ event: createEvent(), data: [{ value: 'b', label: '乙' }] });
		await sleep(20);
		expect(getItems().map(it => it.textContent)).toEqual(['乙']);
		expect(document.activeElement).toBe(document.querySelector('.vc-dropdown'));
		leaf.destroy();
		expect(getWrappers().length).toBe(0);
		expect(document.activeElement).toBe(origin);
	});

	it.each([
		['Esc', () => press('Escape')],
		['点击外部', () => document.body.click()],
		['滚动', () => document.dispatchEvent(new Event('scroll'))],
		['在别处右键', () => document.body.dispatchEvent(createEvent())],
		['窗口失焦', () => window.dispatchEvent(new Event('blur'))]
	])('%s 时关闭，焦点还原', async (_, action) => {
		document.body.innerHTML = '<button id="origin"></button>';
		const origin = document.querySelector<HTMLElement>('#origin')!;
		origin.focus();
		Dropdown.open({ event: createEvent(), data: [{ value: 'a', label: '甲' }] });
		await sleep(20);
		action();
		await sleep(300);
		expect(getWrappers().length).toBe(0);
		expect(document.activeElement).toBe(origin);
	});

	it('菜单自身的滚动与右键不关闭；焦点到了别处时不还原', async () => {
		document.body.innerHTML = '<button id="origin"></button><input id="other">';
		document.querySelector<HTMLElement>('#origin')!.focus();
		Dropdown.open({ event: createEvent(), data: [{ value: 'a', label: '甲' }] });
		await sleep(20);
		const event = createEvent();
		getItems()[0].dispatchEvent(event);
		getItems()[0].dispatchEvent(new Event('scroll'));
		await sleep(300);
		expect(event.defaultPrevented).toBe(true);
		expect(getWrappers().length).toBe(1);
		const other = document.querySelector<HTMLElement>('#other')!;
		other.focus();
		other.click();
		await sleep(300);
		expect(getWrappers().length).toBe(0);
		expect(document.activeElement).toBe(other);
	});

	it('从菜单里打开的弹层视为菜单的一部分：其中的滚动、右键不关闭，焦点在其中时仍还原', async () => {
		document.body.innerHTML = '<button id="origin"></button>';
		const origin = document.querySelector<HTMLElement>('#origin')!;
		origin.focus();
		const leaf = Dropdown.open({
			event: createEvent(),
			content: () => h(Popover, { modelValue: true, trigger: 'custom', portalClass: 'nested' }, {
				default: () => '触发',
				content: () => h('button', { class: 'inner' })
			})
		});
		await sleep(50);
		const inner = document.querySelector<HTMLElement>('.nested .inner')!;
		inner.dispatchEvent(new Event('scroll'));
		inner.dispatchEvent(createEvent());
		await sleep(300);
		expect(getWrappers().length).toBe(1);
		inner.focus();
		expect(document.activeElement).toBe(inner);
		leaf.destroy();
		expect(document.activeElement).toBe(origin);
	});

	it('没有坐标时在目标元素下方打开，聚焦第一项；方向键移动，Enter 触发', async () => {
		document.body.innerHTML = '<button id="origin"></button>';
		const origin = document.querySelector<HTMLElement>('#origin')!;
		origin.getBoundingClientRect = () => ({ left: 30, bottom: 60 }) as DOMRect;
		const onClick = vi.fn();
		origin.addEventListener('contextmenu', event => Dropdown.open({
			event,
			data: [{ value: 'a', label: '甲', disabled: true }, { value: 'b', label: '乙' }, { value: 'c', label: '丙' }],
			onClick
		}));
		origin.dispatchEvent(createEvent({ clientX: 0, clientY: 0, button: 0 }));
		await sleep(20);
		expect(document.querySelector<HTMLElement>('.vc-dropdown')!.style).toMatchObject({ left: '30px', top: '60px' });
		expect(document.activeElement).toBe(getItems()[1]);
		press('ArrowDown');
		press('Enter');
		expect(onClick.mock.calls[0][0]).toMatchObject({ value: 'c' });
	});

	it('DropdownItem 的 icon：与默认插槽并存；内容里的链接阻止默认行为时仍关闭', async () => {
		const wrapper = mount(() => (
			<Dropdown modelValue>
				{{
					default: () => (<i />),
					content: () => (
						<DropdownItem icon="edit" value="a"><a class="link" onClick={(e: Event) => e.preventDefault()}>链接</a></DropdownItem>
					)
				}}
			</Dropdown>
		), { attachTo: document.body });
		await sleep(20);
		const item = document.querySelector<HTMLElement>('.vc-dropdown-item')!;
		expect(item.querySelector('.vc-dropdown-item__prefix')).not.toBe(null);
		item.querySelector<HTMLElement>('.link')!.click();
		await sleep(20);
		expect(document.querySelector<HTMLElement>('.vc-dropdown-wrapper')!.style.display).toBe('none');
		expect(MDropdownItem.props).toHaveProperty('icon');
		wrapper.unmount();
	});
});
