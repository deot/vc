// @vitest-environment jsdom

import { nextTick, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { Utils } from '@deot/dev-test';
import { Button, ButtonGroup } from '../index';
import { MButton } from '../index.m';
import { Spin } from '../../spin';

const pending = () => {
	let resolve!: () => void;
	const promise = new Promise<void>((_) => { resolve = _; });
	return { promise, resolve };
};

describe('loading', () => {
	it('Promise 未结束时再次点击不触发，结束后恢复', async () => {
		const { promise, resolve } = pending();
		const handler = vi.fn(() => promise);
		const wrapper = mount(() => <Button wait={0} onClick={handler}>A</Button>);

		await wrapper.trigger('click');
		await Utils.sleep(5);
		await wrapper.trigger('click');
		expect(handler).toHaveBeenCalledTimes(1);
		expect(wrapper.classes()).toContain('is-loading');

		resolve();
		await Utils.sleep(5);
		expect(wrapper.classes()).not.toContain('is-loading');
		await wrapper.trigger('click');
		expect(handler).toHaveBeenCalledTimes(2);
	});

	it('loading 属性：显示加载图标、不响应点击、不触发原生提交，焦点仍可停留', async () => {
		const loading = ref(true);
		const handler = vi.fn();
		const submit = vi.fn((e: Event) => e.preventDefault());
		const wrapper = mount(() => (
			<form onSubmit={submit}>
				<Button wait={0} loading={loading.value} htmlType="submit" onClick={handler}>A</Button>
			</form>
		), { attachTo: document.body });
		const button = wrapper.find('button');

		expect(wrapper.findComponent(Spin).exists()).toBe(true);
		expect(button.attributes()).toMatchObject({ 'aria-busy': 'true', 'aria-disabled': 'true' });
		expect(button.attributes('disabled')).toBeUndefined();
		(button.element as HTMLButtonElement).click();
		expect(handler).not.toHaveBeenCalled();
		expect(submit).not.toHaveBeenCalled();

		loading.value = false;
		await nextTick();
		expect(button.attributes('aria-busy')).toBeUndefined();
		expect(button.attributes('aria-disabled')).toBeUndefined();
		(button.element as HTMLButtonElement).click();
		expect(handler).toHaveBeenCalledTimes(1);
		expect(submit).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});
});

describe('disabled', () => {
	it('非 button 标签禁用时同样不响应点击', async () => {
		const handler = vi.fn();
		const wrapper = mount(() => <Button tag="a" disabled wait={0} onClick={handler}>A</Button>);
		const event = new MouseEvent('click', { bubbles: true, cancelable: true });

		wrapper.element.dispatchEvent(event);
		expect(handler).not.toHaveBeenCalled();
		expect(event.defaultPrevented).toBe(true);
		expect(wrapper.attributes('aria-disabled')).toBe('true');
	});
});

describe('hover', () => {
	it('wait 只作用于 click：快速进出后 hover 与指针位置一致', async () => {
		const wrapper = mount(() => <Button>A</Button>);

		for (const name of ['mouseenter', 'mouseleave', 'mouseenter']) await wrapper.trigger(name);
		expect(wrapper.classes()).toContain('is-hover');
		await wrapper.trigger('mouseleave');
		expect(wrapper.classes()).not.toContain('is-hover');
	});
});

describe('hold', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	// 真实的指针点击 detail 为 1；脚本与读屏软件派发的为 0
	const pointerClick = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
	const create = (props: Record<string, any> = {}, options = {}) => {
		const handler = vi.fn();
		const wrapper = mount(Button, { props: { hold: 1000, wait: 0, onClick: handler, ...props }, slots: { default: () => 'A' }, ...options });
		return { handler, wrapper };
	};

	it('按满时长触发一次 click，松手随之而来的点击不再触发', async () => {
		const { handler, wrapper } = create();

		expect((wrapper.find('.vc-button__hold').element as HTMLElement).style.getPropertyValue('--vc-button-hold')).toBe('1000ms');
		await wrapper.trigger('pointerdown');
		expect(wrapper.classes()).toContain('is-holding');
		vi.advanceTimersByTime(999);
		expect(handler).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		await nextTick();
		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler.mock.calls[0][0]).toBeInstanceOf(MouseEvent);
		expect(wrapper.classes()).not.toContain('is-holding');

		await wrapper.trigger('pointerup');
		pointerClick(wrapper.element);
		vi.runAllTimers();
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it.each(['pointerup', 'pointerleave', 'pointercancel', 'blur'])('中途 %s 取消，单击不触发', async (name) => {
		const { handler, wrapper } = create();

		await wrapper.trigger('pointerdown');
		vi.advanceTimersByTime(500);
		await wrapper.trigger(name);
		pointerClick(wrapper.element);
		vi.runAllTimers();
		expect(wrapper.classes()).not.toContain('is-holding');
		expect(handler).not.toHaveBeenCalled();
	});

	it('只认主键', async () => {
		const { handler, wrapper } = create();

		wrapper.element.dispatchEvent(new MouseEvent('pointerdown', { button: 2, bubbles: true }));
		await nextTick();
		expect(wrapper.classes()).not.toContain('is-holding');
		vi.runAllTimers();
		expect(handler).not.toHaveBeenCalled();
	});

	it.each(['Enter', ' '])('键盘按住 %j：重复的 keydown 不重新计时，浏览器自己的点击被拦下', async (key) => {
		const { handler, wrapper } = create();
		const down = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true });

		wrapper.element.dispatchEvent(down);
		expect(down.defaultPrevented).toBe(true);
		vi.advanceTimersByTime(600);
		await wrapper.trigger('keydown', { key, repeat: true });
		vi.advanceTimersByTime(400);
		expect(handler).toHaveBeenCalledTimes(1);

		const up = new KeyboardEvent('keyup', { key, cancelable: true, bubbles: true });
		wrapper.element.dispatchEvent(up);
		expect(up.defaultPrevented).toBe(true);

		await wrapper.trigger('keydown', { key });
		vi.advanceTimersByTime(500);
		await wrapper.trigger('keyup', { key });
		vi.runAllTimers();
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it('读屏软件、脚本派发的点击直接触发', () => {
		const { handler, wrapper } = create();

		// Vue 忽略与挂载同一毫秒的事件，假时钟不会自己前进
		vi.advanceTimersByTime(1);
		(wrapper.element as HTMLButtonElement).click();
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it.each([{ disabled: true }, { loading: true }, { hold: 0 }])('按住期间变为 %j 时取消', async (props) => {
		const { handler, wrapper } = create();

		await wrapper.trigger('pointerdown');
		await wrapper.setProps(props);
		vi.runAllTimers();
		expect(handler).not.toHaveBeenCalled();
		expect(wrapper.classes()).not.toContain('is-holding');
		if ('hold' in props) return;
		await wrapper.trigger('pointerdown');
		expect(wrapper.classes()).not.toContain('is-holding');
	});

	it('卸载后不再触发', async () => {
		const { handler, wrapper } = create();

		await wrapper.trigger('pointerdown');
		wrapper.unmount();
		vi.runAllTimers();
		expect(handler).not.toHaveBeenCalled();
	});

	it('表单只提交一次；返回 Promise 时进入加载', async () => {
		const { promise, resolve } = pending();
		const submit = vi.fn((e: Event) => e.preventDefault());
		const wrapper = mount(() => (
			<form onSubmit={submit}>
				<Button hold={1000} wait={0} htmlType="submit" onClick={() => promise}>A</Button>
			</form>
		), { attachTo: document.body });
		const button = wrapper.find('button');

		await button.trigger('pointerdown');
		vi.advanceTimersByTime(1000);
		await nextTick();
		expect(button.classes()).toContain('is-loading');
		await button.trigger('pointerup');
		pointerClick(button.element);
		expect(submit).toHaveBeenCalledTimes(1);
		resolve();
		await promise;
		wrapper.unmount();
	});

	it('按住期间拦下系统的长按菜单，平时不拦', async () => {
		const { wrapper } = create();
		const open = () => {
			const event = new MouseEvent('contextmenu', { cancelable: true, bubbles: true });
			wrapper.element.dispatchEvent(event);
			return event.defaultPrevented;
		};

		expect(open()).toBe(false);
		await wrapper.trigger('pointerdown');
		expect(open()).toBe(true);
	});

	it('业务自己的监听照常触发；不传 hold 时没有填充层', async () => {
		const onPointerdown = vi.fn();
		const { wrapper } = create({ onPointerdown });

		await wrapper.trigger('pointerdown');
		expect(onPointerdown).toHaveBeenCalledTimes(1);
		expect(wrapper.classes()).toContain('is-holding');
		expect(mount(() => <Button>A</Button>).find('.vc-button__hold').exists()).toBe(false);
		expect(mount(() => <MButton hold={500}>A</MButton>).find('.vc-button__hold').exists()).toBe(true);
	});
});

describe('dashed', () => {
	it('同 solid 的描边样式', () => {
		const wrapper = mount(() => <Button dashed>A</Button>);

		expect(wrapper.classes()).toEqual(expect.arrayContaining(['is-solid', 'is-dashed']));
	});
});

describe('group', () => {
	it('统一下发 type、size、disabled，子按钮显式设置的优先', () => {
		const wrapper = mount(() => (
			<ButtonGroup type="primary" size="small" disabled long>
				<Button>A</Button>
				<Button type="error" size="large" disabled={false}>B</Button>
			</ButtonGroup>
		));
		const [a, b] = wrapper.findAll('button');

		expect(wrapper.classes()).toEqual(expect.arrayContaining(['is-small', 'is-long']));
		expect(a.classes()).toEqual(expect.arrayContaining(['is-primary', 'is-small', 'is-disabled']));
		expect(a.attributes('disabled')).toBeDefined();
		expect(b.classes()).toEqual(expect.arrayContaining(['is-error', 'is-large']));
		expect(b.classes()).not.toContain('is-disabled');
		expect(b.attributes('disabled')).toBeUndefined();
	});

	it('都不设置时为 default、medium，组不带尺寸类', () => {
		const wrapper = mount(() => <ButtonGroup><Button>A</Button></ButtonGroup>);

		expect(wrapper.find('button').classes()).toEqual(expect.arrayContaining(['is-default', 'is-medium']));
		expect(wrapper.classes().join(' ')).not.toMatch(/is-(medium|undefined)/);
	});
});
