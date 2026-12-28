// @vitest-environment jsdom

import { nextTick, ref } from 'vue';
import type { Ref } from 'vue';
import { Form, FormItem, InputCode, MInputCode, MVirtualKeyboard } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { Utils } from '@deot/dev-test';

type Wrapper = ReturnType<typeof mount<any>>;

const getInput = (wrapper: Wrapper) => wrapper.find('input').element as HTMLInputElement;
const getChars = (wrapper: Wrapper) => wrapper.findAll('.vc-input-code__cell').map(i => i.text()).join('|');
const getRange = (wrapper: Wrapper) => [getInput(wrapper).selectionStart, getInput(wrapper).selectionEnd];
const getActive = (wrapper: Wrapper) => wrapper.findAll('.vc-input-code__cell')
	.map((i, index) => (i.classes('is-active') ? index : -1))
	.filter(i => i > -1);

const render = (props: Record<string, any> = {}, value: Ref<any> = ref(''), slots?: any) => {
	const wrapper = mount(() => (
		<InputCode
			{...props}
			modelValue={value.value}
			onUpdate:modelValue={(v: string) => (value.value = v)}
		>
			{ slots }
		</InputCode>
	), { attachTo: document.body }) as Wrapper;
	const code = wrapper.findComponent(InputCode) as Wrapper;
	return { wrapper, code, value };
};

const focus = async (wrapper: Wrapper) => {
	getInput(wrapper).focus();
	await Utils.sleep(5);
};

// 像浏览器一样改动输入框：先派发 beforeinput，改动后派发 input
const edit = async (wrapper: Wrapper, inputType: string, data: string | null, change: (el: HTMLInputElement) => void) => {
	const el = getInput(wrapper);
	el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType, data }));
	change(el);
	el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data }));
	await nextTick();
};
const type = (wrapper: Wrapper, text: string) => edit(wrapper, 'insertText', text, (el) => {
	el.setRangeText(text, el.selectionStart!, el.selectionEnd!, 'end');
});
const backspace = (wrapper: Wrapper) => edit(wrapper, 'deleteContentBackward', null, (el) => {
	const { selectionStart: start, selectionEnd: end } = el;
	el.setRangeText('', start === end ? Math.max(0, start! - 1) : start!, end!, 'end');
});
const keydown = async (wrapper: Wrapper, key: string, options: KeyboardEventInit = {}) => {
	const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
	getInput(wrapper).dispatchEvent(e);
	await nextTick();
	return e;
};
const paste = async (wrapper: Wrapper, text: string) => {
	const e = new Event('paste', { bubbles: true, cancelable: true });
	Object.assign(e, { clipboardData: { getData: () => text } });
	getInput(wrapper).dispatchEvent(e);
	await nextTick();
	return e;
};

describe('input-code', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('basic', () => {
		expect(typeof InputCode).toBe('object');
		expect(typeof MInputCode).toBe('object');

		const { code } = render({ 'maxlength': 4, 'class': 'custom', 'id': 'root', 'inputId': 'field', 'name': 'code', 'aria-label': '验证码' });
		expect(code.classes()).toEqual(expect.arrayContaining(['vc-input-code', 'is-medium', 'is-border', 'custom']));
		expect(code.attributes('id')).toBe('root');
		expect(code.findAll('.vc-input-code__cell').length).toBe(4);
		expect(code.findAll('input').length).toBe(1);

		const input = code.find('input');
		expect(input.attributes()).toMatchObject({
			'id': 'field',
			'name': 'code',
			'aria-label': '验证码',
			'type': 'text',
			'autocomplete': 'one-time-code',
			'inputmode': 'numeric'
		});
	});

	it('mobile, marker class', () => {
		const wrapper = mount(MInputCode, { props: { modelValue: '12' } });
		expect(wrapper.classes()).toEqual(expect.arrayContaining(['vc-input-code', 'vcm-input-code']));
		expect(getChars(wrapper)).toBe('1|2||||');
	});

	it('type, fills cell by cell and completes', async () => {
		const onComplete = vi.fn();
		const onChange = vi.fn();
		const { code, value } = render({ maxlength: 3, onComplete, onChange });
		await focus(code);
		expect(getActive(code)).toEqual([0]);
		expect(code.find('.vc-input-code__caret').exists()).toBe(true);

		await type(code, '0');
		expect(value.value).toBe('0');
		expect(getActive(code)).toEqual([1]);
		await type(code, '2');
		expect(onComplete).not.toHaveBeenCalled();
		await type(code, '3');
		expect(value.value).toBe('023');
		expect(onComplete.mock.calls).toEqual([['023']]);
		expect(onChange).toHaveBeenCalledTimes(3);

		// 填满后停在最后一格，再输入即替换，并再次触发
		expect(getRange(code)).toEqual([2, 3]);
		await type(code, '9');
		expect(value.value).toBe('029');
		expect(onComplete).toHaveBeenLastCalledWith('029');
		expect(onComplete).toHaveBeenCalledTimes(2);

		// 内容没有变化时不重复触发
		await type(code, '9');
		expect(onComplete).toHaveBeenCalledTimes(2);
	});

	it('pattern, rejected characters keep the value and the selection', async () => {
		const { code, value } = render({}, ref('1234'));
		await focus(code);
		await keydown(code, 'Home');
		expect(getRange(code)).toEqual([0, 1]);
		await type(code, 'a');
		expect(value.value).toBe('1234');
		expect(getInput(code).value).toBe('1234');
		expect(getRange(code)).toEqual([0, 1]);

		await type(code, '9');
		expect(value.value).toBe('9234');
		// 没填满：回到第一个空格子
		expect(getRange(code)).toEqual([4, 4]);
	});

	it('pattern, letters use the text keyboard and ignore lastIndex', async () => {
		const { code, value } = render({ maxlength: 4, pattern: /[a-z\d]/gi });
		expect(getInput(code).getAttribute('inputmode')).toBe('text');
		await focus(code);
		for (const char of 'aB1-c') await type(code, char);
		expect(value.value).toBe('aB1c');
	});

	it('pattern, function by position', async () => {
		const pattern = vi.fn(({ value, index }: { value: string; index: number }) => (index ? /\d/ : /[a-z]/i).test(value));
		const { code, value } = render({ maxlength: 4, pattern });
		expect(getInput(code).getAttribute('inputmode')).toBe('text');
		await focus(code);
		await type(code, '1');
		expect(value.value).toBe('');
		await type(code, 'a');
		await type(code, 'b');
		expect(value.value).toBe('a');
		await type(code, '1');
		expect(value.value).toBe('a1');
		expect(pattern).toHaveBeenLastCalledWith({ value: '1', index: 1 });

		// 跳过的字符不占位置
		await keydown(code, 'Home');
		await paste(code, '9-b x2y34');
		expect(value.value).toBe('b234');
	});

	it('paste, filters before truncating and drops what follows the current cell', async () => {
		const onPaste = vi.fn();
		const onComplete = vi.fn();
		const { code, value } = render({ onPaste, onComplete });
		await focus(code);
		const e = await paste(code, ' 123-456 789');
		expect(e.defaultPrevented).toBe(true);
		expect(value.value).toBe('123456');
		expect(onPaste.mock.calls[0][1]).toBe(' 123-456 789');
		expect(onComplete).toHaveBeenCalledTimes(1);
		expect(code.findAll<HTMLElement>('.vc-input-code__char').map(i => i.element.style.animationDelay))
			.toEqual(['', '30ms', '60ms', '90ms', '120ms', '150ms']);

		await keydown(code, 'Home');
		await keydown(code, 'ArrowRight');
		await paste(code, '99');
		expect(value.value).toBe('199');
		expect(getRange(code)).toEqual([3, 3]);

		await paste(code, 'abc');
		expect(value.value).toBe('199');
	});

	it('autofill, takes the whole value without focus', async () => {
		const onComplete = vi.fn();
		const { code, value } = render({ onComplete }, ref('12'));
		await code.find('input').setValue('654321');
		expect(value.value).toBe('654321');
		expect(onComplete).toHaveBeenCalledWith('654321');

		await code.find('input').setValue('');
		expect(value.value).toBe('');
	});

	it('backspace, only deletes from the end', async () => {
		const { code, value } = render({}, ref('123456'));
		await focus(code);
		await backspace(code);
		expect(value.value).toBe('12345');
		expect(getActive(code)).toEqual([5]);
		await backspace(code);
		expect(value.value).toBe('1234');

		// 中间的格子不删除，后面的字符不会错位
		await keydown(code, 'ArrowLeft');
		await keydown(code, 'ArrowLeft');
		expect(getActive(code)).toEqual([2]);
		await backspace(code);
		expect(value.value).toBe('1234');
		expect(getInput(code).value).toBe('1234');
		expect(getActive(code)).toEqual([2]);

		// 最后一个有字符的格子可以删除
		await keydown(code, 'ArrowRight');
		await backspace(code);
		expect(value.value).toBe('123');
		expect(getActive(code)).toEqual([3]);

		// 全选后删除
		getInput(code).setSelectionRange(0, 3);
		await backspace(code);
		expect(value.value).toBe('');
		expect(getActive(code)).toEqual([0]);
	});

	it('retype from the middle once filled', async () => {
		const { code, value } = render({ maxlength: 3 }, ref('123'));
		await focus(code);
		await keydown(code, 'Home');
		for (const char of '789') await type(code, char);
		expect(value.value).toBe('789');
		expect(getRange(code)).toEqual([2, 3]);
	});

	it('keyboard, arrows and native shortcuts', async () => {
		const onEnter = vi.fn();
		const onKeydown = vi.fn();
		const { code } = render({ onEnter, onKeydown }, ref('123'));
		await focus(code);
		await keydown(code, 'ArrowRight');
		expect(getActive(code)).toEqual([3]);
		await keydown(code, 'Home');
		await keydown(code, 'ArrowLeft');
		expect(getActive(code)).toEqual([0]);
		await keydown(code, 'End');
		expect(getActive(code)).toEqual([3]);

		expect((await keydown(code, 'ArrowLeft', { shiftKey: true })).defaultPrevented).toBe(false);
		expect((await keydown(code, 'a')).defaultPrevented).toBe(false);
		expect(onKeydown).toHaveBeenCalledTimes(6);

		await code.find('input').trigger('keyup', { key: 'Enter' });
		expect(onEnter).toHaveBeenCalledTimes(1);
	});

	it('select all, highlights every filled cell and is replaced by typing', async () => {
		const { code, value } = render({}, ref('123'));
		await focus(code);
		getInput(code).setSelectionRange(0, 3);
		document.dispatchEvent(new Event('selectionchange'));
		await nextTick();
		expect(getActive(code)).toEqual([0, 1, 2]);

		await keydown(code, 'ArrowLeft');
		expect(getActive(code)).toEqual([0]);

		getInput(code).setSelectionRange(0, 3);
		await type(code, '9');
		expect(value.value).toBe('9');
		expect(getActive(code)).toEqual([1]);

		// 光标落在字符之间时，选中它后面的一位
		getInput(code).setSelectionRange(0, 0);
		document.dispatchEvent(new Event('selectionchange'));
		await nextTick();
		expect(getRange(code)).toEqual([0, 1]);
	});

	it('pointer, selects the nearest cell', async () => {
		const { code } = render({}, ref('1234'));
		code.findAll('.vc-input-code__cell').forEach((cell, i) => {
			cell.element.getBoundingClientRect = () => ({ left: i * 40, right: i * 40 + 32 } as DOMRect);
		});
		const input = getInput(code);
		const press = async (x: number, pointerType = 'mouse') => {
			const pointer = new MouseEvent('pointerdown', { bubbles: true });
			Object.assign(pointer, { pointerType });
			input.dispatchEvent(pointer);
			const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: x });
			input.dispatchEvent(down);
			pointerType === 'touch' && input.focus();
			input.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, detail: 1 }));
			await nextTick();
			return down.defaultPrevented;
		};
		expect(await press(50)).toBe(true);
		expect(document.activeElement).toBe(input);
		expect(getActive(code)).toEqual([1]);
		// 间距归最近的一格
		await press(74);
		expect(getActive(code)).toEqual([1]);
		await press(78);
		expect(getActive(code)).toEqual([2]);
		// 空格子停在第一个空位
		await press(500);
		expect(getActive(code)).toEqual([4]);
		// 触屏留给浏览器聚焦
		expect(await press(0, 'touch')).toBe(false);
		expect(getActive(code)).toEqual([0]);
	});

	it('modelValue, number, external updates', async () => {
		const onComplete = vi.fn();
		const value = ref<any>(12);
		const { code } = render({ onComplete, maxlength: 4 }, value);
		expect(getChars(code)).toBe('1|2||');
		await focus(code);
		await type(code, '3');
		expect(value.value).toBe('123');
		expect(code.findAll('.is-enter').length).toBe(1);

		value.value = '987654';
		await nextTick();
		expect(getChars(code)).toBe('9|8|7|6');
		expect(onComplete).not.toHaveBeenCalled();
		expect(code.findAll('.is-enter').length).toBe(0);

		value.value = undefined;
		await nextTick();
		expect(getChars(code)).toBe('|||');
		expect(getActive(code)).toEqual([0]);
	});

	it('modelValue, rewriting the value keeps the position', async () => {
		const value = ref('ABC');
		const wrapper = mount(() => (
			<InputCode
				pattern={/[a-z]/i}
				modelValue={value.value}
				onUpdate:modelValue={(v: string) => (value.value = v.toUpperCase())}
			/>
		), { attachTo: document.body }) as Wrapper;
		await focus(wrapper);
		await keydown(wrapper, 'Home');
		await type(wrapper, 'x');
		await nextTick();
		expect(getInput(wrapper).value).toBe('XBC');
		expect(getRange(wrapper)).toEqual([3, 3]);
	});

	it('composition, rejected and accepted text', async () => {
		const { code, value } = render({ maxlength: 3, pattern: /[a-z]/ }, ref('a'));
		await focus(code);
		const el = getInput(code);
		const compose = async (raw: string) => {
			el.value = raw;
			el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }));
			await nextTick();
		};
		const end = async (raw: string) => {
			el.value = raw;
			el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
			await nextTick();
		};

		// 组合期间不改写输入框
		el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
		await compose('a你');
		expect(el.value).toBe('a你');
		expect(value.value).toBe('a');
		await end('a你');
		expect(el.value).toBe('a');
		expect(value.value).toBe('a');

		// 逐个字母组合：随输入显示，可以删回去
		el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
		await compose('ab');
		expect(value.value).toBe('ab');
		await compose('a');
		expect(value.value).toBe('a');
		await compose('ab');
		await compose('abc');
		expect(value.value).toBe('abc');
		await end('abc');
		expect(value.value).toBe('abc');
	});

	it('type password, never renders the value', async () => {
		const { code } = render({ type: 'password' }, ref('123'));
		expect(getInput(code).type).toBe('password');
		expect(getChars(code)).toBe('|||||');
		expect(code.findAll('.vc-input-code__dot').length).toBe(3);
	});

	it('placeholder, one for all or by position', async () => {
		const { code } = render({ maxlength: 3, placeholder: '-' }, ref('1'));
		expect(getChars(code)).toBe('1|-|-');
		await focus(code);
		// 光标所在的格子不显示占位
		expect(getChars(code)).toBe('1||-');

		const { code: other } = render({ maxlength: 3, placeholder: 'abc' });
		expect(getChars(other)).toBe('a|b|c');
	});

	it('separator, skips empty content and the last cell', () => {
		const separator = vi.fn(({ index }: { index: number }) => (index === 1 ? '-' : null));
		const { code } = render({ maxlength: 4 }, ref(''), { separator });
		expect(code.findAll('.vc-input-code__separator').length).toBe(1);
		expect(separator.mock.calls.map(i => i[0].index)).toEqual([0, 1, 2]);
	});

	it('disabled and readonly', async () => {
		const { code: disabled } = render({ disabled: true });
		expect(getInput(disabled).disabled).toBe(true);
		expect(disabled.classes()).toContain('is-disabled');

		const { code: readonly, value } = render({ readonly: true }, ref('12'));
		await focus(readonly);
		expect(readonly.classes()).toContain('is-focus');
		expect(readonly.find('.vc-input-code__caret').exists()).toBe(false);
		await paste(readonly, '34');
		expect(value.value).toBe('12');
	});

	it('error, shakes only when it turns on', async () => {
		const error = ref(true);
		const wrapper = mount(() => <InputCode error={error.value} />) as Wrapper;
		const code = wrapper.findComponent(InputCode) as Wrapper;
		expect(code.classes()).toContain('is-error');
		expect(code.classes()).not.toContain('is-shake');
		expect(code.find('input').attributes('aria-invalid')).toBe('true');

		error.value = false;
		await nextTick();
		error.value = true;
		await nextTick();
		expect(code.classes()).toContain('is-shake');
		// 格子内的动画冒泡上来时不结束
		await code.find('.vc-input-code__cell').trigger('animationend');
		expect(code.classes()).toContain('is-shake');
		await code.trigger('animationend');
		expect(code.classes()).not.toContain('is-shake');
	});

	it('error, reduced motion', async () => {
		const original = window.matchMedia;
		window.matchMedia = (() => ({ matches: true })) as any;
		const error = ref(false);
		const wrapper = mount(() => <InputCode error={error.value} />) as Wrapper;
		error.value = true;
		await nextTick();
		expect(wrapper.find('.is-error').exists()).toBe(true);
		expect(wrapper.find('.is-shake').exists()).toBe(false);
		window.matchMedia = original;
	});

	it('form, follows the validation result', async () => {
		const model = ref({ code: '' });
		const form = ref<any>();
		const rules = { code: [{ required: true, message: '必填', trigger: 'change' }] };
		const wrapper = mount(() => (
			<Form ref={form} model={model.value} rules={rules}>
				<FormItem prop="code">
					<InputCode v-model={model.value.code} />
				</FormItem>
			</Form>
		), { attachTo: document.body }) as Wrapper;
		const code = wrapper.findComponent(InputCode) as Wrapper;
		await form.value.validate({ scroll: false }).catch(() => {});
		await nextTick();
		expect(code.classes()).toContain('is-error');

		await focus(code);
		await type(code, '1');
		await Utils.expectByPolling(() => code.classes().includes('is-error'), false);
	});

	it('focus and blur', async () => {
		const onFocus = vi.fn();
		const onBlur = vi.fn();
		const { code, wrapper } = render({ onFocus, onBlur }, ref('1'));
		(code.vm as any).focus();
		await Utils.sleep(5);
		await type(code, '2');
		(code.vm as any).blur();
		await nextTick();
		expect(onFocus.mock.calls[0][1]).toBe('1');
		expect(onBlur.mock.calls[0].slice(1)).toEqual(['12', '1']);
		expect(getActive(code)).toEqual([]);
		wrapper.unmount();
	});

	it('virtual keyboard, types and deletes', async () => {
		const value = ref('');
		const onComplete = vi.fn();
		const wrapper = mount(() => (
			<MVirtualKeyboard>
				<MInputCode v-model={value.value} maxlength={3} onComplete={onComplete} />
			</MVirtualKeyboard>
		), { attachTo: document.body }) as Wrapper;
		await focus(wrapper);
		expect(getInput(wrapper).getAttribute('inputmode')).toBe('none');

		const press = async (label: string) => {
			const key = [...document.querySelectorAll<HTMLElement>('.vcm-virtual-keyboard__key')]
				.find(i => (label === 'Backspace' ? i.classList.contains('is-backspace') : i.textContent === label))!;
			const e = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });
			key.dispatchEvent(e);
			await nextTick();
		};
		await press('1');
		await press('2');
		await press('3');
		expect(value.value).toBe('123');
		expect(onComplete).toHaveBeenCalledWith('123');
		await press('4');
		expect(value.value).toBe('124');
		await press('Backspace');
		expect(value.value).toBe('12');
		wrapper.unmount();
	});
});
