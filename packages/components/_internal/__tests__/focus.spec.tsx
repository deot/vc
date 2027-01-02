// @vitest-environment jsdom

import { Drawer, Modal, ModalView, MModalView, MPopup, Popover } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import type { Ref } from 'vue';
import { vi } from 'vitest';

const sleep = (ms = 0) => new Promise(r => setTimeout(r, ms));
const flush = async () => {
	await nextTick();
	await sleep();
	await nextTick();
};

// 返回事件：未被阻止时由浏览器原生移动焦点，jsdom 中焦点不动
const press = (key: string, options: KeyboardEventInit = {}) => {
	const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
	(document.activeElement || document.body).dispatchEvent(event);
	return event;
};
const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const isActive = (el: Element) => document.activeElement === el;

describe('弹层的焦点与键盘', () => {
	let trigger: HTMLButtonElement;
	const wrappers: Array<{ unmount: () => void }> = [];

	beforeEach(() => {
		// jsdom 没有布局：按可见处理
		vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(() => [new DOMRect(0, 0, 10, 10)] as unknown as DOMRectList);
		trigger = document.createElement('button');
		document.body.append(trigger);
		trigger.focus();
	});

	afterEach(() => {
		wrappers.splice(0).forEach(it => it.unmount());
		trigger.remove();
		vi.restoreAllMocks();
	});

	const create = (render: (visible: Ref<boolean>) => any, isVisible = false) => {
		const visible = ref(isVisible);
		wrappers.push(mount(() => render(visible), { attachTo: document.body }));
		return visible;
	};

	const CASES: Array<[string, any, string]> = [
		['Modal', ModalView, '.vc-modal__container'],
		['Drawer', Drawer, '.vc-drawer__wrapper'],
		['MModalView', MModalView, '.vcm-modal__container'],
		['MPopup', MPopup, '.vcm-popup__wrapper']
	];

	describe.each(CASES)('%s', (_, Dialog, selector) => {
		it('打开时聚焦面板，关闭后回到原处', async () => {
			const visible = create(it => <Dialog v-model={it.value} title="标题">{() => <button class="inner" />}</Dialog>);
			visible.value = true;
			await flush();
			const panel = $(selector);
			expect(isActive(panel)).toBe(true);
			expect(panel.getAttribute('role')).toBe('dialog');
			expect(panel.getAttribute('aria-modal')).toBe('true');
			expect(panel.getAttribute('aria-label')).toBe('标题');

			visible.value = false;
			await flush();
			expect(isActive(trigger)).toBe(true);
		});

		it('有蒙层时 Tab 在面板内循环，没有蒙层时不拦截', async () => {
			const mask = ref(true);
			create(it => (
				<Dialog v-model={it.value} mask={mask.value} title={false} closable={false} footer={false} data={[]}>
					{{ default: () => [<button class="first" />, <button class="last" />] }}
				</Dialog>
			), true);
			await flush();
			// 从面板出发、面板内的移动交给浏览器
			expect(press('Tab').defaultPrevented).toBe(false);
			$('.first').focus();
			expect(press('Tab').defaultPrevented).toBe(false);

			$('.last').focus();
			expect(press('Tab').defaultPrevented).toBe(true);
			expect(isActive($('.first'))).toBe(true);
			expect(press('Tab', { shiftKey: true }).defaultPrevented).toBe(true);
			expect(isActive($('.last'))).toBe(true);

			// 焦点落到页面上：回到面板内
			trigger.focus();
			press('Tab');
			expect(isActive($('.first'))).toBe(true);

			mask.value = false;
			await flush();
			expect($(selector).hasAttribute('aria-modal')).toBe(false);
			$('.last').focus();
			expect(press('Tab').defaultPrevented).toBe(false);
		});
	});

	it('标题不是文字时由标题区命名，没有标题时不命名', async () => {
		create(it => <ModalView v-model={it.value}>{{ header: () => <b>自定义</b> }}</ModalView>, true);
		await flush();
		const id = $('.vc-modal__container').getAttribute('aria-labelledby')!;
		expect(document.getElementById(id)!.textContent).toBe('自定义');
		wrappers.pop()!.unmount();

		create(it => <MPopup v-model={it.value}>内容</MPopup>, true);
		await flush();
		expect($('.vcm-popup__wrapper').hasAttribute('aria-label')).toBe(false);
		expect($('.vcm-popup__wrapper').hasAttribute('aria-labelledby')).toBe(false);
	});

	it('内容已自动聚焦时不抢焦点；焦点已被移到别处时关闭不拉回', async () => {
		const other = document.createElement('input');
		document.body.append(other);
		const visible = create(it => (
			<ModalView v-model={it.value}>
				<input class="auto" onVnodeMounted={vnode => (vnode.el as HTMLElement).focus()} />
			</ModalView>
		), true);
		await flush();
		expect(isActive($('.auto'))).toBe(true);

		other.focus();
		visible.value = false;
		await flush();
		expect(isActive(other)).toBe(true);
		other.remove();
	});

	it('没有蒙层且正在输入时，打开不打断输入', async () => {
		const input = document.createElement('input');
		document.body.append(input);
		input.focus();
		const visible = create(it => <ModalView v-model={it.value} mask={false} />);
		visible.value = true;
		await flush();
		expect(isActive(input)).toBe(true);
		input.remove();
	});

	it('嵌套的弹窗：只在最上层内循环，逐层关闭逐层回到原处', async () => {
		const inner = ref(false);
		create(it => [
			<ModalView v-model={it.value} class="outer"><button class="open-inner" /></ModalView>,
			<ModalView v-model={inner.value} class="inner" footer={false}><button class="inner-button" /></ModalView>
		], true);
		await flush();
		$('.open-inner').focus();
		inner.value = true;
		await flush();
		$('.inner-button').focus();
		press('Tab');
		expect(isActive($('.inner .vc-modal__close'))).toBe(true);

		press('Escape');
		await flush();
		expect(isActive($('.open-inner'))).toBe(true);
		press('Escape');
		await flush();
		expect(isActive(trigger)).toBe(true);
	});

	it('从面板内打开的弹层：走完弹层后到触发节点的下一个', async () => {
		create(it => (
			<ModalView v-model={it.value} footer={false} closable={false}>
				<button class="before" />
				<Popover modelValue={true} trigger="click">
					{{
						default: () => <button class="popover-trigger" />,
						content: () => [<input class="popup-first" />, <input class="popup-last" />]
					}}
				</Popover>
				<button class="after" />
			</ModalView>
		), true);
		await flush();
		$('.popup-first').focus();
		expect(press('Tab').defaultPrevented).toBe(false);
		press('Tab', { shiftKey: true });
		expect(isActive($('.popover-trigger'))).toBe(true);
		$('.popup-last').focus();
		press('Tab');
		expect(isActive($('.after'))).toBe(true);
	});

	it('更晚挂到页面上的其他弹层不处理；单选框同组只停一次', async () => {
		create(it => (
			<ModalView v-model={it.value} footer={false} closable={false}>
				<button class="only" />
				<input type="radio" name="group" class="radio-1" />
				<input type="radio" name="group" class="radio-2" />
			</ModalView>
		), true);
		await flush();
		// 当前聚焦的单选框是最后一站，同组的下一个不算
		$('.radio-1').focus();
		press('Tab');
		expect(isActive($('.only'))).toBe(true);

		const other = document.createElement('button');
		document.body.append(other);
		other.focus();
		expect(press('Tab').defaultPrevented).toBe(false);
		other.remove();
	});

	it('静态方法打开的弹窗：聚焦、关闭后回到原处；打开它的弹层已移除时回到弹层的触发节点', async () => {
		Modal.info({ title: '标题' });
		await flush();
		expect(isActive($('.vc-modal__container'))).toBe(true);
		press('Escape');
		await flush();
		expect(isActive(trigger)).toBe(true);
		Modal.destroy();

		const leaf = Popover.open({ name: 'menu', triggerElement: trigger, content: () => <button class="open-modal" /> });
		await flush();
		$('.open-modal').focus();
		Modal.info({ title: '标题' });
		await flush();
		leaf.destroy();
		await flush();
		press('Escape');
		await flush();
		expect(isActive(trigger)).toBe(true);
		Modal.destroy();
	});

	it('打开时直接卸载：焦点回到原处', async () => {
		create(it => <ModalView v-model={it.value} />, true);
		await flush();
		wrappers.pop()!.unmount();
		expect(isActive(trigger)).toBe(true);
	});
});
