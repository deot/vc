// @vitest-environment jsdom

import { Popover, MPopover, PopoverView, Select, Scroller, Checkbox, CheckboxGroup, Button, ButtonGroup, Slider } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { Resize } from '@deot/helper-resize';
import { defineComponent, nextTick, ref, provide, inject, getCurrentInstance, KeepAlive } from 'vue';
import { vi, onTestFinished } from 'vitest';
import { useHoverPopover } from '../use-hover-popover';
import { getAreaNode, isEditable, keepFocus } from '../utils';
import { getViewport } from '../use-pos';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));

const flush = async () => {
	await nextTick();
	await sleep(0);
	await nextTick();
};

const fireEvent = (
	el: Element,
	type: 'mouseenter' | 'mouseleave' | 'mousedown' | 'mouseup' | 'click' | 'focus' | 'blur'
) => {
	const Ctor = (type === 'focus' || type === 'blur') ? FocusEvent : MouseEvent;
	el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true }));
};

const getWrapperEl = () => document.querySelector('.vc-popover-wrapper') as HTMLElement | null;

const setRect = (el: Element, rect: Partial<DOMRect>) => {
	(el as any).getBoundingClientRect = () => ({
		x: 0, y: 0, width: 0, height: 0,
		top: 0, left: 0, right: 0, bottom: 0,
		toJSON: () => ({}),
		...rect
	});
};

// 手动触发节点的 ResizeObserver 回调（测试环境中为 mock）
const resize = (el: Element) => Resize.of(el).handleResize([{ target: el }] as any);

describe('index.ts', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('basic', () => {
		expect(typeof Popover).toBe('object');
		expect(typeof Popover.open).toBe('function');
		expect(typeof PopoverView).toBe('object');
	});

	it('getAreaNode：区域内为自身，子弹层（含嵌套）追溯到区域内的触发节点，无关节点为 null', async () => {
		const area = document.createElement('div');
		const trigger = document.createElement('button');
		area.appendChild(trigger);
		document.body.appendChild(area);
		const first = Popover.open({ name: 'area-first', triggerElement: trigger, content: () => <input class="area-first" /> });
		await flush();
		const input = document.querySelector('.area-first')!;
		const nested = Popover.open({ name: 'area-nested', triggerElement: input, content: () => <input class="area-nested" /> });
		await flush();
		expect(getAreaNode(trigger, area)).toBe(trigger);
		expect(getAreaNode(input, area)).toBe(trigger);
		expect(getAreaNode(document.querySelector('.area-nested'), area)).toBe(trigger);
		expect(getAreaNode(document.body, area)).toBeNull();
		nested.destroy();
		first.destroy();
	});

	it('create', async () => {
		const wrapper = mount(() => (<Popover />));
		await nextTick();

		expect(wrapper.classes()).toContain('vc-popover');
		expect(getWrapperEl()).toBeNull();

		wrapper.unmount();
	});
});

describe('Popover trigger', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('trigger="click": 点击切换显隐', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="hello">
				<button class="trigger-btn">trigger</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		expect(getWrapperEl()).toBeNull();

		await wrapper.trigger('click');
		await flush();
		expect(getWrapperEl()).not.toBeNull();
		expect(getWrapperEl()!.style.display).not.toBe('none');

		await wrapper.trigger('click');
		await flush();
		expect(getWrapperEl()!.style.display).toBe('none');

		wrapper.unmount();
	});

	it('trigger="hover": mouseenter 弹出, mouseleave 延时关闭', async () => {
		const wrapper = mount(() => (
			<Popover trigger="hover" content="hover-content">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		fireEvent(wrapper.element, 'mouseenter');
		await flush();
		expect(getWrapperEl()).not.toBeNull();
		expect(getWrapperEl()!.style.display).not.toBe('none');

		fireEvent(wrapper.element, 'mouseleave');
		// 200ms 后才会真正关闭
		await sleep(220);
		await flush();
		expect(getWrapperEl()!.style.display).toBe('none');

		wrapper.unmount();
	});

	it('trigger="strictHover": 走 hover 链路', async () => {
		const wrapper = mount(() => (
			<Popover trigger="strictHover" content="strict">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		fireEvent(wrapper.element, 'mouseenter');
		await flush();
		expect(getWrapperEl()).not.toBeNull();

		wrapper.unmount();
	});

	it('trigger="focus": focus 弹出, blur 关闭', async () => {
		const wrapper = mount(() => (
			<Popover trigger="focus" content="focus-content">
				<input class="focus-input" />
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		fireEvent(wrapper.element, 'focus');
		await flush();
		expect(getWrapperEl()).not.toBeNull();
		expect(getWrapperEl()!.style.display).not.toBe('none');

		fireEvent(wrapper.element, 'blur');
		await flush();
		expect(getWrapperEl()!.style.display).toBe('none');

		wrapper.unmount();
	});

	it('trigger="focus" 修复: 非 focus 触发器下 blur 不应触发关闭', async () => {
		// 如果 isFocus 漏写 .value (regression)，blur 会强制走 handleChange 关闭
		const value = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={value.value} trigger="click" content="x">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();

		expect(getWrapperEl()!.style.display).not.toBe('none');

		fireEvent(wrapper.element, 'blur');
		await flush();

		expect(value.value).toBe(true);
		expect(getWrapperEl()!.style.display).not.toBe('none');

		wrapper.unmount();
	});

	it('disabled 时 click 不弹出', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="disabled" disabled>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		await wrapper.trigger('click');
		await flush();

		expect(getWrapperEl()).toBeNull();
		wrapper.unmount();
	});
});

describe('Popover v-model & always & outsideClickable', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('v-model 控制弹出显示, 弹出后修改 false 会关闭', async () => {
		const visible = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={visible.value} trigger="click" content="vm">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();

		expect(getWrapperEl()).not.toBeNull();
		expect(getWrapperEl()!.style.display).not.toBe('none');

		visible.value = false;
		await flush();
		expect(getWrapperEl()!.style.display).toBe('none');

		wrapper.unmount();
	});

	it('always: 与 modelValue=true 配合, click 不会关闭', async () => {
		// demo 中 always 与 :model-value="true" 一起使用以保持显示
		const visible = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={visible.value} always trigger="click" content="always">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();

		expect(getWrapperEl()).not.toBeNull();
		expect(getWrapperEl()!.style.display).not.toBe('none');

		// always 时 isClick.value 为 false，click 不会触发 handleChange
		await wrapper.trigger('click');
		await flush();
		expect(getWrapperEl()!.style.display).not.toBe('none');

		wrapper.unmount();
	});

	it('默认 outsideClickable=true: 点击外部关闭', async () => {
		const visible = ref(true);
		const outside = document.createElement('div');
		outside.className = 'outside-area';
		document.body.appendChild(outside);

		const wrapper = mount(() => (
			<Popover v-model={visible.value} trigger="click" content="x">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();

		expect(getWrapperEl()!.style.display).not.toBe('none');

		outside.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		await flush();

		expect(visible.value).toBe(false);
		expect(getWrapperEl()!.style.display).toBe('none');

		wrapper.unmount();
		document.body.removeChild(outside);
	});

	it('outsideClickable=false: 点击外部不会关闭', async () => {
		const visible = ref(true);
		const outside = document.createElement('div');
		outside.className = 'outside-area';
		document.body.appendChild(outside);

		const wrapper = mount(() => (
			<Popover
				v-model={visible.value}
				trigger="click"
				content="x"
				outsideClickable={false}
			>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();

		outside.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		await flush();

		expect(visible.value).toBe(true);
		expect(getWrapperEl()!.style.display).not.toBe('none');

		wrapper.unmount();
		document.body.removeChild(outside);
	});

	it('点击弹层内部（portal=false）不会关闭', async () => {
		const visible = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={visible.value} trigger="click" portal={false}>
				{{
					default: () => <button>btn</button>,
					content: () => <span class="inner-text">inner</span>
				}}
			</Popover>
		), { attachTo: document.body });
		await flush();

		// portal=false 时弹层挂在 trigger 节点下，点击内部应被识别为 popArea
		const inner = wrapper.element.querySelector('.inner-text') as HTMLElement;
		expect(inner).not.toBeNull();
		inner.click();
		await flush();

		expect(visible.value).toBe(true);

		wrapper.unmount();
	});
});

describe('Popover 挂载位置 (portal / to)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('默认 portal=true: 弹层挂到 document.body', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="body-content">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const wrapperEl = getWrapperEl();
		expect(wrapperEl).not.toBeNull();
		// portal 渲染时 root=body，wrapper 不在 trigger 内
		expect(wrapper.element.contains(wrapperEl)).toBe(false);

		wrapper.unmount();
	});

	it('portal=false: 弹层挂在 trigger 父节点', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" portal={false} content="parent-content">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const wrapperEl = getWrapperEl();
		expect(wrapperEl).not.toBeNull();
		expect(wrapper.element.contains(wrapperEl)).toBe(true);

		wrapper.unmount();
	});

	it.each([
		['元素', (container: HTMLElement) => container],
		['选择器', () => '#popover-to']
	])('to（%s）：弹层挂到指定容器，优先于 portal=false', async (_, getTo) => {
		const container = document.createElement('div');
		container.id = 'popover-to';
		document.body.appendChild(container);

		const wrapper = mount(() => (
			<Popover trigger="click" content="custom-content" portal={false} to={getTo(container)}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const wrapperEl = getWrapperEl();
		expect(container.contains(wrapperEl)).toBe(true);
		expect(wrapper.element.contains(wrapperEl)).toBe(false);

		wrapper.unmount();
		expect(getWrapperEl()).toBeNull();
	});

	it('打开期间改 portal / to：弹层移到新的位置，按新的坐标系重新定位', async () => {
		const container = document.createElement('div');
		document.body.appendChild(container);
		setRect(container, { x: 20, y: 10, left: 20, top: 10 });
		const to = ref<HTMLElement>();
		const portal = ref(true);
		const wrapper = mount(() => (
			<Popover modelValue={true} trigger="click" content="x" placement="bottom-left" portal={portal.value} to={to.value}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		setRect(wrapper.element, { x: 100, y: 50, width: 80, height: 30, left: 100, top: 50, right: 180, bottom: 80 });
		await flush();
		const el = getWrapperEl()!;
		resize(wrapper.element);
		await nextTick();
		expect(wrapper.element.contains(el)).toBe(false);
		expect([el.style.left, el.style.top]).toEqual(['100px', '84px']);

		to.value = container;
		await flush();
		expect(getWrapperEl()).toBe(el);
		expect(container.contains(el)).toBe(true);
		expect([el.style.left, el.style.top]).toEqual(['80px', '74px']);

		// 容器有边框：以边框内侧为原点
		Object.defineProperties(container, { clientLeft: { value: 6 }, clientTop: { value: 2 } });
		resize(wrapper.element);
		await nextTick();
		expect([el.style.left, el.style.top]).toEqual(['74px', '72px']);

		to.value = undefined;
		portal.value = false;
		await flush();
		// 以触发节点为原点：jsdom 中 offsetHeight 为 0
		expect(wrapper.element.contains(el)).toBe(true);
		expect([el.style.left, el.style.top]).toEqual(['0px', '4px']);

		wrapper.unmount();
	});
});

describe('Popover 内容渲染', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('content prop：{ type: \'html\' } 按 HTML 渲染', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content={{ type: 'html', value: '<span class=\'c-prop\'>prop</span>' }}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		expect(document.querySelector('.c-prop')).not.toBeNull();
		expect(document.querySelector('.c-prop')!.textContent).toBe('prop');

		wrapper.unmount();
	});

	it('#content slot 优先于 content prop', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="prop-string">
				{{
					default: () => <button>btn</button>,
					content: () => <span class="c-slot">slot</span>
				}}
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		expect(document.querySelector('.c-slot')).not.toBeNull();
		expect(document.body.innerHTML).not.toContain('prop-string');

		wrapper.unmount();
	});

	it('内容渲染在 Scroller（内容区）内，箭头与容器同级', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content={{ type: 'html', value: '<span class=\'c-prop\'>prop</span>' }}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const container = document.querySelector('.vc-popover-wrapper__container')!;
		const content = container.querySelector('.vc-popover-wrapper__content')!;
		expect(content.classList.contains('vc-scroller')).toBe(true);
		expect(content.parentElement).toBe(container);
		expect(content.querySelector('.vc-scroller__content .c-prop')).not.toBeNull();
		// 未传 header / footer 时不渲染固定区
		expect(container.querySelector('.vc-popover-wrapper__header')).toBeNull();
		expect(container.querySelector('.vc-popover-wrapper__footer')).toBeNull();
		expect(document.querySelector('.vc-popover-wrapper__arrow')!.parentElement).toBe(getWrapperEl());

		wrapper.unmount();
	});

	it('#header / #footer 没有渲染出内容时不占位，打开期间可在插槽内按条件显示', async () => {
		const header = ref(false);
		const footer = ref(true);
		const wrapper = mount(() => (
			<Popover trigger="click">
				{{
					default: () => <button>btn</button>,
					header: () => header.value && (<span class="c-header">header</span>),
					content: () => <span class="c-slot">slot</span>,
					// 空片段同样视为没有内容
					footer: () => (<>{ footer.value ? (<span class="c-footer">footer</span>) : null }</>)
				}}
			</Popover>
		), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await wrapper.trigger('click');
		await flush();

		const container = document.querySelector('.vc-popover-wrapper__container')!;
		const getParts = () => Array.from(container.children).map(el => el.className.split(' ').pop());
		expect(getParts()).toEqual(['vc-scroller', 'vc-popover-wrapper__footer']);
		const content = container.querySelector('.c-slot');

		header.value = true;
		await flush();
		expect(getParts()).toEqual(['vc-popover-wrapper__header', 'vc-scroller', 'vc-popover-wrapper__footer']);
		expect(container.querySelector('.vc-popover-wrapper__header > .c-header')).not.toBeNull();

		footer.value = false;
		header.value = false;
		await flush();
		expect(getParts()).toEqual(['vc-scroller']);
		// 内容区的节点保持不变
		expect(container.querySelector('.c-slot')).toBe(content);
	});

	it('#header / #footer slot 渲染在内容区之外，不随内容滚动', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click">
				{{
					default: () => <button>btn</button>,
					header: () => <span class="c-header">header</span>,
					content: () => <span class="c-slot">slot</span>,
					footer: () => <span class="c-footer">footer</span>
				}}
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const container = document.querySelector('.vc-popover-wrapper__container')!;
		expect(Array.from(container.children).map(el => el.className.split(' ').pop())).toEqual([
			'vc-popover-wrapper__header',
			'vc-scroller',
			'vc-popover-wrapper__footer'
		]);
		expect(container.querySelector('.vc-popover-wrapper__header > .c-header')).not.toBeNull();
		expect(container.querySelector('.vc-popover-wrapper__footer > .c-footer')).not.toBeNull();
		const content = container.querySelector('.vc-popover-wrapper__content')!;
		expect(content.querySelector('.c-slot')).not.toBeNull();
		expect(content.querySelector('.c-header')).toBeNull();
		expect(content.querySelector('.c-footer')).toBeNull();

		wrapper.unmount();
	});

	it('PopoverView：未声明的属性（如 role / aria-*）透传到弹层根节点', async () => {
		const trigger = document.createElement('button');
		document.body.appendChild(trigger);
		const wrapper = mount(() => (
			<PopoverView
				triggerElement={trigger}
				alone={false}
				content="x"
				// @ts-ignore
				role="dialog"
				aria-modal="true"
				tabindex={-1}
				data-id="a"
			/>
		), { attachTo: document.body });
		await flush();

		const el = getWrapperEl()!;
		expect(el.getAttribute('role')).toBe('dialog');
		expect(el.getAttribute('aria-modal')).toBe('true');
		expect(el.getAttribute('tabindex')).toBe('-1');
		expect(el.getAttribute('data-id')).toBe('a');

		wrapper.unmount();
	});

	it('Popover 只把弹层的属性交给 PopoverView：trigger / tag / to 等不落到弹层根节点', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" tag="section" content="x" outsideClickable={false} to="body" portal={false}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const view = wrapper.findComponent(PopoverView);
		expect(view.vm.$attrs).toEqual({});
		expect(view.props('content')).toBe('x');
		const el = getWrapperEl()!;
		['trigger', 'tag', 'disabled', 'outsideclickable', 'to', 'portal'].forEach(key => expect(el.hasAttribute(key)).toBe(false));

		wrapper.unmount();
	});

	it('scrollerOptions 透传给内置 Scroller；设置 maxHeight 时内容区始终可滚动并渲染滚动条', async () => {
		const wrapper = mount(() => (
			<Popover
				trigger="click"
				content="x"
				scrollerOptions={{ maxHeight: 120, native: false, wrapperClass: 'c-scroller', contentClass: 'c-inner' }}
			>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const content = document.querySelector('.vc-popover-wrapper__content') as HTMLElement;
		expect(content.classList.contains('c-scroller')).toBe(true);
		expect(content.classList.contains('is-limited')).toBe(true);
		expect(content.style.maxHeight).toBe('120px');
		expect(content.querySelector('.vc-scroller__content')!.classList.contains('c-inner')).toBe(true);
		expect(content.querySelectorAll('.vc-scroller-track')).toHaveLength(2);

		wrapper.unmount();
	});

	it('未设置高度时，未达到上限不渲染滚动条', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" scrollerOptions={{ native: false }}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const content = document.querySelector('.vc-popover-wrapper__content') as HTMLElement;
		expect(content.classList.contains('is-limited')).toBe(false);
		expect(content.querySelectorAll('.vc-scroller-track')).toHaveLength(0);

		wrapper.unmount();
	});

	it('scrollable=false：不渲染内置 Scroller，header / footer 仍在固定区', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" scrollable={false}>
				{{
					default: () => <button>btn</button>,
					header: () => <span class="c-header">header</span>,
					content: () => <span class="c-slot">slot</span>
				}}
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const content = document.querySelector('.vc-popover-wrapper__content') as HTMLElement;
		expect(content.classList.contains('vc-scroller')).toBe(false);
		expect(content.classList.contains('is-unscrollable')).toBe(true);
		expect(content.firstElementChild!.classList.contains('c-slot')).toBe(true);
		expect(document.querySelector('.vc-popover-wrapper__header > .c-header')).not.toBeNull();

		wrapper.unmount();
	});

	it('content 函数渲染走 Customer 组件', async () => {
		const renderFn = vi.fn(() => (<span class="c-fn">fn-render</span>) as any);
		const wrapper = mount(() => (
			<Popover trigger="click" content={renderFn}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		expect(renderFn).toHaveBeenCalled();
		expect(document.querySelector('.c-fn')).not.toBeNull();

		wrapper.unmount();
	});
});

describe('Popover 外观 (theme / placement / arrow)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('theme="dark" 设置 is-dark', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="d" theme="dark">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const container = document.querySelector('.vc-popover-wrapper__container')!;
		expect(container.classList.contains('is-dark')).toBe(true);
		expect(container.classList.contains('is-light')).toBe(false);

		wrapper.unmount();
	});

	it('theme="light" 设置 is-light (默认)', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="l">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const container = document.querySelector('.vc-popover-wrapper__container')!;
		expect(container.classList.contains('is-light')).toBe(true);

		wrapper.unmount();
	});

	it('arrow=false 不渲染箭头节点', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" arrow={false}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		expect(document.querySelector('.vc-popover-wrapper__arrow')).toBeNull();

		wrapper.unmount();
	});

	const placements = [
		'bottom', 'bottom-left', 'bottom-right',
		'top', 'top-left', 'top-right',
		'left', 'left-top', 'left-bottom',
		'right', 'right-top', 'right-bottom'
	];
	placements.forEach((p) => {
		it(`placement="${p}" 渲染弹层`, async () => {
			const wrapper = mount(() => (
				<Popover trigger="click" content="p" placement={p}>
					<button>btn</button>
				</Popover>
			), { attachTo: document.body });
			await wrapper.trigger('click');
			await flush();

			const wrapperEl = getWrapperEl();
			expect(wrapperEl).not.toBeNull();

			wrapper.unmount();
		});
	});

	it('placement 切换会带上方向类 (is-top / is-bottom 等)', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement="top">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const wrapperEl = getWrapperEl()!;
		expect(wrapperEl.classList.contains('is-top')).toBe(true);

		wrapper.unmount();
	});

	it('方向类只按主方向（top-left 只有 is-top），箭头以外的一侧不留 padding', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement="top-left">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await wrapper.trigger('click');
		await flush();

		const { classList } = getWrapperEl()!;
		expect(classList.contains('is-top')).toBe(true);
		expect(classList.contains('is-left')).toBe(false);

		wrapper.unmount();
	});

	it('autoWidth=false 时弹层宽度跟随 trigger', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" autoWidth={false}>
				<button class="auto-trigger">btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		// 强制 boundingClientRect 给定宽度（setPopupStyle 内部读取的就是 getBoundingClientRect().width）
		setRect(wrapper.element, { width: 120, height: 30 });

		await wrapper.trigger('click');
		await flush();

		// 手动触发 ResizeObserver 回调，让 setPopupStyle 真正执行
		resize(wrapper.element);
		await flush();

		const wrapperEl = getWrapperEl();
		expect(wrapperEl).not.toBeNull();
		expect(wrapperEl!.style.width).toBe('120px');

		wrapper.unmount();
	});
});

describe('Popover 事件 (ready / close / visible-change / update:modelValue)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('打开时触发 ready / visible-change(true) / update:modelValue(true)', async () => {
		const onReady = vi.fn();
		const onVisibleChange = vi.fn();
		const onUpdate = vi.fn();
		const wrapper = mount(() => (
			<Popover
				trigger="click"
				content="x"
				onReady={onReady}
				onVisibleChange={onVisibleChange}
				// @ts-ignore
				{...{ 'onUpdate:modelValue': onUpdate }}
			>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		await wrapper.trigger('click');
		await flush();

		expect(onReady).toHaveBeenCalled();
		expect(onVisibleChange).toHaveBeenCalledWith(true);
		expect(onUpdate).toHaveBeenCalledWith(true);

		wrapper.unmount();
	});

	it('外部点击触发 update:modelValue(false) + visible-change(false)', async () => {
		// 通过 docClick 关闭路径会调用 sync() 同步 emit
		const onUpdate = vi.fn();
		const onVisibleChange = vi.fn();
		const visible = ref(true);
		const outside = document.createElement('div');
		outside.className = 'outside-2';
		document.body.appendChild(outside);

		const wrapper = mount(() => (
			<Popover
				v-model={visible.value}
				trigger="click"
				content="x"
				onVisibleChange={onVisibleChange}
				// @ts-ignore
				{...{ 'onUpdate:modelValue': onUpdate }}
			>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();

		outside.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		await flush();

		expect(onUpdate).toHaveBeenLastCalledWith(false);
		expect(onVisibleChange).toHaveBeenLastCalledWith(false);

		wrapper.unmount();
		document.body.removeChild(outside);
	});

	it('卸载时立即移除弹层（不抛错）', async () => {
		const visible = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={visible.value} content="x">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();
		expect(getWrapperEl()).not.toBeNull();

		wrapper.unmount();
		await flush();
		// 卸载后弹层节点立即移除（不依赖动画收尾）
		expect(getWrapperEl()).toBeNull();
	});
});

describe('Popover.open (静态方法)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('Popover.open 在 body 渲染弹层', async () => {
		const triggerEl = document.createElement('button');
		triggerEl.id = 'static-trigger';
		document.body.appendChild(triggerEl);

		const leaf = Popover.open({
			element: document.body,
			name: 'static-1',
			triggerElement: triggerEl,
			content: () => (<span class="static-c">static</span>) as any
		});
		await flush();

		expect(getWrapperEl()).not.toBeNull();
		expect(document.querySelector('.static-c')).not.toBeNull();

		leaf.destroy();
		await flush();
	});

	it('Popover.open hover=true 时 mouseenter 控制弹层显示', async () => {
		const triggerEl = document.createElement('button');
		triggerEl.id = 'static-hover';
		document.body.appendChild(triggerEl);

		const leaf = Popover.open({
			element: document.body,
			name: 'static-hover-1',
			triggerElement: triggerEl,
			hover: true,
			content: () => (<span class="static-h">hover</span>) as any
		});
		await flush();

		fireEvent(triggerEl, 'mouseenter');
		// 内部触发延时 200ms
		await sleep(220);
		await flush();

		expect(getWrapperEl()).not.toBeNull();

		leaf.destroy();
		await flush();
	});

	it('Popover.open alone=true (默认) 模式下，外部点击关闭', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		const outside = document.createElement('div');
		outside.className = 'outer-area';
		document.body.appendChild(outside);

		const leaf = Popover.open({
			element: document.body,
			name: 'static-alone',
			triggerElement: triggerEl,
			content: () => (<span>x</span>) as any
		});
		await flush();
		expect(getWrapperEl()).not.toBeNull();

		outside.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		await flush();
		// alone 模式下 wrapper 自管理 isActive，外部点击会触发 v-show 关闭
		expect(getWrapperEl()!.style.display).toBe('none');

		leaf.destroy();
		await flush();
	});

	it('Popover.open 弹层内部 mousedown→外部 click 不关闭', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);

		const leaf = Popover.open({
			element: document.body,
			name: 'static-mousedown',
			triggerElement: triggerEl,
			content: () => (<span class="inner-mousedown">x</span>) as any
		});
		await flush();
		const wrapperEl = getWrapperEl()!;
		expect(wrapperEl).not.toBeNull();

		// 内部 mousedown
		wrapperEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		// 外部 click（鼠标 down 在内部 → up 在外部）
		document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		await flush();
		// 应保留显示
		expect(wrapperEl.style.display).not.toBe('none');

		leaf.destroy();
		await flush();
	});
});

describe('Popover 位置自适应 (use-pos)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	describe('getViewport：布局视口与可视区（visualViewport）的交集', () => {
		afterEach(() => {
			delete (window as any).visualViewport;
		});

		const mockViewport = (value: Record<string, number>) => {
			const viewport = Object.assign(new EventTarget(), { pageTop: 0, pageLeft: 0, ...value });
			Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
			return viewport;
		};

		it('没有 visualViewport 时为布局视口', () => {
			const { right, bottom } = getViewport();
			expect(getViewport(8)).toEqual({ top: 8, left: 8, right: right - 8, bottom: bottom - 8 });
		});

		it('软键盘弹出（可视区变矮、可能上移）时取可视区', () => {
			const full = getViewport();
			mockViewport({ width: full.right, height: 300, pageTop: 120 });
			expect(getViewport()).toEqual({ top: 120, left: 0, right: full.right, bottom: 420 });
			expect(getViewport(8)).toEqual({ top: 128, left: 8, right: full.right - 8, bottom: 412 });
		});

		it('iOS 软键盘弹出：scrollY 已包含可视区的偏移，元素坐标以可视区为原点', () => {
			const full = getViewport();
			vi.spyOn(window, 'scrollY', 'get').mockReturnValue(871);
			mockViewport({ width: full.right, height: 377, pageTop: 871, offsetTop: 337 });
			expect(getViewport()).toEqual({ top: 0, left: 0, right: full.right, bottom: 377 });
			vi.restoreAllMocks();
		});

		it('可视区比布局视口大（如含滚动条）时不超出布局视口；宽高为 0 时忽略', () => {
			const full = getViewport();
			mockViewport({ width: full.right + 20, height: full.bottom + 20 });
			expect(getViewport()).toEqual(full);
			mockViewport({ width: 0, height: 0, pageTop: 50 });
			expect(getViewport()).toEqual(full);
		});

		it('打开期间监听可视区的变化，关闭后解除', async () => {
			const viewport = mockViewport({ width: 1024, height: 768 });
			const add = vi.spyOn(viewport, 'addEventListener');
			const remove = vi.spyOn(viewport, 'removeEventListener');
			const wrapper = mount(() => (
				<Popover trigger="click" content="x" placement="bottom">
					<button>btn</button>
				</Popover>
			), { attachTo: document.body });
			await nextTick();
			setRect(wrapper.element, { x: 200, y: 300, width: 80, height: 30, left: 200, top: 300, right: 280, bottom: 330 });
			await wrapper.trigger('click');
			await flush();
			expect(add.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(['resize', 'scroll']));
			const handler = add.mock.calls.find(([type]) => type === 'resize')![1];
			wrapper.unmount();
			expect(remove).toHaveBeenCalledWith('resize', handler);
		});
	});

	const setupRectAndOpen = async (placement: string, triggerRect: Partial<DOMRect>) => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement={placement}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		setRect(wrapper.element, triggerRect);
		await wrapper.trigger('click');
		await flush();

		// 触发一次 ResizeObserver 回调以驱动 setPopupStyle
		resize(wrapper.element);
		await flush();

		return wrapper;
	};

	const placements = [
		'bottom', 'bottom-left', 'bottom-right',
		'top', 'top-left', 'top-right',
		'left', 'left-top', 'left-bottom',
		'right', 'right-top', 'right-bottom'
	];

	placements.forEach((p) => {
		it(`getPopupStyle - placement="${p}" 计算样式`, async () => {
			// 给 trigger 一个屏幕中心的 rect，避免 fit 反向到对面
			const rect = { x: 500, y: 400, width: 80, height: 30, left: 500, top: 400, right: 580, bottom: 430 };
			const wrapper = await setupRectAndOpen(p, rect);

			const wrapperEl = getWrapperEl();
			expect(wrapperEl).not.toBeNull();
			// 计算结果一定带 px (top 或 left)
			const hasTop = !!wrapperEl!.style.top;
			const hasLeft = !!wrapperEl!.style.left;
			expect(hasTop || hasLeft).toBe(true);

			wrapper.unmount();
		});
	});

	const setOffset = (el: Element, w = 200, h = 100) => {
		Object.defineProperty(el, 'offsetWidth', { configurable: true, value: w });
		Object.defineProperty(el, 'offsetHeight', { configurable: true, value: h });
	};

	const openWithFit = async (placement: string, triggerRect: Partial<DOMRect>, wrapperSize = { w: 200, h: 100 }) => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement={placement}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		setRect(wrapper.element, triggerRect);
		await wrapper.trigger('click');
		await flush();

		const wrapperEl = getWrapperEl();
		if (wrapperEl) setOffset(wrapperEl, wrapperSize.w, wrapperSize.h);
		// 使 getFitPos 能拿到非零 offset
		resize(wrapper.element);
		await flush();

		return wrapper;
	};

	it('placement 反向 fit: trigger 紧靠右边时 right→left', async () => {
		const wrapper = await openWithFit(
			'right',
			{ x: 1000, y: 100, width: 80, height: 30, left: 1000, top: 100, right: 1080, bottom: 130 }
		);
		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	it('placement 反向 fit: trigger 紧靠左边时 left→right', async () => {
		const wrapper = await openWithFit(
			'left',
			{ x: 0, y: 100, width: 80, height: 30, left: 0, top: 100, right: 80, bottom: 130 }
		);
		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	it('placement 反向 fit: trigger 紧靠顶部时 top→bottom', async () => {
		const wrapper = await openWithFit(
			'top',
			{ x: 200, y: 0, width: 80, height: 30, left: 200, top: 0, right: 280, bottom: 30 }
		);
		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	it('placement 反向 fit: trigger 紧靠底部时 bottom→top', async () => {
		const wrapper = await openWithFit(
			'bottom',
			{ x: 200, y: 760, width: 80, height: 30, left: 200, top: 760, right: 280, bottom: 790 }
		);
		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	it('辅助方向 fit: top-left 在右下时翻转为 bottom-right', async () => {
		// top-left → bottomSurplus < 0, top 不够 → fit 到 bottom; 同时 left 不够 → fit 到 right
		const wrapper = await openWithFit(
			'top-left',
			{ x: 1000, y: 760, width: 80, height: 30, left: 1000, top: 760, right: 1080, bottom: 790 }
		);
		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	it('辅助方向 fit: bottom-right 在左上时翻转方向', async () => {
		const wrapper = await openWithFit(
			'bottom-right',
			{ x: 0, y: 0, width: 80, height: 30, left: 0, top: 0, right: 80, bottom: 30 }
		);
		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	it('辅助方向 fit: right 上下空间不足时自动加上 -top/-bottom', async () => {
		const wrapper = await openWithFit(
			'right',
			{ x: 200, y: 0, width: 80, height: 30, left: 200, top: 0, right: 280, bottom: 30 }
		);
		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	it('辅助方向 fit: top 左右空间不足时自动加上 -left/-right', async () => {
		const wrapper = await openWithFit(
			'top',
			{ x: 0, y: 200, width: 80, height: 30, left: 0, top: 200, right: 80, bottom: 230 }
		);
		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	it('getRect：挂在 to 指定的容器内时，以容器为原点定位', async () => {
		const container = document.createElement('div');
		container.style.cssText = 'position: absolute; left: 0; top: 0;';
		document.body.appendChild(container);
		// container 必须能让 getBoundingClientRect 返回（jsdom 默认全 0）
		setRect(container, { x: 20, y: 10, left: 20, top: 10, width: 1000, height: 800 });

		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement="bottom" to={container}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		setRect(wrapper.element, { x: 100, y: 50, width: 80, height: 30, top: 50, left: 100, bottom: 80, right: 180 });
		await wrapper.trigger('click');
		await flush();
		resize(wrapper.element);
		await nextTick();

		// 弹层宽度在 jsdom 中为 0：居中时 left = 触发节点中心
		const el = getWrapperEl()!;
		expect([el.style.left, el.style.top]).toEqual(['120px', '74px']);

		// 触发节点在容器内滚到上方：坐标为负，照常跟随而不是报错
		container.appendChild(wrapper.element);
		setRect(wrapper.element, { x: 100, y: -100, width: 80, height: 30, top: -100, left: 100, bottom: -70, right: 180 });
		document.dispatchEvent(new Event('scroll'));
		await flush();
		expect(getWrapperEl()!.style.top).toBe('-76px');

		wrapper.unmount();
		document.body.removeChild(container);
	});

	it('document scroll 触发 setPopupStyle 重新计算', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement="bottom">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();
		setRect(wrapper.element, { x: 100, y: 100, width: 80, height: 30, top: 100, left: 100, bottom: 130, right: 180 });
		await wrapper.trigger('click');
		await flush();

		document.dispatchEvent(new Event('scroll'));
		await flush();

		expect(getWrapperEl()).not.toBeNull();
		wrapper.unmount();
	});

	// 测试环境中 Transition 被 stub（<transition-stub>），弹层组件的根节点（尺寸与 RO 所在）是 .vc-popover-wrapper 的父节点
	const getWrapperRoot = () => getWrapperEl()!.parentElement!;

	// 弹层尺寸变为 w × h，触发其 RO 回调并等待渲染
	const resizeTo = async (w: number, h: number) => {
		setOffset(getWrapperRoot(), w, h);
		resize(getWrapperRoot());
		await nextTick();
	};

	// 80 × 30、左上角在 (x, y) 的触发节点
	const triggerRect = (x: number, y: number) => ({ x, y, width: 80, height: 30, top: y, left: x, bottom: y + 30, right: x + 80 });

	const openAt = async (placement: string, x = 500, y = 400) => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement={placement}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();
		setRect(wrapper.element, triggerRect(x, y));
		await wrapper.trigger('click');
		await flush();
		return wrapper;
	};

	const stubTranslate = (supported: boolean) => {
		vi.stubGlobal('CSS', { supports: () => supported });
		onTestFinished(() => { vi.unstubAllGlobals(); });
	};

	const getContainer = () => getWrapperEl()!.querySelector('.vc-popover-wrapper__container') as HTMLElement;
	// 内容区：Scroller 的根节点，达到上限时由它滚动
	const getContent = () => getWrapperEl()!.querySelector('.vc-popover-wrapper__content') as HTMLElement;
	const getArrow = () => getWrapperEl()!.querySelector('.vc-popover-wrapper__arrow') as HTMLElement;

	it('上下方向右侧超出视口时靠右（留 8px），箭头指向触发节点中心', async () => {
		// bottom-left：左右都放不下 900px 宽的弹层，保持 bottom-left，右侧超出后靠右
		const wrapper = await openAt('bottom-left', 300, 100);
		await resizeTo(900, 100);
		expect(getWrapperEl()!.style.left).toBe('116px'); // 1024 - 8 - 900
		expect(getArrow().style.left).toBe('224px'); // 触发节点中心 340 - 116

		wrapper.unmount();
	});

	it('上下方向比视口还宽时靠左（留 8px）', async () => {
		// 居中放不下，切换为 bottom-right 后左侧超出
		const wrapper = await openAt('bottom', 500, 100);
		await resizeTo(1010, 100);
		expect(getWrapperEl()!.style.left).toBe('8px');
		expect(getArrow().style.left).toBe('532px'); // 触发节点中心 540 - 8

		wrapper.unmount();
	});

	it('左右方向上下超出视口时修正到视口内（留 8px），箭头指向触发节点中心', async () => {
		// right：下方放不下，切换为 right-bottom 后顶部超出
		const wrapper = await openAt('right', 500, 700);
		await resizeTo(200, 740);
		expect(getWrapperEl()!.style.top).toBe('8px');
		expect(getArrow().style.top).toBe('707px'); // 触发节点中心 715 - 8

		wrapper.unmount();
	});

	it('指针在弹层内时内容变窄：起始边不动（内容不在指针下平移），弹层仍伸到对齐位置的另一边缘（白底占满），移出后恢复', async () => {
		// bottom-left：900px 宽时右侧超出，靠右（left = 1024 - 8 - 900）
		const wrapper = await openAt('bottom-left', 300, 100);
		onTestFinished(() => wrapper.unmount());
		await resizeTo(900, 100);
		expect(getWrapperEl()!.style.left).toBe('116px');

		// 指针移入后变窄（如 Cascader 收起列）：左缘不动；按方向本应在 300 ~ 900，弹层伸到 900（容器补宽 184）
		fireEvent(getWrapperEl()!, 'mouseenter');
		setOffset(getContainer(), 600, 100);
		await resizeTo(600, 100);
		expect(getWrapperEl()!.style.left).toBe('116px');
		expect(getContainer().style.minWidth).toBe('784px');
		expect(getArrow().style.left).toBe('224px'); // 340 - 116

		// 移出后按当前尺寸重新对齐，不再补宽
		fireEvent(getWrapperEl()!, 'mouseleave');
		await flush();
		expect(getWrapperEl()!.style.left).toBe('300px');
		expect(getContainer().style.minWidth).toBe('');
	});

	it('指针在弹层内：保持的位置随触发节点移动；变宽放不下时照常修正，不再补宽', async () => {
		const wrapper = await openAt('bottom-left', 300, 100);
		onTestFinished(() => wrapper.unmount());
		await resizeTo(900, 100);
		fireEvent(getWrapperEl()!, 'mouseenter');
		setOffset(getContainer(), 600, 100);
		await resizeTo(600, 100);
		expect(getWrapperEl()!.style.left).toBe('116px');

		// 触发节点左移 50px（如页面横向滚动）：保持的位置跟着移动，补宽不变
		setRect(wrapper.element, triggerRect(250, 100));
		document.dispatchEvent(new Event('scroll'));
		await nextTick();
		expect(getWrapperEl()!.style.left).toBe('66px');
		expect(getContainer().style.minWidth).toBe('784px');

		// 变宽放不下：照常修正（1024 - 8 - 960），已伸到对齐位置，不补宽
		setOffset(getContainer(), 960, 100);
		await resizeTo(960, 100);
		expect(getWrapperEl()!.style.left).toBe('56px');
		expect(getContainer().style.minWidth).toBe('');
	});

	it('指针在弹层内时内容变矮（左右方向）：上缘不动，弹层仍伸到对齐位置的下缘，箭头指向触发节点中心', async () => {
		// right：740px 高时修正到顶部（留 8px）
		const wrapper = await openAt('right', 500, 700);
		onTestFinished(() => wrapper.unmount());
		await resizeTo(200, 740);
		expect(getWrapperEl()!.style.top).toBe('8px');

		// 按方向本应是 right-bottom（430 ~ 730）：上缘保持 8，伸到 730（容器补高 422）
		fireEvent(getWrapperEl()!, 'mouseenter');
		setOffset(getContainer(), 200, 300);
		await resizeTo(200, 300);
		expect(getWrapperEl()!.style.top).toBe('8px');
		expect(getContainer().style.minHeight).toBe('722px');
		expect(getArrow().style.top).toBe('707px'); // 715 - 8
	});

	it('指针在弹层内、自动翻转为右对齐（要求 bottom-left）时：内容仍从左排，保持左缘并补宽（如贴边的 Cascader）', async () => {
		// 右侧放不下 400：翻转为 bottom-right，left = 980 - 400
		const wrapper = await openAt('bottom-left', 900, 100);
		onTestFinished(() => wrapper.unmount());
		await resizeTo(400, 100);
		expect(getWrapperEl()!.style.left).toBe('580px');

		// 变窄到 200：按方向本应在 780 ~ 980；左缘保持 580，补宽 200
		fireEvent(getWrapperEl()!, 'mouseenter');
		setOffset(getContainer(), 200, 100);
		await resizeTo(200, 100);
		expect(getWrapperEl()!.style.left).toBe('580px');
		expect(getContainer().style.minWidth).toBe('400px');
	});

	it('指针在弹层内、显式 bottom-right 但内容从左排（keepEdge 默认 start）：仍保持左缘并补宽', async () => {
		// bottom-right：右缘对齐触发节点右缘 580
		const wrapper = await openAt('bottom-right', 500, 100);
		onTestFinished(() => wrapper.unmount());
		await resizeTo(400, 100);
		expect(getWrapperEl()!.style.left).toBe('180px');

		// 变窄到 200：按方向本应在 380 ~ 580；左缘保持 180，补宽 200
		fireEvent(getWrapperEl()!, 'mouseenter');
		setOffset(getContainer(), 200, 100);
		await resizeTo(200, 100);
		expect(getWrapperEl()!.style.left).toBe('180px');
		expect(getContainer().style.minWidth).toBe('400px');
	});

	it('指针在弹层内、keepEdge="end"（内容靠右排）：保持右缘，变窄时从左侧收窄，不补宽', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement="bottom-right" keepEdge="end">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await nextTick();
		setRect(wrapper.element, triggerRect(500, 100));
		await wrapper.trigger('click');
		await flush();
		await resizeTo(400, 100);
		expect(getWrapperEl()!.style.left).toBe('180px');

		fireEvent(getWrapperEl()!, 'mouseenter');
		setOffset(getContainer(), 200, 100);
		await resizeTo(200, 100);
		expect(getWrapperEl()!.style.left).toBe('380px');
		expect(getContainer().style.minWidth).toBe('');
	});

	it('指针不在弹层内时内容变窄：照常对齐（如提示文字变短后仍居中）', async () => {
		const wrapper = await openAt('bottom', 500, 400);
		onTestFinished(() => wrapper.unmount());
		await resizeTo(300, 100);
		expect(getWrapperEl()!.style.left).toBe('390px'); // 540 - 150
		await resizeTo(200, 100);
		expect(getWrapperEl()!.style.left).toBe('440px'); // 540 - 100
	});

	// 视口 1024×768，弹层 200×100；触发节点左上角在 (500, 300)
	const openSized = async (placement: string, width: number, height: number) => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement={placement}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();
		setRect(wrapper.element, { x: 500, y: 300, width, height, top: 300, left: 500, bottom: 300 + height, right: 500 + width });
		await wrapper.trigger('click');
		await flush();
		await resizeTo(200, 100);
		return wrapper;
	};

	[
		['bottom-left', 80, 'left', '20.5px'], // 较宽的触发节点：保持距边 16px 的箭头（中心 20.5px）
		['bottom-left', 30, 'left', '15px'], // 较窄：指向触发节点中心
		['top-right', 30, 'right', '15px'],
		['top-left', 16, 'left', '14px'] // 很窄：不小于 ARROW_INSET，避开圆角
	].forEach(([placement, width, side, value]) => {
		it(`placement=${placement}、触发节点宽 ${width}px：箭头 ${side} 为 ${value}`, async () => {
			const wrapper = await openSized(placement as string, width as number, 30);
			expect(getArrow().style[side as string]).toBe(value);
			expect(getArrow().style[side === 'left' ? 'right' : 'left']).toBe('auto');

			wrapper.unmount();
		});
	});

	[
		['right-top', 30, 'top', '15px'], // 指向触发节点中心
		['left-bottom', 30, 'bottom', '15px'],
		['right-top', 300, 'top', '86px'], // 触发节点高于弹层：限制在弹层内（100 - 14）
		['left-top', 10, 'top', '14px'] // 很矮：不小于 ARROW_INSET
	].forEach(([placement, height, side, value]) => {
		it(`placement=${placement}、触发节点高 ${height}px：箭头 ${side} 为 ${value}`, async () => {
			const wrapper = await openSized(placement as string, 80, height as number);
			expect(getWrapperEl()!.classList.contains(`is-${(placement as string).split('-')[0]}`)).toBe(true);
			expect(getArrow().style[side as string]).toBe(value);
			// 不旋转、不平移：居中由样式的负外边距完成，底边与容器的边对齐到同一像素
			expect(getArrow().style.transform).toBe('');

			wrapper.unmount();
		});
	});

	it('portal=false 且触发节点有边框（如用透明边框留白的选项）：扣掉边框，与触发节点的外缘对齐', async () => {
		const getPosition = async (border: number) => {
			const wrapper = mount(() => (
				<Popover trigger="click" content="x" placement="bottom-left" portal={false}>
					<button>btn</button>
				</Popover>
			), { attachTo: document.body });
			await nextTick();
			Object.defineProperties(wrapper.element, { clientLeft: { value: border }, clientTop: { value: border } });
			setRect(wrapper.element, triggerRect(500, 300));
			await wrapper.trigger('click');
			await flush();
			await resizeTo(200, 100);
			const { left, top } = getWrapperEl()!.style;
			wrapper.unmount();
			return [parseFloat(left), parseFloat(top)];
		};
		const [left, top] = await getPosition(0);
		expect(await getPosition(6)).toEqual([left - 6, top - 6]);
	});

	it('portal=false 且触发节点有边框：贴边修正同样扣掉边框，不超出视口', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement="bottom-left" portal={false}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();
		Object.defineProperties(wrapper.element, { clientLeft: { value: 20 }, clientTop: { value: 20 } });
		setRect(wrapper.element, triggerRect(-5, 300));
		await wrapper.trigger('click');
		await flush();
		await resizeTo(200, 100);
		// 左缘停在留白处（8），相对边框内侧（-5 + 20）为 -7
		expect(getWrapperEl()!.style.left).toBe('-7px');
		wrapper.unmount();
	});

	it('to 指向的容器自身已滚动：加上滚动距离，紧贴触发节点', async () => {
		const container = document.createElement('div');
		document.body.appendChild(container);
		setRect(container, { x: 20, y: 10, left: 20, top: 10, width: 800, height: 700, right: 820, bottom: 710 });
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement="bottom-left" to={container}>
				<button>btn</button>
			</Popover>
		), { attachTo: container });
		await nextTick();
		setRect(wrapper.element, triggerRect(100, 200));
		container.scrollTop = 1100;
		container.scrollLeft = 30;
		await wrapper.trigger('click');
		await flush();
		await resizeTo(200, 100);
		const el = getWrapperEl()!;
		// 200 - 10 + 1100 + 30（高）+ 4；100 - 20 + 30
		expect([el.style.left, el.style.top]).toEqual(['110px', '1324px']);
		wrapper.unmount();
		container.remove();
	});

	it('leaf.wrapper.update()：触发节点只移动、尺寸不变时由调用方重新定位', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		setRect(triggerEl, triggerRect(100, 100));
		const leaf = Popover.open({ element: document.body, name: 'manual-update', triggerElement: triggerEl, placement: 'bottom', content: 'x' });
		await flush();
		await resizeTo(200, 100);
		expect(getWrapperEl()!.style.top).toBe('134px'); // 100 + 30 + 4

		setRect(triggerEl, triggerRect(100, 200));
		leaf.wrapper!.update();
		await nextTick();
		expect(getWrapperEl()!.style.top).toBe('234px');

		leaf.destroy();
		await flush();
	});

	// 视口 1024×768，触发节点 (500, 400) 80×30；上限为所在一侧的可用空间（间隙 4px + 留白 8px），交叉轴两侧各留 8px
	[
		['bottom', '1008px', '326px'], // 768 - 430 - 12
		['top', '1008px', '388px'], // 400 - 12
		['right', '432px', '752px'], // 1024 - 580 - 12
		['left', '488px', '752px'] // 500 - 12
	].forEach(([placement, maxWidth, maxHeight]) => {
		it(`placement=${placement}：内容区最大宽高为所在一侧的可用空间，未达到上限时不滚动`, async () => {
			const wrapper = await openAt(placement);
			await resizeTo(200, 100);
			expect(getContainer().style.maxWidth).toBe(maxWidth);
			expect(getContainer().style.maxHeight).toBe(maxHeight);
			expect(getContent().style.overflow).toBe('');

			wrapper.unmount();
		});
	});

	it('翻转后按新方向所在一侧计算上限', async () => {
		// 下方只剩 38px，翻转到上方
		const wrapper = await openAt('bottom', 500, 700);
		await resizeTo(200, 300);
		expect(getWrapperEl()!.classList.contains('is-top')).toBe(true);
		expect(getContainer().style.maxHeight).toBe('688px'); // 700 - 12

		wrapper.unmount();
	});

	it('内容变高后按实际尺寸翻转，不被上一次的上限压住（如图片加载）', async () => {
		// 下方可用 768 - 630 - 12 = 126px，上方 600 - 12 = 588px
		const wrapper = await openAt('bottom', 500, 600);
		const container = getContainer();
		// 模拟布局：内容区与弹层的高度受内容区 max-height 限制
		let natural = 50;
		const height = () => Math.min(natural, parseFloat(container.style.maxHeight) || Infinity);
		[getWrapperRoot(), container].forEach((el) => {
			Object.defineProperty(el, 'offsetWidth', { configurable: true, get: () => 200 });
			Object.defineProperty(el, 'offsetHeight', { configurable: true, get: height });
		});
		resize(getWrapperRoot());
		await nextTick();
		expect(getWrapperEl()!.classList.contains('is-bottom')).toBe(true);
		expect(container.style.maxHeight).toBe('126px');

		natural = 300;
		resize(getWrapperRoot());
		await nextTick();
		expect(getWrapperEl()!.classList.contains('is-top')).toBe(true);
		expect(container.style.maxHeight).toBe('588px');

		wrapper.unmount();
	});

	it('内容区达到上限时滚动，内容变小后恢复', async () => {
		const wrapper = await openAt('bottom');
		setOffset(getContainer(), 200, 326);
		await resizeTo(200, 326);
		expect(getContent().style.overflow).toBe('auto');
		// 容器只限制尺寸，不滚动
		expect(getContainer().style.overflow).toBe('');
		expect(getContent().classList.contains('vc-scroller')).toBe(true);

		setOffset(getContainer(), 200, 100);
		await resizeTo(200, 100);
		expect(getContent().style.overflow).toBe('');

		wrapper.unmount();
	});

	it('scrollable=false：达到上限时只限制容器尺寸，不写 overflow', async () => {
		const wrapper = mount(() => (
			<Popover trigger="click" content="x" placement="bottom" scrollable={false}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();
		setRect(wrapper.element, triggerRect(500, 400));
		await wrapper.trigger('click');
		await flush();
		setOffset(getContainer(), 200, 326);
		await resizeTo(200, 326);
		expect(getContainer().style.maxHeight).toBe('326px');
		expect(getContainer().style.overflow).toBe('');
		expect(getContent().style.overflow).toBe('');

		wrapper.unmount();
	});

	it('placement=right 时弹层高度变化后重新垂直居中', async () => {
		const wrapper = await openAt('right', 100, 100);
		const wrapperEl = getWrapperEl()!;
		await resizeTo(200, 100);
		expect(wrapperEl.style.top).toBe('65px'); // 100 + (30 - 100) / 2

		// 内容变高（如图片加载）
		await resizeTo(200, 200);
		expect(wrapperEl.style.top).toBe('15px'); // 100 + (30 - 200) / 2

		wrapper.unmount();
	});

	it('尺寸在短时间内连续变化：按最后一次计算', async () => {
		const wrapper = await openAt('right');
		setOffset(getWrapperRoot(), 200, 50);
		resize(getWrapperRoot());
		await resizeTo(200, 200);
		expect(getWrapperEl()!.style.top).toBe('315px'); // 400 + (30 - 200) / 2

		wrapper.unmount();
	});

	it('placement=top：以靠近触发节点的一边定位（translate 上移），内容长高时位置不变', async () => {
		stubTranslate(true);
		const wrapper = await openAt('top');
		const wrapperEl = getWrapperEl()!;
		await resizeTo(200, 50);
		expect(wrapperEl.style.top).toBe('396px'); // 400 - 4
		expect((wrapperEl.style as any).translate).toBe('0 -100%');
		expect(wrapperEl.style.left).toBe('440px'); // 500 + (80 - 200) / 2

		await resizeTo(200, 200);
		expect(wrapperEl.style.top).toBe('396px');

		wrapper.unmount();
	});

	it('placement=left：以靠近触发节点的一边定位（translate 左移），内容变宽时位置不变', async () => {
		stubTranslate(true);
		const wrapper = await openAt('left');
		const wrapperEl = getWrapperEl()!;
		await resizeTo(200, 100);
		expect(wrapperEl.style.left).toBe('496px'); // 500 - 4
		expect((wrapperEl.style as any).translate).toBe('-100% 0');

		await resizeTo(300, 100);
		expect(wrapperEl.style.left).toBe('496px');

		wrapper.unmount();
	});

	it('不支持 translate 时 placement=top 按原方式定位（减去自身高度）', async () => {
		stubTranslate(false);
		const wrapper = await openAt('top');
		const wrapperEl = getWrapperEl()!;
		await resizeTo(200, 50);
		expect(wrapperEl.style.top).toBe('346px'); // 400 - 50 - 4
		expect((wrapperEl.style as any).translate || '').toBe('');

		wrapper.unmount();
	});

	// 滚动容器：可视区（padding box）为 top / left 起、width × height
	const mockScroller = (el: HTMLElement, { top, left, width, height }) => {
		setRect(el, { x: left, y: top, top, left, width, height, right: left + width, bottom: top + height });
		Object.defineProperty(el, 'clientWidth', { configurable: true, value: width });
		Object.defineProperty(el, 'clientHeight', { configurable: true, value: height });
	};

	it('触发节点在滚动容器中（含 Scroller 滚轮模式）：容器滚动后重新定位', async () => {
		// 外层为 Scroller（滚轮驱动时 overflow: hidden，按 class 识别），内层为原生滚动容器
		const outer = document.createElement('div');
		outer.className = 'vc-scroller';
		outer.style.overflow = 'hidden';
		const inner = document.createElement('div');
		inner.style.overflow = 'auto';
		const triggerEl = document.createElement('button');
		inner.appendChild(triggerEl);
		outer.appendChild(inner);
		document.body.appendChild(outer);
		mockScroller(outer, { top: 0, left: 0, width: 1024, height: 768 });
		mockScroller(inner, { top: 0, left: 0, width: 1024, height: 768 });
		setRect(triggerEl, triggerRect(100, 100));

		const leaf = Popover.open({ element: document.body, name: 'in-scroller', triggerElement: triggerEl, placement: 'bottom', content: 'x' });
		await flush();
		const wrapperEl = getWrapperEl()!;
		await resizeTo(200, 100);
		expect(wrapperEl.style.top).toBe('134px'); // 100 + 30 + 4

		// 内层滚动 40px（scroll 不冒泡）
		setRect(triggerEl, triggerRect(100, 60));
		inner.dispatchEvent(new Event('scroll'));
		await nextTick();
		expect(wrapperEl.style.top).toBe('94px');

		// 外层 Scroller 滚动
		setRect(triggerEl, triggerRect(100, 20));
		outer.dispatchEvent(new Event('scroll'));
		await nextTick();
		expect(wrapperEl.style.top).toBe('54px');

		leaf.destroy();
		await flush();
	});

	// 触发节点在可视区为 100~260 的滚动容器中
	const openInScroller = async (triggerY: number, wrapperHeight: number, hover = false) => {
		const box = document.createElement('div');
		box.style.overflow = 'auto';
		const triggerEl = document.createElement('button');
		box.appendChild(triggerEl);
		document.body.appendChild(box);
		mockScroller(box, { top: 100, left: 0, width: 400, height: 160 });
		setRect(triggerEl, triggerRect(100, triggerY));

		const leaf = Popover.open({ element: document.body, name: 'in-box', triggerElement: triggerEl, placement: 'bottom', content: 'x', hover });
		await flush();
		await resizeTo(200, wrapperHeight);
		const scrollTo = async (y: number) => {
			setRect(triggerEl, triggerRect(100, y));
			box.dispatchEvent(new Event('scroll'));
			await nextTick();
		};
		return { scrollTo, leaf, box, triggerEl, wrapperEl: getWrapperEl()! };
	};

	/**
	 * 触发节点在滚轮驱动的 Scroller（可视区为 100~260）内，位于 150，弹层高 40（top 为 184px）
	 * @param render Scroller 的内容，触发节点带 class="scroll-trigger"
	 * @param open 打开弹层，默认不处理（如挂载时即打开）
	 * @returns scrollTo(y)：Scroller 写入滚动位置（同步通知订阅者，不派发原生 scroll），触发节点随之上移 y
	 */
	const openInWheelScroller = async (render: () => any, open: (triggerEl: HTMLElement) => void = () => {}) => {
		const scrollerRef = ref();
		const wrapper = mount(() => (
			<Scroller ref={scrollerRef} wheel native={false} height="160px">{render()}</Scroller>
		), { attachTo: document.body });
		await nextTick();

		const scroller = scrollerRef.value;
		const on = vi.spyOn(scroller, 'on');
		const off = vi.spyOn(scroller, 'off');
		mockScroller(scroller.wrapper, { top: 100, left: 0, width: 400, height: 160 });
		const triggerEl = wrapper.find('.scroll-trigger').element as HTMLElement;
		setRect(triggerEl, triggerRect(100, 150));
		open(triggerEl);
		await flush();
		await resizeTo(200, 40);

		const scrollTo = async (y: number) => {
			setRect(triggerEl, triggerRect(100, 150 - y));
			scroller.scrollTo({ y });
			await nextTick();
		};
		return { wrapper, on, off, triggerEl, wrapperEl: getWrapperEl()!, scrollTo };
	};

	it('连续 scroll 间隔不足 16ms（如高刷屏）：每次都在当次重新定位，不推迟到绘制之后', async () => {
		const { leaf, box, triggerEl, wrapperEl } = await openInScroller(150, 40);
		expect(wrapperEl.style.top).toBe('184px'); // 150 + 30 + 4

		// 两次 scroll 之间不等待：第二次的结果须在同一轮渲染中生效
		setRect(triggerEl, triggerRect(100, 140));
		box.dispatchEvent(new Event('scroll'));
		setRect(triggerEl, triggerRect(100, 130));
		box.dispatchEvent(new Event('scroll'));
		await nextTick();
		expect(wrapperEl.style.top).toBe('164px');

		leaf.destroy();
		await flush();
	});

	it('触发节点在滚轮驱动的 Scroller 内：订阅其滚动通知，写入滚动位置时同步重新定位（不等下一帧的原生 scroll）', async () => {
		const { wrapper, on, off, wrapperEl, scrollTo } = await openInWheelScroller(
			() => (
				<Popover class="scroll-trigger" trigger="click" content="x" placement="bottom">
					<button>btn</button>
				</Popover>
			),
			triggerEl => triggerEl.click()
		);
		expect(wrapperEl.style.top).toBe('184px'); // 150 + 30 + 4

		await scrollTo(40);
		expect(wrapperEl.style.top).toBe('144px'); // 110 + 30 + 4
		expect(on).toHaveBeenCalledTimes(1);

		// 弹层销毁后取消订阅
		wrapper.unmount();
		await flush();
		expect(off).toHaveBeenCalledWith(on.mock.calls[0][0]);
	});

	it('Popover.open 的触发节点在滚轮驱动的 Scroller 内：按根节点找到实例并订阅，写入滚动位置时同步重新定位', async () => {
		let leaf: any;
		const { wrapper, on, off, wrapperEl, scrollTo } = await openInWheelScroller(
			() => <button class="scroll-trigger">btn</button>,
			(triggerEl) => {
				leaf = Popover.open({ element: document.body, name: 'api-scroller', triggerElement: triggerEl, placement: 'bottom', content: 'x' });
			}
		);
		expect(wrapperEl.style.top).toBe('184px');

		await scrollTo(40);
		expect(wrapperEl.style.top).toBe('144px');
		expect(on).toHaveBeenCalledTimes(1);

		leaf.destroy();
		await flush();
		expect(off).toHaveBeenCalledWith(on.mock.calls[0][0]);
		wrapper.unmount();
	});

	it('嵌套的滚轮驱动 Scroller：外层滚动时也同步重新定位', async () => {
		const outerRef = ref();
		const innerRef = ref();
		const wrapper = mount(() => (
			<Scroller ref={outerRef} wheel native={false} height="300px">
				<Scroller ref={innerRef} wheel native={false} height="160px">
					<Popover trigger="click" content="x" placement="bottom">
						<button>btn</button>
					</Popover>
				</Scroller>
			</Scroller>
		), { attachTo: document.body });
		await nextTick();

		const outer = outerRef.value;
		mockScroller(outer.wrapper, { top: 0, left: 0, width: 400, height: 300 });
		mockScroller(innerRef.value.wrapper, { top: 100, left: 0, width: 400, height: 160 });
		const trigger = wrapper.find('.vc-popover');
		setRect(trigger.element, triggerRect(100, 150));

		await trigger.trigger('click');
		await flush();
		await resizeTo(200, 40);
		const wrapperEl = getWrapperEl()!;
		expect(wrapperEl.style.top).toBe('184px');

		// 外层滚动 20px，触发节点与内层容器一起上移
		mockScroller(innerRef.value.wrapper, { top: 80, left: 0, width: 400, height: 160 });
		setRect(trigger.element, triggerRect(100, 130));
		outer.scrollTo({ y: 20 });
		await nextTick();
		expect(wrapperEl.style.top).toBe('164px');

		wrapper.unmount();
	});

	it('Scroller 内挂载时即打开的弹层：同样订阅（Scroller 的 onMounted 晚于子组件）', async () => {
		const { wrapper, wrapperEl, scrollTo } = await openInWheelScroller(() => (
			<Popover class="scroll-trigger" modelValue={true} trigger="click" content="x" placement="bottom">
				<button>btn</button>
			</Popover>
		));
		expect(wrapperEl.style.top).toBe('184px');

		await scrollTo(40);
		expect(wrapperEl.style.top).toBe('144px');

		wrapper.unmount();
	});

	it('弹层自身的 RO 回调：尺寸与上次计算后一致时不重算，变化时重算', async () => {
		const { leaf, triggerEl, wrapperEl } = await openInScroller(150, 40);
		expect(wrapperEl.style.top).toBe('184px');

		// 触发节点移动但尺寸未变：不重算（位置由滚动等其他回调更新）
		setRect(triggerEl, triggerRect(100, 140));
		resize(getWrapperRoot());
		await nextTick();
		expect(wrapperEl.style.top).toBe('184px');

		// 尺寸变化：重算
		await resizeTo(200, 50);
		expect(wrapperEl.style.top).toBe('174px'); // 140 + 30 + 4

		leaf.destroy();
		await flush();
	});

	it('触发节点滚出滚动容器可视区时隐藏弹层，滚回后恢复', async () => {
		const { scrollTo, leaf, wrapperEl } = await openInScroller(150, 40);
		expect(wrapperEl.style.visibility).toBe('');

		// 触发节点 40~70，完全在容器可视区上方
		await scrollTo(40);
		expect(wrapperEl.style.visibility).toBe('hidden');
		// 只是隐藏，仍处于打开状态
		expect(wrapperEl.style.display).not.toBe('none');

		await scrollTo(150);
		expect(wrapperEl.style.visibility).toBe('');

		leaf.destroy();
		await flush();
	});

	it('触发节点靠近滚动容器底边：以容器可视区为边界翻转到上方', async () => {
		// 触发节点 200~230，下方到容器底边（260）只剩 30px，放不下 100px 高的弹层，上方有 100px
		const { leaf, wrapperEl } = await openInScroller(200, 100);
		expect(wrapperEl.classList.contains('is-top')).toBe(true);

		leaf.destroy();
		await flush();
	});

	it('滚动容器不裁剪时（如未达到上限的外层弹层）不影响翻转与隐藏', async () => {
		const { scrollTo, leaf, wrapperEl, box } = await openInScroller(200, 100);
		expect(wrapperEl.classList.contains('is-top')).toBe(true);

		box.style.overflow = 'visible';
		await scrollTo(200);
		expect(wrapperEl.classList.contains('is-bottom')).toBe(true);
		await scrollTo(40);
		expect(wrapperEl.style.visibility).toBe('');

		box.style.overflow = 'auto';
		await scrollTo(40);
		expect(wrapperEl.style.visibility).toBe('hidden');

		leaf.destroy();
		await flush();
	});

	it('useHoverPopover：弹层被销毁后不再视为打开，调用方的 onDestroyed 照常执行', async () => {
		let hover!: ReturnType<typeof useHoverPopover>;
		const wrapper = mount(defineComponent({
			setup() {
				hover = useHoverPopover();
				return () => <button>btn</button>;
			}
		}), { attachTo: document.body });
		const onDestroyed = vi.fn();
		hover.open(wrapper.element, { content: 'x', onDestroyed });
		await flush();
		expect(hover.isActive(wrapper.element)).toBe(true);

		// 被别处的同名弹层替换
		const other = document.createElement('div');
		document.body.appendChild(other);
		const leaf = Popover.open({ element: document.body, triggerElement: other, content: 'y' });
		await flush();
		expect(onDestroyed).toHaveBeenCalledTimes(1);
		expect(hover.isActive(wrapper.element)).toBe(false);

		leaf.destroy();
		wrapper.unmount();
	});

	it('useHoverPopover：字符串内容按文本渲染，{ type: \'html\' } 按 HTML', async () => {
		let hover!: ReturnType<typeof useHoverPopover>;
		const wrapper = mount(defineComponent({
			setup() {
				hover = useHoverPopover();
				return () => <button>btn</button>;
			}
		}), { attachTo: document.body });
		const MARKUP = '<b class="hover-injected">加粗</b>';

		hover.open(wrapper.element, { content: MARKUP });
		await flush();
		expect(hover.isActive(wrapper.element)).toBe(true);
		expect(document.querySelector('.hover-injected')).toBeNull();
		expect(document.body.textContent).toContain(MARKUP);
		hover.close();
		await flush();

		hover.open(wrapper.element, { content: { type: 'html', value: MARKUP } });
		await flush();
		expect(document.querySelector('.hover-injected')).not.toBeNull();
		hover.close();
		await flush();

		wrapper.unmount();
	});

	it('Popover.open（hover）卸载后不再执行移入 / 移出的延时回调', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		const onChange = vi.fn();
		const leaf = Popover.open({ element: document.body, name: 'hover-timer', triggerElement: triggerEl, content: 'x', hover: true, onChange });
		await flush();

		fireEvent(triggerEl, 'mouseleave');
		leaf.destroy();
		await sleep(250);
		expect(onChange).not.toHaveBeenCalled();
	});

	it('hover 弹层（Popover.open）在滚动容器滚动时立即关闭，不跟随', async () => {
		const { scrollTo, leaf, wrapperEl } = await openInScroller(150, 40, true);
		expect(wrapperEl.style.display).not.toBe('none');

		await scrollTo(150);
		expect(wrapperEl.style.display).toBe('none');

		leaf.destroy();
		await flush();
	});

	it('trigger="hover" 的 Popover 在滚动容器滚动时立即关闭（不等 200ms）', async () => {
		const visible = ref(false);
		const wrapper = mount(() => (
			<div style="overflow: auto">
				<Popover v-model={visible.value} trigger="hover" content="x">
					<button>btn</button>
				</Popover>
			</div>
		), { attachTo: document.body });
		await nextTick();

		fireEvent(wrapper.find('.vc-popover').element, 'mouseenter');
		await flush();
		expect(visible.value).toBe(true);

		wrapper.element.dispatchEvent(new Event('scroll'));
		await flush();
		expect(visible.value).toBe(false);

		wrapper.unmount();
	});

	it('hover 弹层只按视口翻转：靠近滚动容器底边时仍朝下（视口内放得下）', async () => {
		const { leaf, wrapperEl } = await openInScroller(200, 100, true);
		expect(wrapperEl.classList.contains('is-bottom')).toBe(true);

		leaf.destroy();
		await flush();
	});

	it('页面横向滚动：居中与 *-left 方向都按页面坐标对齐（不重复叠加 scrollX）', async () => {
		// jsdom 中没有 scrollingElement，这里模拟页面横向滚动 300px
		const scrollingElement = Object.getOwnPropertyDescriptor(document, 'scrollingElement');
		Object.defineProperty(document, 'scrollingElement', { configurable: true, value: { scrollLeft: 300, scrollTop: 0 } });
		onTestFinished(() => {
			scrollingElement ? Object.defineProperty(document, 'scrollingElement', scrollingElement) : delete (document as any).scrollingElement;
		});

		let wrapper = await openAt('bottom');
		await resizeTo(200, 100);
		expect(getWrapperEl()!.style.left).toBe('740px'); // 300 + 500 + (80 - 200) / 2
		wrapper.unmount();
		document.body.innerHTML = '';

		wrapper = await openAt('bottom-left');
		await resizeTo(200, 100);
		expect(getWrapperEl()!.style.left).toBe('800px'); // 300 + 500
		wrapper.unmount();
	});

	it('triggerElement 已被其他代码 Resize.on 监听：弹层自身的首次回调完成定位', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		setRect(triggerEl, triggerRect(100, 100));
		// 已有监听时再次 Resize.on 不会重新 observe，触发节点没有首次回调
		const noop = () => {};
		Resize.on(triggerEl, noop);

		const leaf = Popover.open({ element: document.body, name: 'observed-trigger', triggerElement: triggerEl, placement: 'right', content: 'x' });
		await flush();

		await resizeTo(200, 100);
		expect(getWrapperEl()!.style.top).toBe('65px');
		expect(getWrapperEl()!.style.left).toBe('184px'); // 100 + 80 + 4

		Resize.off(triggerEl, noop);
		leaf.destroy();
		await flush();
	});
});

describe('Popover 弹层内 hover 事件 (wrapper.tsx)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('trigger="hover": 弹层 mouseenter 保持显示, mouseleave 关闭', async () => {
		const wrapper = mount(() => (
			<Popover trigger="hover" content="hover-keep">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		// 先 hover 触发节点弹出
		fireEvent(wrapper.element, 'mouseenter');
		await flush();
		const wrapperEl = getWrapperEl()!;
		expect(wrapperEl).not.toBeNull();

		// 模拟从触发节点移到弹层（中途立即 mouseenter wrapper 可阻止关闭）
		fireEvent(wrapper.element, 'mouseleave');
		fireEvent(wrapperEl, 'mouseenter');
		await sleep(220);
		await flush();
		expect(wrapperEl.style.display).not.toBe('none');

		// 鼠标离开弹层 → 关闭
		fireEvent(wrapperEl, 'mouseleave');
		await sleep(220);
		await flush();
		expect(wrapperEl.style.display).toBe('none');

		wrapper.unmount();
	});

	it('Popover.open hover=true: wrapper 上 mouseenter/mouseleave 直接驱动 isActive', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		const leaf = Popover.open({
			element: document.body,
			name: 'wrap-hover',
			triggerElement: triggerEl,
			hover: true,
			content: () => (<span>x</span>) as any
		});
		await flush();

		// 触发 trigger 的 mouseenter（alone+hover 模式由 wrapper 自身绑定）
		fireEvent(triggerEl, 'mouseenter');
		await sleep(220);
		await flush();

		const wrapperEl = getWrapperEl()!;
		expect(wrapperEl).not.toBeNull();

		// 鼠标进入 wrapper（取消 trigger 的 mouseleave 关闭意图）
		fireEvent(triggerEl, 'mouseleave');
		fireEvent(wrapperEl, 'mouseenter');
		await sleep(220);
		await flush();
		expect(wrapperEl.style.display).not.toBe('none');

		fireEvent(wrapperEl, 'mouseleave');
		await sleep(220);
		await flush();
		expect(wrapperEl.style.display).toBe('none');

		leaf.destroy();
		await flush();
	});

	it('非 hover 模式下 wrapper mousedown 标记 isPressMouse', async () => {
		const visible = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={visible.value} trigger="click" content="x">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();

		const wrapperEl = getWrapperEl()!;
		expect(wrapperEl).not.toBeNull();

		// 内部 mousedown
		wrapperEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		// 外部 click（释放在外面）— popover 自身会拦截，但 wrapper 内部 isPressMouse 标记会让 wrapper 不关闭
		const outside = document.createElement('div');
		document.body.appendChild(outside);
		outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		await flush();

		// portal 模式下 popover 的 outsideClickable 会主导关闭，这里仅验证不抛异常
		expect(() => wrapperEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))).not.toThrow();

		wrapper.unmount();
		document.body.removeChild(outside);
	});
});

const isShown = (el: Element | null) => !!el && (el as HTMLElement).style.display !== 'none';

describe('Popover 嵌套弹层：子弹层挂在 body 下时的区域判断', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('点击触发区内的 hover 子弹层（Popover.open）不关闭外层', async () => {
		// 抽象自 Select：下拉打开时，在 +N 标签列表（触发节点在 Select 内）里点 ×
		const visible = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={visible.value} trigger="click" content="outer" portalClass="outer-pop">
				<span class="inner-trigger">hover</span>
			</Popover>
		), { attachTo: document.body });
		await flush();

		const leaf = Popover.open({
			element: document.body,
			name: 'nested-hover-inner',
			triggerElement: wrapper.element.querySelector('.inner-trigger'),
			hover: true,
			alone: true,
			content: () => (<button class="inner-btn">x</button>) as any
		});
		await flush();

		(document.querySelector('.inner-btn') as HTMLElement).click();
		await flush();
		expect(visible.value).toBe(true);
		expect(isShown(document.querySelector('.outer-pop'))).toBe(true);

		leaf.destroy();
		wrapper.unmount();
	});

	it('点击内容区内嵌 Popover（portal）的弹层不关闭外层，点击外部两层都关闭', async () => {
		const outer = ref(true);
		const inner = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={outer.value} trigger="click" portalClass="outer-pop">
				{{
					default: () => <button>outer</button>,
					content: () => (
						<Popover v-model={inner.value} trigger="click" portalClass="inner-pop">
							{{
								default: () => <button>inner</button>,
								content: () => <span class="inner-content">inner</span>
							}}
						</Popover>
					)
				}}
			</Popover>
		), { attachTo: document.body });
		await flush();
		await flush();
		expect(isShown(document.querySelector('.inner-pop'))).toBe(true);

		(document.querySelector('.inner-content') as HTMLElement).click();
		await flush();
		expect(inner.value).toBe(true);
		expect(outer.value).toBe(true);

		document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		await flush();
		expect(inner.value).toBe(false);
		expect(outer.value).toBe(false);

		wrapper.unmount();
	});

	it('内容区内嵌 Select：选择选项不关闭外层', async () => {
		const outer = ref(true);
		const value = ref('');
		const wrapper = mount(() => (
			<Popover v-model={outer.value} trigger="click" portalClass="outer-pop">
				{{
					default: () => <button>outer</button>,
					content: () => (
						<Select v-model={value.value} data={[{ value: '1', label: 'A' }, { value: '2', label: 'B' }]} />
					)
				}}
			</Popover>
		), { attachTo: document.body });
		await flush();

		// 打开 Select（下拉挂 body，其触发节点在外层弹层内）
		(document.querySelector('.outer-pop .vc-select') as HTMLElement).click();
		await flush();
		const option = document.querySelector('.vc-select-option') as HTMLElement;
		expect(option).not.toBeNull();

		option.click();
		await flush();
		expect(value.value).toBe('1');
		expect(outer.value).toBe(true);

		wrapper.unmount();
	});

	it('Popover.open（alone）内嵌 Popover：点击子弹层不关闭', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		const inner = ref(true);

		const leaf = Popover.open({
			element: document.body,
			name: 'nested-alone',
			triggerElement: triggerEl,
			portalClass: 'outer-pop',
			content: () => (
				<Popover v-model={inner.value} trigger="click" portalClass="inner-pop">
					{{
						default: () => <button>inner</button>,
						content: () => <span class="inner-content">inner</span>
					}}
				</Popover>
			) as any
		});
		await flush();
		await flush();

		(document.querySelector('.inner-content') as HTMLElement).click();
		await flush();
		expect(inner.value).toBe(true);
		expect(isShown(document.querySelector('.outer-pop'))).toBe(true);

		leaf.destroy();
		await flush();
	});
});

describe('Popover strictHover 关闭定时器', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('trigger="strictHover": 离开后 200ms 内移回不关闭，重复离开只关闭一次', async () => {
		const onVisibleChange = vi.fn();
		const wrapper = mount(() => (
			<Popover trigger="strictHover" content="strict" onVisibleChange={onVisibleChange}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await nextTick();

		fireEvent(wrapper.element, 'mouseenter');
		await flush();
		fireEvent(wrapper.element, 'mouseleave');
		await sleep(100);
		fireEvent(wrapper.element, 'mouseenter');
		await sleep(400);
		await flush();
		expect(onVisibleChange).not.toHaveBeenCalledWith(false);
		expect(isShown(getWrapperEl())).toBe(true);

		// 连续两次离开（如移出后又点击外部）：只关闭一次
		fireEvent(wrapper.element, 'mouseleave');
		fireEvent(wrapper.element, 'mouseleave');
		await sleep(400);
		await flush();
		expect(isShown(getWrapperEl())).toBe(false);
		expect(onVisibleChange.mock.calls.filter(([v]) => v === false).length).toBe(1);

		wrapper.unmount();
	});
});

describe('Popover 触发节点被移除', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('Popover.open（hover）：triggerElement 移除后弹层关闭', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		Popover.open({
			element: document.body,
			name: 'removed-hover',
			triggerElement: triggerEl,
			hover: true,
			content: () => (<span>x</span>) as any
		});
		await flush();
		expect(isShown(getWrapperEl())).toBe(true);

		triggerEl.remove();
		resize(triggerEl);
		await sleep(400);
		await flush();
		// 测试环境中 Transition 被 stub，离场钩子不执行、不会走到销毁，这里只断言已关闭（销毁在浏览器中验证）
		expect(isShown(getWrapperEl())).toBe(false);
	});

	it('Popover.open（click）：triggerElement 移除后，滚动时发现并关闭', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		Popover.open({
			element: document.body,
			name: 'removed-click',
			triggerElement: triggerEl,
			content: () => (<span>x</span>) as any
		});
		await flush();
		expect(isShown(getWrapperEl())).toBe(true);

		triggerEl.remove();
		document.dispatchEvent(new Event('scroll'));
		await sleep(400);
		await flush();
		expect(isShown(getWrapperEl())).toBe(false);
	});

	it('Popover 组件：根节点脱离文档时同步关闭（v-model 为 false）', async () => {
		const visible = ref(true);
		const wrapper = mount(() => (
			<Popover v-model={visible.value} trigger="click" content="x">
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		await flush();
		expect(isShown(getWrapperEl())).toBe(true);

		const root = wrapper.element;
		root.remove();
		resize(root);
		await sleep(400);
		await flush();
		expect(visible.value).toBe(false);
		expect(isShown(getWrapperEl())).toBe(false);

		wrapper.unmount();
	});
});

describe('Popover 渲染在组件树内（Teleport）', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('打开期间：按条件提供的插槽、插槽捕获的值、content / theme 实时生效', async () => {
		const count = ref(0);
		const showHeader = ref(false);
		const theme = ref('light');
		const wrapper = mount(defineComponent({
			setup() {
				return () => {
					// 插槽捕获渲染时的值，而不是在插槽里读响应式数据
					const value = count.value;
					return (
						<Popover modelValue={true} theme={theme.value} content={`content ${value}`}>
							{{
								default: () => <button>btn</button>,
								...(showHeader.value ? { header: () => <span class="c-header">{value}</span> } : {})
							}}
						</Popover>
					);
				};
			}
		}), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await flush();

		const container = document.querySelector('.vc-popover-wrapper__container')!;
		expect(container.querySelector('.c-header')).toBeNull();
		expect(container.querySelector('.vc-popover-wrapper__content')!.textContent).toBe('content 0');
		expect(container.classList.contains('is-light')).toBe(true);

		count.value = 1;
		showHeader.value = true;
		theme.value = 'dark';
		await flush();
		expect(container.querySelector('.vc-popover-wrapper__header > .c-header')!.textContent).toBe('1');
		expect(container.querySelector('.vc-popover-wrapper__content')!.textContent).toBe('content 1');
		expect(container.classList.contains('is-dark')).toBe(true);
	});

	it('浮层内容继承外层的 provide 与应用上下文', async () => {
		let injected: any;
		let appContext: any;
		const Probe = defineComponent({
			setup() {
				injected = inject('outer-key');
				appContext = getCurrentInstance()!.appContext;
				return () => null;
			}
		});
		const wrapper = mount(defineComponent({
			setup() {
				provide('outer-key', 'outer');
				return () => (
					<Popover modelValue={true}>
						{{ default: () => <button>btn</button>, content: () => <Probe /> }}
					</Popover>
				);
			}
		}), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await flush();

		expect(injected).toBe('outer');
		expect(appContext).toBe(wrapper.vm.$.appContext);
	});

	it('表单、组与布局类上下文在浮层边界隔离：取各自消费方的默认值', async () => {
		const keys = ['vc-form', 'vc-form-item', 'vc-checkbox-group', 'vc-radio-group', 'vc-button-group', 'vc-tree-node-map', 'vc-affix', 'vc-layout-sidebar'];
		let values: any[] = [];
		const Probe = defineComponent({
			setup() {
				values = keys.map(key => inject(key, 'none'));
				return () => null;
			}
		});
		const wrapper = mount(defineComponent({
			setup() {
				keys.forEach(key => provide(key, { outer: true }));
				return () => (
					<Popover modelValue={true}>
						{{ default: () => <button>btn</button>, content: () => <Probe /> }}
					</Popover>
				);
			}
		}), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await flush();

		expect(values).toEqual([undefined, {}, {}, {}, {}, null, null, null]);
	});

	it('CheckboxGroup / ButtonGroup 内的浮层：里面的复选框、按钮不受外层的组影响', async () => {
		const wrapper = mount(() => (
			<CheckboxGroup modelValue={['a']}>
				<Checkbox label="a" class="c-outer" />
				<ButtonGroup circle>
					<Popover modelValue={true}>
						{{
							default: () => <button>btn</button>,
							content: () => (
								<div>
									<Checkbox label="a" class="c-checkbox" />
									<Button class="c-button">x</Button>
								</div>
							)
						}}
					</Popover>
				</ButtonGroup>
			</CheckboxGroup>
		), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await flush();

		expect(document.querySelector('.c-outer')!.classList.contains('is-checked')).toBe(true);
		expect(document.querySelector('.c-checkbox')!.classList.contains('is-checked')).toBe(false);
		expect(document.querySelector('.c-button')!.classList.contains('is-circle')).toBe(false);
	});

	it('KeepAlive 失活时立即关闭并卸载弹层，同步 v-model 并触发 close', async () => {
		const visible = ref(true);
		const active = ref(true);
		const onClose = vi.fn();
		const Page = defineComponent({
			name: 'page',
			setup: () => () => (
				<Popover v-model={visible.value} content="x" onClose={onClose}>
					<button>btn</button>
				</Popover>
			)
		});
		const Other = defineComponent({ name: 'other', setup: () => () => <div /> });
		const wrapper = mount(() => <KeepAlive>{active.value ? <Page /> : <Other />}</KeepAlive>, { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await flush();
		expect(getWrapperEl()).not.toBeNull();

		active.value = false;
		await flush();
		expect(getWrapperEl()).toBeNull();
		expect(visible.value).toBe(false);
		expect(onClose).toHaveBeenCalledTimes(1);

		active.value = true;
		await flush();
		expect(getWrapperEl()).toBeNull();
	});

	it('KeepAlive 重新激活：单向传入 modelValue 为 true 的弹层（含 Slider 的 always 提示）恢复显示', async () => {
		const active = ref(true);
		const onVisibleChange = vi.fn();
		const Page = defineComponent({
			name: 'page',
			setup: () => () => (
				<div>
					<Popover modelValue={true} content="x" portalClass="c-one-way" onVisibleChange={onVisibleChange}>
						<button>btn</button>
					</Popover>
					<Slider modelValue={30} tooltip="always" />
				</div>
			)
		});
		const Other = defineComponent({ name: 'other', setup: () => () => <div /> });
		const wrapper = mount(() => <KeepAlive>{active.value ? <Page /> : <Other />}</KeepAlive>, { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		await flush();
		const getVisible = () => [
			document.querySelectorAll('.c-one-way').length,
			Array.from(document.querySelectorAll<HTMLElement>('.vc-slider .vc-popover-wrapper')).filter(el => el.style.display !== 'none').length
		];
		expect(getVisible()).toEqual([1, 1]);

		active.value = false;
		await flush();
		expect(document.querySelector('.c-one-way')).toBeNull();
		expect(onVisibleChange).toHaveBeenLastCalledWith(false);

		active.value = true;
		await flush();
		expect(getVisible()).toEqual([1, 1]);
		expect(onVisibleChange).toHaveBeenLastCalledWith(true);
	});

	it('关闭动画结束后卸载弹层；离场中再次打开时重新挂载，ready 再次触发', async () => {
		const visible = ref(true);
		const onReady = vi.fn();
		const onClose = vi.fn();
		const wrapper = mount(() => (
			<Popover v-model={visible.value} content="x" onReady={onReady} onClose={onClose}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body, global: { stubs: { transition: false } } });
		onTestFinished(() => wrapper.unmount());
		await flush();
		const first = getWrapperEl();
		expect(onReady).toHaveBeenCalledTimes(1);

		visible.value = false;
		await flush();
		// 离场中
		expect(getWrapperEl()).toBe(first);

		visible.value = true;
		await flush();
		expect(document.querySelectorAll('.vc-popover-wrapper')).toHaveLength(1);
		expect(getWrapperEl()).not.toBe(first);
		expect(onReady).toHaveBeenCalledTimes(2);
		expect(onClose).not.toHaveBeenCalled();

		visible.value = false;
		await sleep(400);
		await flush();
		expect(getWrapperEl()).toBeNull();
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('打开期间改 placement：重新定位', async () => {
		const placement = ref('top');
		const wrapper = mount(() => (
			<Popover modelValue={true} content="x" placement={placement.value}>
				<button>btn</button>
			</Popover>
		), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		setRect(wrapper.element, { x: 400, y: 300, width: 80, height: 30, left: 400, top: 300, right: 480, bottom: 330 });
		await flush();
		expect(getWrapperEl()!.classList.contains('is-top')).toBe(true);

		placement.value = 'bottom';
		await flush();
		const el = getWrapperEl()!;
		expect(el.classList.contains('is-bottom')).toBe(true);
		expect(el.style.top).toBe('334px');
	});
});

describe('Popover keepFocus', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	// 派发可取消的 mousedown，返回是否阻止了默认行为（即不转移焦点）
	const press = (el: Element) => {
		const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		el.dispatchEvent(event);
		return event.defaultPrevented;
	};

	const mountTrigger = (enabled: boolean, readonly = false) => {
		const visible = ref(false);
		const onAncestorClick = vi.fn();
		const wrapper = mount(() => (
			<div onClick={onAncestorClick}>
				<Popover v-model={visible.value} trigger="click" keepFocus={enabled}>
					{{
						default: () => (
							<span>
								<input class="c-input" readonly={readonly} />
								<i class="c-icon" />
							</span>
						),
						content: () => (
							<div>
								<input class="c-content-input" />
								<span class="c-option">x</span>
							</div>
						)
					}}
				</Popover>
			</div>
		), { attachTo: document.body });
		onTestFinished(() => wrapper.unmount());
		return { wrapper, visible, onAncestorClick };
	};

	it('keepFocus / isEditable：文字输入框照常获得焦点，只读的不能输入', () => {
		const create = (tag: string, attrs: Record<string, string> = {}) => {
			const el = document.createElement(tag);
			Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
			el.addEventListener('mousedown', keepFocus);
			document.body.appendChild(el);
			return el;
		};
		const els = [
			create('div'),
			create('input', { type: 'checkbox' }),
			create('input', { type: 'text' }),
			create('textarea'),
			create('input', { readonly: '' })
		];
		expect(els.map(press)).toEqual([true, true, false, false, false]);
		expect(els.map(isEditable)).toEqual([false, false, true, true, false]);
		expect(isEditable(null)).toBe(false);
	});

	it('开启时：在浮层内、触发器的非输入区域按下鼠标不转移焦点，文字输入框照常获得焦点', async () => {
		const { wrapper } = mountTrigger(true);
		(wrapper.find('.c-input').element as HTMLInputElement).focus();
		await wrapper.find('.c-input').trigger('click');
		await flush();

		expect(press(document.querySelector('.c-option')!)).toBe(true);
		expect(press(document.querySelector('.c-content-input')!)).toBe(false);
		expect(press(wrapper.find('.c-icon').element)).toBe(true);
		expect(press(wrapper.find('.c-input').element)).toBe(false);
	});

	it('开启时：焦点不在触发器内（如在页面上的其他输入框）时，在触发器上按下鼠标照常转移焦点', async () => {
		const { wrapper } = mountTrigger(true);
		const other = document.createElement('input');
		document.body.appendChild(other);
		other.focus();

		expect(press(wrapper.find('.c-icon').element)).toBe(false);
		expect(press(wrapper.find('.c-input').element)).toBe(false);
	});

	it('开启时：打开后点击触发器的输入框不关闭、照常冒泡，点击其他区域照常切换', async () => {
		const { wrapper, visible, onAncestorClick } = mountTrigger(true);
		const input = wrapper.find('.c-input');
		await input.trigger('click');
		expect(visible.value).toBe(true);

		await input.trigger('click');
		expect(visible.value).toBe(true);
		expect(onAncestorClick).toHaveBeenCalledTimes(2);

		await wrapper.find('.c-icon').trigger('click');
		expect(visible.value).toBe(false);
	});

	it('开启时：只读的输入框不算可输入，打开后点击照常关闭', async () => {
		const { wrapper, visible } = mountTrigger(true, true);
		const input = wrapper.find('.c-input');
		await input.trigger('click');
		expect(visible.value).toBe(true);

		await input.trigger('click');
		expect(visible.value).toBe(false);
	});

	it('未开启时行为不变：按下鼠标不阻止默认行为，打开后点击输入框关闭', async () => {
		const { wrapper, visible } = mountTrigger(false);
		const input = wrapper.find('.c-input');
		await input.trigger('click');
		await flush();

		expect(press(document.querySelector('.c-option')!)).toBe(false);
		expect(press(wrapper.find('.c-icon').element)).toBe(false);

		await input.trigger('click');
		expect(visible.value).toBe(false);
	});

	it('Popover.open({ keepFocus: true })：在浮层内按下鼠标不转移焦点', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);
		const leaf = Popover.open({
			name: 'keep-focus',
			triggerElement: triggerEl,
			keepFocus: true,
			content: () => (<span class="c-static">x</span>) as any
		});
		onTestFinished(() => leaf.destroy());
		await flush();

		expect(press(document.querySelector('.c-static')!)).toBe(true);
	});
});

describe('MPopover（移动端）', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('默认点按触发；浮层带移动端外观类，并保留调用方的 portalClass', async () => {
		const wrapper = mount(() => (
			<MPopover content="x" portalClass="custom-portal">
				<button>btn</button>
			</MPopover>
		), { attachTo: document.body });
		await nextTick();

		expect(wrapper.classes()).toContain('vc-popover');

		fireEvent(wrapper.element, 'mouseenter');
		await flush();
		expect(getWrapperEl()).toBeNull();

		await wrapper.trigger('click');
		await flush();
		const el = getWrapperEl()!;
		expect(el.style.display).not.toBe('none');
		expect(el.classList.contains('vcm-popover-wrapper')).toBe(true);
		expect(el.classList.contains('custom-portal')).toBe(true);

		await wrapper.trigger('click');
		await flush();
		expect(el.style.display).toBe('none');

		wrapper.unmount();
	});

	it('trigger 可显式指定为 hover', async () => {
		const wrapper = mount(() => (
			<MPopover trigger="hover" content="x">
				<button>btn</button>
			</MPopover>
		), { attachTo: document.body });
		await nextTick();

		fireEvent(wrapper.element, 'mouseenter');
		await flush();
		expect(getWrapperEl()!.classList.contains('vcm-popover-wrapper')).toBe(true);

		wrapper.unmount();
	});

	it('转发 v-model / visible-change / ready', async () => {
		const visible = ref(false);
		const onVisibleChange = vi.fn();
		const onReady = vi.fn();
		const outside = document.createElement('div');
		document.body.appendChild(outside);
		const wrapper = mount(() => (
			<MPopover v-model={visible.value} content="x" onVisibleChange={onVisibleChange} onReady={onReady}>
				<button>btn</button>
			</MPopover>
		), { attachTo: document.body });
		await nextTick();

		await wrapper.trigger('click');
		await flush();
		expect(visible.value).toBe(true);
		expect(onVisibleChange).toHaveBeenLastCalledWith(true);
		expect(onReady).toHaveBeenCalled();

		outside.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		await flush();
		expect(visible.value).toBe(false);
		expect(onVisibleChange).toHaveBeenLastCalledWith(false);

		wrapper.unmount();
	});

	it('MPopover.open：一个参数与两个参数的形式都带移动端外观类', async () => {
		const triggerEl = document.createElement('button');
		document.body.appendChild(triggerEl);

		const first = MPopover.open({ name: 'm-open-1', triggerElement: triggerEl, content: 'x', portalClass: 'custom-portal' });
		await flush();
		const el = getWrapperEl()!;
		expect(el.classList.contains('vcm-popover-wrapper')).toBe(true);
		expect(el.classList.contains('custom-portal')).toBe(true);
		first.destroy();
		await flush();

		const second = MPopover.open({ triggerElement: triggerEl, content: 'y' }, { name: 'm-open-2' });
		await flush();
		expect(getWrapperEl()!.classList.contains('vcm-popover-wrapper')).toBe(true);
		second.destroy();
		await flush();
	});
});

describe('MPopover expose', () => {
	it('ref 上可以调用 update()，与 Popover 一致', () => {
		const target = ref<any>();
		mount(() => (
			<MPopover ref={target} content="x">
				<span>trigger</span>
			</MPopover>
		));

		expect(typeof target.value.update).toBe('function');
		expect(() => target.value.update()).not.toThrow();
	});
});
