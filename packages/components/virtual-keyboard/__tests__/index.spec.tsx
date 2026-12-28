// @vitest-environment jsdom

import { MInput, MInputNumber, MVirtualKeyboard, MVirtualKeyboardView, VirtualKeyboard, VirtualKeyboardView } from '@deot/vc-components';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createCommentVNode, nextTick, ref } from 'vue';
import { vi } from 'vitest';
import { getLayout } from '../mobile/use-keys';

enableAutoUnmount(afterEach);

// jsdom 没有 PointerEvent
const pointer = (el: Element, type: string, options: MouseEventInit = {}) => {
	el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, button: 0, ...options }));
};
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
const tap = (el: Element) => {
	pointer(el, 'pointerdown');
	pointer(el, 'pointerup');
	click(el);
};

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const keysOf = (root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>('.vcm-virtual-keyboard__key')];
const keyOf = (text: string, root: ParentNode = document) => {
	const type = ({ Backspace: 'backspace', ok: 'ok', hide: 'hide' } as any)[text];
	return keysOf(root).find(it => (type ? it.classList.contains(`is-${type}`) : it.textContent === text))!;
};
const panel = () => document.querySelector('.vcm-virtual-keyboard');
const flush = async () => {
	await nextTick();
	await nextTick();
};
const mountTo = (render: () => any) => mount(render, { attachTo: document.body });

describe('getLayout', () => {
	const layout = (options: any = {}) => {
		const { columns, cells } = getLayout('number', {
			extraKeys: [],
			sideKeys: [],
			shuffle: false,
			confirm: false,
			hideable: true,
			...options
		}, DIGITS);
		const last = cells.slice(9).map(it => `${it.type === 'default' ? it.value : it.type}@${it.row},${it.column},${it.rowSpan},${it.columnSpan}`);
		return { columns, last };
	};

	it('默认：收起、0、删除；嵌入式没有收起', () => {
		expect(layout()).toEqual({ columns: 3, last: ['hide@4,1,1,1', '0@4,2,1,1', 'backspace@4,3,1,1'] });
		expect(layout({ hideable: false })).toEqual({ columns: 3, last: ['0@4,2,1,1', 'backspace@4,3,1,1'] });
		// true 同 top，不占键位
		expect(layout({ confirm: true, extraKeys: ['.', 'X'] }).last).toEqual(['.@4,1,1,1', '0@4,2,1,1', 'backspace@4,3,1,1']);
	});

	it('confirm 为 right：右侧为删除与确定，0 补满空位', () => {
		const right = ['backspace@1,4,1,1', 'ok@2,4,3,1'];
		const of = (options: any) => layout({ confirm: 'right', ...options });
		expect(of({})).toEqual({ columns: 4, last: ['hide@4,1,1,1', '0@4,2,1,2', ...right] });
		expect(of({ hideable: false }).last).toEqual(['0@4,1,1,3', ...right]);
		expect(of({ extraKeys: ['.'] }).last).toEqual(['0@4,1,1,2', '.@4,3,1,1', ...right]);
		expect(of({ extraKeys: ['00', { value: '.' }], sideKeys: ['+'] }).last).toEqual(['00@4,1,1,1', '0@4,2,1,1', '.@4,3,1,1', ...right]);
	});

	it('sideKeys：占满一列，最多 4 个', () => {
		const side = (...sideKeys: string[]) => layout({ sideKeys }).last.slice(3);
		expect(layout({ sideKeys: ['+'] }).columns).toBe(4);
		expect(side('+')).toEqual(['+@1,4,4,1']);
		expect(side('+', '-')).toEqual(['+@1,4,2,1', '-@3,4,2,1']);
		expect(side('a', 'b', 'c')).toEqual(['a@1,4,1,1', 'b@2,4,1,1', 'c@3,4,2,1']);
		expect(side('a', 'b', 'c', 'd', 'e')).toHaveLength(4);
	});
});

describe('MVirtualKeyboardView', () => {
	it('按键、删除、maxlength 与事件', async () => {
		expect(VirtualKeyboardView).toBe(MVirtualKeyboardView);
		const value = ref<string | number>(12);
		const handlers = { onPress: vi.fn(), onChange: vi.fn(), onOk: vi.fn() };
		const wrapper = mount(() => (
			<MVirtualKeyboardView v-model={value.value} maxlength={4} confirm="right" extraKeys={['00', { value: '.', label: '点' }]} {...handlers} />
		));
		const root = wrapper.element;

		tap(keyOf('0', root));
		expect(value.value).toBe('120');
		// 多字符的按键按剩余长度截断
		tap(keyOf('00', root));
		expect(value.value).toBe('1200');
		tap(keyOf('点', root));
		expect(value.value).toBe('1200');
		expect(handlers.onChange).toHaveBeenCalledTimes(2);
		expect(handlers.onPress.mock.calls).toEqual([['0'], ['00'], ['.']]);

		tap(keyOf('Backspace', root));
		expect(value.value).toBe('120');
		expect(handlers.onPress).toHaveBeenLastCalledWith('Backspace');
		tap(keyOf('ok', root));
		expect(handlers.onOk.mock.calls).toEqual([['120']]);

		// 没有内容可删时不发 change
		value.value = '';
		await nextTick();
		handlers.onChange.mockClear();
		tap(keyOf('Backspace', root));
		expect(handlers.onChange).not.toHaveBeenCalled();
	});

	it('初始值超过 maxlength 时按键不截断，仍可删除', () => {
		const value = ref('123456');
		const wrapper = mount(() => (<MVirtualKeyboardView v-model={value.value} maxlength={4} />));
		tap(keyOf('1', wrapper.element));
		expect(value.value).toBe('123456');
		tap(keyOf('Backspace', wrapper.element));
		expect(value.value).toBe('12345');
	});

	it('只触发 click 时也响应；非主键不响应', () => {
		const onPress = vi.fn();
		const wrapper = mount(() => (<MVirtualKeyboardView onPress={onPress} />));
		click(keyOf('5', wrapper.element));
		expect(onPress).toHaveBeenCalledTimes(1);
		pointer(keyOf('5', wrapper.element), 'pointerdown', { button: 2 });
		expect(onPress).toHaveBeenCalledTimes(1);
	});

	it('长按删除：连续删除，松开、卸载后停止；数字不连续', () => {
		vi.useFakeTimers();
		try {
			const value = ref('1234567890');
			const wrapper = mount(() => (<MVirtualKeyboardView v-model={value.value} />));
			const backspace = keyOf('Backspace', wrapper.element);
			pointer(backspace, 'pointerdown');
			vi.advanceTimersByTime(499);
			expect(value.value).toHaveLength(9);
			vi.advanceTimersByTime(201);
			expect(value.value).toHaveLength(6);
			pointer(backspace, 'pointerup');
			vi.advanceTimersByTime(1000);
			expect(value.value).toHaveLength(6);

			pointer(keyOf('1', wrapper.element), 'pointerdown');
			vi.advanceTimersByTime(1000);
			expect(value.value).toHaveLength(7);

			pointer(backspace, 'pointerdown');
			wrapper.unmount();
			vi.advanceTimersByTime(1000);
			expect(value.value).toHaveLength(6);
		} finally {
			vi.useRealTimers();
		}
	});

	it('shuffle：仍是 0–9，顺序改变', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const isShuffled = ref(true);
		const wrapper = mount(() => (<MVirtualKeyboardView shuffle={isShuffled.value} />));
		const digits = () => keysOf(wrapper.element).map(it => it.textContent!).filter(Boolean);
		await nextTick();
		expect(digits()).not.toEqual(DIGITS);
		expect(digits().sort()).toEqual([...DIGITS].sort());
		isShuffled.value = false;
		await nextTick();
		expect(digits()).toEqual(DIGITS);
		vi.restoreAllMocks();
	});

	it('顶部栏、okDisabled、插槽与 type 校验', async () => {
		const disabled = ref(true);
		const onOk = vi.fn();
		const wrapper = mount(() => (
			<MVirtualKeyboardView confirm okDisabled={disabled.value} okText="完成" title="标题" onOk={onOk}>
				{{ key: ({ value, type }: any) => (type === 'backspace' ? <i>{ value }</i> : createCommentVNode('v-if')) }}
			</MVirtualKeyboardView>
		));
		const ok = wrapper.find('.vcm-virtual-keyboard__ok');
		expect(ok.text()).toBe('完成');
		expect(wrapper.find('.vcm-virtual-keyboard__title').text()).toBe('标题');
		expect(wrapper.find('.is-backspace i').text()).toBe('Backspace');
		// 插槽没有内容（v-if 不成立）时显示默认内容
		expect(keysOf(wrapper.element)[0].textContent).toBe('1');
		expect(ok.attributes('aria-disabled')).toBe('true');
		click(ok.element);
		expect(onOk).not.toHaveBeenCalled();
		disabled.value = false;
		await nextTick();
		click(ok.element);
		expect(onOk).toHaveBeenCalledTimes(1);

		const { type } = (MVirtualKeyboardView as any).props;
		expect(type.default).toBe('number');
		expect(type.validator('number')).toBe(true);
		expect(type.validator('other')).toBe(false);
	});

	it('按下的样式：多指时各自跟随，松开、移出后去掉', () => {
		const wrapper = mount(() => (<MVirtualKeyboardView confirm="right" />));
		const pressed = () => wrapper.findAll('.is-pressed').map(it => it.text());
		const [one, two, ok] = ['1', '2', 'ok'].map(it => keyOf(it, wrapper.element));
		pointer(one, 'pointerdown');
		pointer(two, 'pointerdown');
		expect(pressed()).toEqual(['1', '2']);
		pointer(one, 'pointerup');
		pointer(two, 'pointerleave');
		pointer(ok, 'pointerdown');
		expect(pressed()).toEqual(['确定']);
		pointer(ok, 'pointercancel');
		expect(pressed()).toEqual([]);
	});

	it('按下时输入框不失焦', () => {
		const wrapper = mount(() => (<MVirtualKeyboardView />));
		const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		keyOf('1', wrapper.element).dispatchEvent(e);
		expect(e.defaultPrevented).toBe(true);
	});
});

describe('MVirtualKeyboard：v-model', () => {
	const setup = (attrs: any = {}) => {
		const value = ref('');
		const visible = ref(false);
		const onVisibleChange = vi.fn();
		const wrapper = mountTo(() => (
			<div>
				<button class="trigger" onClick={() => (visible.value = true)}>打开</button>
				<p class="outside" />
				<MVirtualKeyboard v-model={value.value} v-model:visible={visible.value} onVisibleChange={onVisibleChange} {...attrs} />
			</div>
		));
		return { value, visible, onVisibleChange, wrapper, trigger: wrapper.find('.trigger').element, outside: wrapper.find('.outside').element };
	};

	it('打开后才渲染；输入、确定后收起', async () => {
		expect(VirtualKeyboard).toBe(MVirtualKeyboard);
		const onOk = vi.fn();
		const { value, visible, onVisibleChange, trigger } = setup({ onOk, confirm: 'right', class: 'custom', zIndex: 5 });
		expect(document.querySelector('.vcm-virtual-keyboard__wrapper')).toBe(null);
		tap(trigger);
		await flush();
		expect(panel()!.classList.contains('custom')).toBe(true);
		expect(document.querySelector<HTMLElement>('.vcm-virtual-keyboard__wrapper')!.style.zIndex).toBe('5');
		tap(keyOf('0'));
		tap(keyOf('7'));
		expect(value.value).toBe('07');
		tap(keyOf('ok'));
		await flush();
		expect(onOk).toHaveBeenCalledWith('07');
		expect(visible.value).toBe(false);
		expect(onVisibleChange.mock.calls).toEqual([[true], [false]]);
	});

	it('收起键、closable、点外面收起；再点打开它的元素时保持不动', async () => {
		const { visible, onVisibleChange, trigger, outside } = setup({ closable: true });
		const open = async () => {
			visible.value = true;
			await flush();
		};
		const wait = () => new Promise(resolve => setTimeout(resolve, 20));

		await open();
		tap(keyOf('hide'));
		expect(visible.value).toBe(false);
		await flush();
		await open();
		click(document.querySelector('.vcm-virtual-keyboard__close')!);
		expect(visible.value).toBe(false);
		await flush();

		await open();
		onVisibleChange.mockClear();
		tap(trigger);
		await wait();
		expect(visible.value).toBe(true);
		expect(onVisibleChange).not.toHaveBeenCalled();

		tap(outside);
		await wait();
		expect(visible.value).toBe(false);
		expect(onVisibleChange.mock.calls).toEqual([[false]]);
	});

	it('没有 click 时松手后收起；拖动页面与同一次点按打开的不收起', async () => {
		const { visible, outside } = setup();
		const wait = () => new Promise(resolve => setTimeout(resolve, 150));
		visible.value = true;
		await flush();
		// 打开之前按下的
		pointer(outside, 'pointerup');
		click(outside);
		pointer(outside, 'pointerdown');
		pointer(outside, 'pointercancel');
		await wait();
		expect(visible.value).toBe(true);

		pointer(outside, 'pointerdown');
		pointer(outside, 'pointerup');
		await wait();
		expect(visible.value).toBe(false);
	});

	it('点开键盘的元素被挡住时滚动到键盘上方', async () => {
		const { visible, trigger } = setup();
		const { scrollBy, restore } = mockCovered(trigger);
		tap(trigger);
		await flush();
		expect(scrollBy).toHaveBeenCalledWith({ top: 212, behavior: 'instant' });
		visible.value = false;
		await flush();
		expect(document.body.style.paddingBottom).toBe('10px');
		restore();
	});

	it('内容不足一屏时，补上被底部空白抵消的部分', async () => {
		const { trigger } = setup();
		const { restore } = mockCovered(trigger);
		const page = (document.scrollingElement || document.documentElement) as any;
		// 底部有 32 的空白：内边距先填上它，之后才能滚动
		let scrolled = 0;
		const getMax = () => Math.max(0, parseFloat(document.body.style.paddingBottom) - 10 - 32);
		Object.defineProperty(page, 'scrollHeight', { configurable: true, get: getMax });
		Object.defineProperty(page, 'scrollTop', { configurable: true, get: () => scrolled });
		page.scrollBy = ({ top }: { top: number }) => (scrolled = Math.min(getMax(), scrolled + top));
		trigger.getBoundingClientRect = () => ({ bottom: 700 - scrolled, width: 10, height: 10 }) as DOMRect;
		tap(trigger);
		await flush();
		// 键盘上沿 500，留出 12
		expect(scrolled).toBe(212);
		delete page.scrollTop;
		restore();
	});

	it('closeOnClickOutside 为 false 时不收起；没有 v-model:visible 时也能收起', async () => {
		const wait = () => new Promise(resolve => setTimeout(resolve, 20));
		const first = setup({ closeOnClickOutside: false });
		first.visible.value = true;
		await flush();
		tap(first.outside);
		await wait();
		expect(first.visible.value).toBe(true);
		first.wrapper.unmount();

		const onVisibleChange = vi.fn();
		mountTo(() => (<MVirtualKeyboard visible onVisibleChange={onVisibleChange} />));
		await flush();
		tap(document.body);
		await wait();
		expect(onVisibleChange.mock.calls).toEqual([[true], [false]]);
	});
});

// 键盘上沿在 500，输入框（或点开键盘的元素）的下沿在 700
const mockCovered = (el: Element) => {
	const scrollBy = vi.fn();
	const page = document.scrollingElement || document.documentElement;
	page.scrollBy = scrollBy as any;
	document.body.style.paddingBottom = '10px';
	// 原本已滚到底，补上内边距后才能继续滚动
	Object.defineProperty(page, 'scrollHeight', { configurable: true, get: () => parseFloat(document.body.style.paddingBottom) - 10 });
	el.getBoundingClientRect = () => ({ bottom: 700, width: 10, height: 10 }) as DOMRect;
	vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top: 500, height: 0, width: 0 }) as DOMRect);
	return {
		scrollBy,
		restore: () => {
			delete (page as any).scrollBy;
			delete (page as any).scrollHeight;
			document.body.style.paddingBottom = '';
			vi.restoreAllMocks();
		}
	};
};

describe('MVirtualKeyboard：默认插槽', () => {
	const setup = (render: () => any, attrs: any = {}) => {
		const onVisibleChange = vi.fn();
		const wrapper = mountTo(() => (
			<MVirtualKeyboard extraKeys={['.']} onVisibleChange={onVisibleChange} {...attrs}>
				{{ default: render }}
			</MVirtualKeyboard>
		));
		const inputs = [...document.querySelectorAll<HTMLInputElement>('input, textarea')];
		return { wrapper, inputs, onVisibleChange };
	};

	it('聚焦弹出、光标处输入与删除、切换时不收起、失焦收起', async () => {
		const first = ref('1234');
		const second = ref('');
		const { inputs, onVisibleChange } = setup(() => [
			<MInput v-model={first.value} maxlength={5} />,
			<MInput v-model={second.value} />
		]);
		expect(inputs.map(it => it.getAttribute('inputmode'))).toEqual(['none', 'none']);

		inputs[0].focus();
		await flush();
		expect(panel()).not.toBe(null);
		inputs[0].setSelectionRange(2, 2);
		tap(keyOf('9'));
		expect(first.value).toBe('12934');
		expect(inputs[0].selectionStart).toBe(3);
		// 已到 maxlength
		tap(keyOf('8'));
		expect(first.value).toBe('12934');
		tap(keyOf('Backspace'));
		expect(first.value).toBe('1234');
		inputs[0].setSelectionRange(1, 3);
		tap(keyOf('.'));
		expect(first.value).toBe('1.4');
		inputs[0].setSelectionRange(0, 0);
		tap(keyOf('Backspace'));
		expect(first.value).toBe('1.4');

		inputs[1].focus();
		await flush();
		tap(keyOf('6'));
		expect(second.value).toBe('6');
		expect(onVisibleChange.mock.calls).toEqual([[true]]);

		inputs[1].blur();
		await flush();
		expect(onVisibleChange.mock.calls).toEqual([[true], [false]]);
	});

	it('MInputNumber：小数位与千分位由它自己处理；确定时失焦', async () => {
		const value = ref<any>();
		const onOk = vi.fn();
		const { inputs: [input] } = setup(
			() => (<MInputNumber v-model={value.value} step={0} precision={2} separator="," />),
			{ confirm: 'right', onOk }
		);
		input.focus();
		await flush();
		for (const key of '1234.567') {
			tap(keyOf(key));
			await nextTick();
		}
		expect(input.value).toBe('1,234.56');
		expect(value.value).toBe(1234.56);
		tap(keyOf('ok'));
		await flush();
		expect(onOk).toHaveBeenCalledWith('1,234.56');
		expect(document.activeElement).not.toBe(input);
	});

	it('只读、禁用、非文本输入框不处理；删除 emoji 时整个删除', async () => {
		const value = ref('a😀');
		const { inputs, onVisibleChange } = setup(() => [
			<input readonly />,
			<input type="checkbox" />,
			<textarea value={value.value} onInput={e => (value.value = (e.target as any).value)} />
		]);
		expect(inputs.map(it => it.getAttribute('inputmode'))).toEqual([null, null, 'none']);
		inputs[0].focus();
		await flush();
		inputs[1].focus();
		await flush();
		expect(onVisibleChange).not.toHaveBeenCalled();
		inputs[2].focus();
		await flush();
		inputs[2].setSelectionRange(3, 3);
		tap(keyOf('Backspace'));
		expect(value.value).toBe('a');
	});

	it('读不到光标的输入框交给浏览器编辑', async () => {
		const execCommand = vi.fn();
		(document as any).execCommand = execCommand;
		const { inputs: [input] } = setup(() => (<input type="number" />));
		input.focus();
		await flush();
		tap(keyOf('1'));
		tap(keyOf('Backspace'));
		expect(execCommand.mock.calls).toEqual([['insertText', false, '1'], ['delete', false, 'Backspace']]);
		delete (document as any).execCommand;
	});

	it('visible 打开时聚焦第一个输入框，关闭时失焦；卸载时还原 inputmode', async () => {
		const visible = ref(true);
		const el = document.createElement('div');
		document.body.appendChild(el);
		const wrapper = mount(() => (
			<MVirtualKeyboard v-model:visible={visible.value}><input inputmode="decimal" /></MVirtualKeyboard>
		), { attachTo: el });
		const input = wrapper.find('input').element as HTMLInputElement;
		await flush();
		expect(document.activeElement).toBe(input);
		visible.value = false;
		await flush();
		expect(document.activeElement).not.toBe(input);
		expect(input.getAttribute('inputmode')).toBe('none');
		wrapper.unmount();
		expect(input.getAttribute('inputmode')).toBe('decimal');
	});

	it('被键盘挡住时滚动并补内边距，收起时还原', async () => {
		const { inputs: [input] } = setup(() => (<input />));
		const { scrollBy, restore } = mockCovered(input);
		input.focus();
		await flush();
		// 700 - (500 - 12)
		// 已滚到底时不滚（iOS 会滚过底部再弹回），先补内边距
		expect(scrollBy.mock.calls).toEqual([[{ top: 212, behavior: 'instant' }]]);
		expect(document.body.style.paddingBottom).toBe('222px');
		input.blur();
		await flush();
		expect(document.body.style.paddingBottom).toBe('10px');
		restore();
	});
});
