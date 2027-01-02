// @vitest-environment jsdom
import { ref } from 'vue';
import { InputNumber, MInputNumber, VcInstance } from '@deot/vc-components';
import { enUS, zhCN } from '@deot/vc-locale';
import { mount } from '@vue/test-utils';

const NULL_VALUE = void 0;
describe('index-number.ts', () => {
	it.each([InputNumber, MInputNumber])('localizes boundary tips using the configured limits: $name', async (component) => {
		const locale = VcInstance.options.locale;
		VcInstance.configure({ locale: zhCN });
		const handleTip = vi.fn();
		const wrapper = mount(component, { props: { min: 2, max: 5, onTip: handleTip } });
		try {
			const input = wrapper.find('input');
			await input.trigger('focus');
			await input.setValue('8');
			await input.trigger('blur');
			expect(handleTip).toHaveBeenLastCalledWith({ type: 'max', message: '数值不能超过5', value: '8', tag: 'input' });
			VcInstance.configure({ locale: enUS });
			await input.trigger('focus');
			await input.setValue('1');
			await input.trigger('blur');
			expect(handleTip).toHaveBeenLastCalledWith({ type: 'min', message: 'Value cannot be less than 2', value: '1', tag: 'input' });
			const minus = wrapper.find(component === InputNumber ? '.vc-input-number__down' : '.vcm-input-number__minus');
			await minus.trigger('click');
			expect(handleTip).toHaveBeenLastCalledWith({ type: 'min', message: 'Cannot decrease further', tag: 'button' });
			await wrapper.setProps({ modelValue: 5 });
			const plus = wrapper.find(component === InputNumber ? '.vc-input-number__up' : '.vcm-input-number__plus');
			await plus.trigger('click');
			expect(handleTip).toHaveBeenLastCalledWith({ type: 'max', message: 'Cannot increase further', tag: 'button' });
		} finally {
			wrapper.unmount();
			VcInstance.configure({ locale });
		}
	});

	it('basic', () => {
		expect(typeof InputNumber).toBe('object');
	});

	it('create', async () => {
		const wrapper = mount(InputNumber, {
			slots: {
				prepend: () => 'any'
			}
		});
		const vm = wrapper.vm as any;

		expect(typeof vm.focus).toBe('function');
		expect(typeof vm.blur).toBe('function');
		expect(typeof vm.click).toBe('function');
		expect(wrapper.classes()).toEqual(['vc-input', 'vc-input-number']);
		await wrapper.find('input').trigger('focus');
		expect(wrapper.classes()).toEqual(['vc-input', 'is-focus', 'vc-input-number']);
		await wrapper.setProps({ disabled: true });
		expect(wrapper.classes()).toEqual(['vc-input', 'is-focus', 'is-disabled', 'vc-input-number']);
		expect(wrapper.find('.vc-input__prepend').text()).toBe('any');
	});

	it('create, m-input-number', async () => {
		const wrapper = mount(MInputNumber);
		const vm = wrapper.vm as any;

		expect(typeof vm.focus).toBe('function');
		expect(typeof vm.blur).toBe('function');
		expect(typeof vm.click).toBe('function');
		expect(wrapper.classes()).toEqual(['vcm-input', 'vcm-input-number', 'is-stepper', 'is-fill', 'is-square']);

		await wrapper.find('input').trigger('focus');
		expect(wrapper.classes()).toEqual(['vcm-input', 'is-focus', 'vcm-input-number', 'is-stepper', 'is-fill', 'is-square']);
		await wrapper.setProps({ disabled: true });
		expect(wrapper.classes()).toEqual(['vcm-input', 'is-focus', 'is-disabled', 'vcm-input-number', 'is-stepper', 'is-fill', 'is-square']);
	});

	it('default: invalid value', async () => {
		const wrapper = mount(InputNumber, {
			props: {
				modelValue: 'any'
			}
		});

		expect(wrapper.find('input').element.value).toBe('any');
	});

	it('event:input', async () => {
		const current = ref('');
		const handleChange = vi.fn((v) => {
			current.value = v;
		});
		const wrapper = mount(InputNumber, {
			props: {
				modelValue: current.value,
				onChange: handleChange
			}
		});
		const input = wrapper.find('input');
		const el = input.element;
		await input.trigger('focus');

		await input.setValue('--');
		expect(el.value).toBe('-');
		expect(current.value).toBe(NULL_VALUE);

		await input.setValue('.');
		expect(el.value).toBe('');
		expect(current.value).toBe(NULL_VALUE);

		await wrapper.setProps({ precision: 2 });
		await input.setValue('.');
		expect(el.value).toBe('0.');
		expect(current.value).toBe(0);

		await input.setValue('0..');
		expect(el.value).toBe('0.');
		expect(current.value).toBe(0);

		await input.setValue('00');
		expect(el.value).toBe('0');
		expect(current.value).toBe(0);

		await input.setValue('abcd');
		expect(el.value).toBe('');
		expect(current.value).toBe(NULL_VALUE);

		await input.setValue('123');
		expect(el.value).toBe('123');
		expect(current.value).toBe(123);
		expect(handleChange).toHaveBeenCalled();
	});

	it('event:blur', async () => {
		const current = ref('1');
		const handleBlur = vi.fn((_, _targetValue, focusValue) => {
			expect(focusValue).toBe('1');
			expect(current.value).toBe(1000);
		});
		const wrapper = mount(() => (
			<InputNumber
				v-model={current.value}
				styleless={true}
				step={1}
				precision={0}
				min={1000}
				clearable={true}
				// @ts-ignore
				onBlur={handleBlur}
			/>
		));

		await wrapper.trigger('focus');
		await wrapper.trigger('blur');
		expect(handleBlur).toHaveBeenCalledTimes(1);
	});

	it('event:blur', async () => {
		const current = ref('');
		const handleChange = vi.fn((v) => {
			current.value = v;
		});
		const wrapper = mount(InputNumber, {
			props: {
				modelValue: current.value,
				onChange: handleChange
			}
		});

		await wrapper.find('input').trigger('blur');
		expect(current.value).toBe(NULL_VALUE);

		await wrapper.setProps({
			required: true
		});

		await wrapper.find('input').trigger('blur');
		expect(current.value).toBe(0);

		await wrapper.setProps({
			min: 1000
		});

		await wrapper.find('input').trigger('blur');
		expect(current.value).toBe(1000);

		await wrapper.setProps({
			max: 9999
		});

		await wrapper.find('input').setValue(10000);
		expect(current.value).toBe(10000);

		await wrapper.find('input').trigger('keyup', { code: 'Enter' });
		expect(current.value).toBe(9999);
	});

	it('event:times', async () => {
		const current = ref(NULL_VALUE);
		const handleFocus = vi.fn();
		const handleBlur = vi.fn();
		const handleInput = vi.fn();
		const handleChange = vi.fn();
		const handleKeydown = vi.fn();
		const handleKeyup = vi.fn();
		const handleKeypress = vi.fn();
		const handleEnter = vi.fn();
		const handlePaste = vi.fn();
		const handleUpdateModelValue = vi.fn((v) => {
			current.value = v;
		});
		const handleClick = vi.fn();

		const wrapper = mount(InputNumber, {
			props: {
				'modelValue': current.value,
				'onFocus': handleFocus,
				'onBlur': handleBlur,
				'onInput': handleInput,
				'onChange': handleChange,
				'onKeydown': handleKeydown,
				'onKeyup': handleKeyup,
				'onKeypress': handleKeypress,
				'onEnter': handleEnter,
				'onPaste': handlePaste,
				'onClick': handleClick,
				'onUpdate:modelValue': handleUpdateModelValue
			}
		});

		const input = wrapper.find('input');
		await input.trigger('focus');
		expect(handleFocus).toHaveBeenCalledTimes(1);

		await input.trigger('blur');
		expect(handleFocus).toHaveBeenCalledTimes(1);

		await input.trigger('keyup', { code: 'Enter' });
		expect(handleKeyup).toHaveBeenCalledTimes(1);
		expect(handleEnter).toHaveBeenCalledTimes(1);

		expect(handleUpdateModelValue).toHaveBeenCalledTimes(0);

		await input.setValue('123');
		expect(handleUpdateModelValue).toHaveBeenCalledTimes(1);
		expect(handleInput).toHaveBeenCalledTimes(1);
		expect(handleChange).toHaveBeenCalledTimes(1);

		await input.trigger('click');
		expect(handleClick).toHaveBeenCalledTimes(1);

		await input.trigger('paste', { clipboardData: { getData: () => '2' } });
		expect(handlePaste).toHaveBeenCalledTimes(1);
	});

	it('event:blur', async () => {
		const current = ref('1');
		const handleBlur = vi.fn((_, _targetValue, focusValue) => {
			expect(focusValue).toBe('1');
			expect(current.value).toBe(1000);
		});
		const wrapper = mount(() => (
			<InputNumber
				v-model={current.value}
				styleless={true}
				step={1}
				precision={0}
				min={1000}
				clearable={true}
				// @ts-ignore
				onBlur={handleBlur}
			/>
		));

		await wrapper.trigger('focus');
		await wrapper.trigger('blur');
		expect(handleBlur).toHaveBeenCalledTimes(1);
	});

	it('event:after:reject', async () => {
		const current = ref('1');
		const handleAfter = vi.fn(() => {
			return Promise.reject();
		});
		const wrapper = mount(() => (
			<InputNumber
				v-model={current.value}
				// @ts-ignore
				onAfter={handleAfter}
			/>
		));

		await wrapper.find('input').setValue(123);
		await wrapper.find('input').trigger('blur');
		expect(handleAfter).toHaveBeenCalledTimes(1);
		expect(current.value).toBe('1');
	});

	it('event:after:resolve', async () => {
		const current = ref('1');
		const handleAfter = vi.fn(() => {
			return Promise.resolve();
		});
		const wrapper = mount(() => (
			<InputNumber
				v-model={current.value}
				// @ts-ignore
				onAfter={handleAfter}
			/>
		));

		await wrapper.find('input').setValue(123);
		await wrapper.find('input').trigger('blur');
		expect(handleAfter).toHaveBeenCalledTimes(1);
		expect(current.value).toBe(123);
	});

	it('event:after:false', async () => {
		const current = ref('1');
		const handleAfter = vi.fn(() => {
			return false;
		});
		const wrapper = mount(() => (
			<InputNumber
				v-model={current.value}
				// @ts-ignore
				onAfter={handleAfter}
			/>
		));

		await wrapper.find('input').setValue(123);
		await wrapper.find('input').trigger('blur');
		expect(handleAfter).toHaveBeenCalledTimes(1);
		expect(current.value).toBe('1');
	});

	it('event:after:debounce', async () => {
		const current = ref('1');
		const handleAfter = vi.fn(() => {
			return Promise.resolve();
		});
		const wrapper = mount(() => (
			<InputNumber
				v-model={current.value}
				// @ts-ignore
				onAfter={handleAfter}
			/>
		));

		const plusEl = wrapper.find('.vc-input-number__up');

		await plusEl.trigger('click');
		await plusEl.trigger('click');
		await plusEl.trigger('click');
		await plusEl.trigger('click');

		expect(current.value).toBe(5);
		await new Promise((_) => { setTimeout(_, 500); });

		expect(handleAfter).toHaveBeenCalledTimes(1);
		expect(current.value).toBe(5);
	});

	it('event:after:debounce:reject', async () => {
		const current = ref('1');
		const handleAfter = vi.fn(() => {
			return Promise.reject();
		});
		const wrapper = mount(() => (
			<InputNumber
				v-model={current.value}
				// @ts-ignore
				onAfter={handleAfter}
			/>
		));

		const plusEl = wrapper.find('.vc-input-number__up');

		await plusEl.trigger('click');
		await plusEl.trigger('click');
		await plusEl.trigger('click');
		await plusEl.trigger('click');

		expect(current.value).toBe(5);
		await new Promise((_) => { setTimeout(_, 500); });

		expect(handleAfter).toHaveBeenCalledTimes(1);
		expect(current.value).toBe('1');
	});

	it('step', async () => {
		const current = ref('');
		const handleChange = vi.fn((v) => {
			current.value = v;
		});
		const wrapper = mount(InputNumber, {
			props: {
				step: 1,
				modelValue: current.value,
				onChange: handleChange
			}
		});
		const plusEl = wrapper.find('.vc-input-number__up');
		const minusEl = wrapper.find('.vc-input-number__down');

		await plusEl.trigger('click');
		expect(current.value).toBe(1);

		await minusEl.trigger('click');
		expect(current.value).toBe(0);
	});

	it('step, m-input-number', async () => {
		const current = ref('');
		const handleChange = vi.fn((v) => {
			current.value = v;
		});
		const wrapper = mount(MInputNumber, {
			props: {
				step: 1,
				max: 1,
				modelValue: current.value,
				onChange: handleChange
			}
		});
		const plusEl = wrapper.find('.vcm-input-number__plus');
		const minusEl = wrapper.find('.vcm-input-number__minus');

		await plusEl.trigger('click');
		expect(current.value).toBe(1);

		await minusEl.trigger('click');
		expect(current.value).toBe(0);
	});

	it('inputmode, m-input-number：不允许负数时弹出数字键盘，有小数位时带小数点，可由 attrs 覆盖', () => {
		const mode = (props: Record<string, any>) => mount(MInputNumber, { props }).find('input').attributes('inputmode');

		expect(mode({})).toBe('numeric');
		expect(mode({ precision: 2 })).toBe('decimal');
		expect(mode({ min: -1 })).toBeUndefined();
		expect(mode({ inputmode: 'text' })).toBe('text');
	});

	it('m-input-number：有步进按钮时带 is-stepper（紧凑的步进器），没有时与 MInput 一致', () => {
		expect(mount(MInputNumber).classes()).toEqual(expect.arrayContaining(['vcm-input', 'vcm-input-number', 'is-stepper']));

		for (const step of [0, false, null]) {
			const wrapper = mount(MInputNumber, { props: { step: step as any } });
			expect(wrapper.classes()).toEqual(expect.arrayContaining(['vcm-input', 'vcm-input-number']));
			expect(wrapper.classes()).not.toContain('is-stepper');
			expect(wrapper.find('.vcm-input-number__plus').exists()).toBe(false);
		}
	});

	it('m-input-number：theme / shape 在根节点输出 is-<theme>、is-<shape>，只在有步进按钮时生效，不透传给原生 input', () => {
		const wrapper = mount(MInputNumber);
		expect(wrapper.classes()).toEqual(expect.arrayContaining(['is-fill', 'is-square']));

		const styled = mount(MInputNumber, { props: { theme: 'border', shape: 'circle' } });
		expect(styled.classes()).toEqual(expect.arrayContaining(['is-border', 'is-circle']));
		expect(styled.find('input').attributes('theme')).toBeUndefined();
		expect(styled.find('input').attributes('shape')).toBeUndefined();

		const stepless = mount(MInputNumber, { props: { step: false, theme: 'border', shape: 'circle' } });
		expect(stepless.classes()).not.toContain('is-border');
		expect(stepless.classes()).not.toContain('is-circle');
	});

	it('step:0, m-input-number', async () => {
		const wrapper = mount(MInputNumber, {
			props: {
				step: 0,
			}
		});

		expect(wrapper.find('.vcm-input-number__plus').exists()).toBeFalsy();
	});

	it('event: plus / minus', async () => {
		const current = ref(1);
		const wrapper = mount(() => {
			return (
				<InputNumber
					v-model={current.value}
					min={0}
					max={2}
					// @ts-ignore
					onPlus={() => current.value += 2}
					onMinus={() => current.value -= 2}
				/>
			);
		});
		const plusEl = wrapper.find('.vc-input-number__up');
		const minusEl = wrapper.find('.vc-input-number__down');

		// 脱离min的限制
		await minusEl.trigger('click');
		expect(current.value).toBe(-1);

		await plusEl.trigger('click');
		expect(current.value).toBe(1);

		// 脱离max的限制
		await plusEl.trigger('click');
		expect(current.value).toBe(3);

		await plusEl.trigger('click');
		expect(current.value).toBe(5);
	});

	it('step: max', async () => {
		const current = ref(2);
		const handleTip = vi.fn();
		const wrapper = mount(() => {
			return (
				<InputNumber
					v-model={current.value}
					min={0}
					max={2}
					// @ts-ignore
					onTip={handleTip}
				/>
			);
		});
		const plusEl = wrapper.find('.vc-input-number__up');
		await plusEl.trigger('click');
		expect(current.value).toBe(2);
		expect(handleTip).toBeCalledTimes(1);
	});

	it('step: min', async () => {
		const current = ref(0);
		const handleTip = vi.fn();
		const wrapper = mount(() => {
			return (
				<InputNumber
					v-model={current.value}
					// @ts-ignore
					onTip={handleTip}
				/>
			);
		});
		const minusEl = wrapper.find('.vc-input-number__down');
		await minusEl.trigger('click');
		expect(current.value).toBe(0);
		expect(handleTip).toBeCalledTimes(1);
	});

	it('step: default invalid', async () => {
		const current = ref('a');
		const handleChange = vi.fn((v) => {
			current.value = v;
		});
		const wrapper = mount(InputNumber, {
			props: {
				step: 1,
				modelValue: current.value,
				onChange: handleChange
			}
		});
		const plusEl = wrapper.find('.vc-input-number__up');
		const minusEl = wrapper.find('.vc-input-number__down');

		await plusEl.trigger('click');
		expect(current.value).toBe(NULL_VALUE);

		// 禁用无法输入
		await minusEl.trigger('click');
		expect(current.value).toBe(0);

		await plusEl.trigger('click');
		expect(current.value).toBe(1);

		await minusEl.trigger('click');
		expect(current.value).toBe(0);
	});

	it('controlled', async () => {
		const wrapper = mount(InputNumber, {
			props: {
				controlled: true
			}
		});
		await wrapper.find('input').setValue('123');
		await wrapper.find('input').trigger('blur');
		expect(wrapper.find('input').element.value).toBe('');

		await wrapper.setProps({
			modelValue: '12'
		});
		await wrapper.find('input').trigger('blur');
		expect(wrapper.find('input').element.value).toBe('12');
	});
});

describe('InputNumber plaintext', () => {
	it('内容与输入框一致（按 precision 补零），不带步进按钮，min / step 等不落成 span 的属性', () => {
		const wrapper = mount(() => (
			<InputNumber modelValue={5} precision={2} min={0} step={1} plaintext class="custom">
				{{ append: () => ' 件' }}
			</InputNumber>
		));
		expect(wrapper.element.tagName).toBe('SPAN');
		expect(wrapper.classes()).toEqual(['vc-input-plaintext', 'custom']);
		expect(wrapper.text()).toBe('5.00 件');
		expect(wrapper.find('.vc-input-number__icon').exists()).toBe(false);
		expect(wrapper.attributes('min')).toBeUndefined();
		expect(wrapper.attributes('step')).toBeUndefined();
		wrapper.unmount();

		const empty = mount(() => (<InputNumber plaintext extra="-" />));
		expect(empty.text()).toBe('-');
		empty.unmount();
	});

	it('MInputNumber：不带加减按钮', () => {
		const wrapper = mount(() => (<MInputNumber modelValue={0} plaintext />));
		expect(wrapper.classes()).toEqual(['vcm-input-plaintext']);
		expect(wrapper.text()).toBe('0');
		expect(wrapper.find('.vcm-input-number__plus').exists()).toBe(false);
		wrapper.unmount();
	});
});

describe('InputNumber emits', () => {
	it.each([InputNumber, MInputNumber])('声明 Input 的事件与 tip，未接管的事件照常转发：$name', async (component) => {
		expect(component.emits).toMatchObject({ clear: null, keydown: null, tip: null });
		const onKeydown = vi.fn();
		const wrapper = mount(component, { props: { modelValue: 1, onKeydown } });

		await wrapper.find('input').trigger('keydown', { key: 'a' });
		expect(onKeydown).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});
});

describe('InputNumber before 拒绝 = 不步进', () => {
	it('与 after 一致：拒绝时不更新值，且不产生未处理的拒绝', async () => {
		const unhandled = vi.fn();
		process.on('unhandledRejection', unhandled);
		const onUpdate = vi.fn();
		const wrapper = mount(InputNumber, {
			props: { 'modelValue': 1, 'step': 1, 'onUpdate:modelValue': onUpdate, 'onBefore': () => Promise.reject(new Error('x')) } as any
		});

		await wrapper.find('.vc-input-number__up').trigger('click');
		await new Promise(resolve => setTimeout(resolve, 20));

		expect(onUpdate).not.toHaveBeenCalled();
		expect(unhandled).not.toHaveBeenCalled();
		process.off('unhandledRejection', unhandled);
		wrapper.unmount();
	});
});

describe('InputNumber separator', () => {
	const COMPONENTS = [InputNumber, MInputNumber];

	const setup = (component: any, props: Record<string, any> = {}) => {
		const wrapper = mount(component, { attachTo: document.body, props: { step: 0, separator: ',', ...props } });
		onTestFinished(() => wrapper.unmount());
		const input = wrapper.find('input');
		const el = input.element as HTMLInputElement;
		const last = () => (wrapper.emitted('update:modelValue') || []).at(-1)?.[0];

		// 用 | 表示光标：type('1,2|34') 模拟浏览器改好文字、光标后派发的 input 事件
		const type = async (text: string, inputType = 'insertText') => {
			const caret = text.indexOf('|');
			el.value = text.replace('|', '');
			el.setSelectionRange(caret, caret);
			await input.trigger('input', { inputType });
		};
		const view = () => `${el.value.slice(0, el.selectionStart!)}|${el.value.slice(el.selectionStart!)}`;
		return { wrapper, input, el, last, type, view };
	};

	it.each(COMPONENTS)('粘贴小数：precision 为 0 时丢弃小数部分，手动输入的小数点只是忽略：$name', async (component) => {
		const { el, last, type, view } = setup(component, { separator: '' });
		await type('1234.56|', 'insertFromPaste');
		expect(el.value).toBe('1234');
		expect(last()).toBe(1234);

		await type('12.|34');
		expect(view()).toBe('12|34');
		expect(last()).toBe(1234);
	});

	it.each(COMPONENTS)('边输入边分组，绑定值不含分隔符：$name', async (component) => {
		const { el, last, type, view, wrapper } = setup(component, { precision: 2, min: -1e10 });
		for (const [text, result] of [
			['123|', '123|'],
			['1234|', '1,234|'],
			['1,2345|', '12,345|'],
			['12,3456|', '123,456|'],
			['123,4567|', '1,234,567|'],
			['1,234,567.|', '1,234,567.|'],
			['1,234,567.8912|', '1,234,567.89|'],
			['-|', '-|'],
			['-1234|', '-1,234|']
		]) {
			await type(text);
			expect(view()).toBe(result);
		}
		expect(last()).toBe(-1234);
		for (const name of ['separator', 'precision', 'trimzeros', 'output', 'nullvalue']) {
			expect(el.hasAttribute(name)).toBe(false);
		}

		await wrapper.setProps({ output: 'string' });
		await type('9876|');
		expect(last()).toBe('9876');
	});

	it.each(COMPONENTS)('光标留在刚编辑的位置：$name', async (component) => {
		const { last, type, view } = setup(component, { precision: 2 });
		await type('1234567|');
		await type('1,29|34,567');
		expect(view()).toBe('12,9|34,567');
		await type('12,|34,567', 'deleteContentBackward');
		expect(view()).toBe('1,2|34,567');
		// 非法字符：值不变，光标不跳到末尾
		await type('1,2a|34,567');
		expect(view()).toBe('1,2|34,567');
		// 开头补 0
		await type('.|');
		expect(view()).toBe('0.|');
		await type('。|');
		expect(view()).toBe('0.|');
		expect(last()).toBe(0);
	});

	it.each(COMPONENTS)('在分隔符旁删除时，删掉相邻的数字：$name', async (component) => {
		const { last, type, view } = setup(component);
		await type('1234567|');
		// 1,234,|567 退格
		await type('1,234|567', 'deleteContentBackward');
		expect(view()).toBe('123|,567');
		expect(last()).toBe(123567);
		// 123|,567 Delete
		await type('123|567', 'deleteContentForward');
		expect(view()).toBe('12,3|67');
		expect(last()).toBe(12367);
		// 普通删除只删一个
		await type('12,3|7', 'deleteContentForward');
		expect(view()).toBe('1,23|7');
	});

	it.each(COMPONENTS)('粘贴带分隔符的文字：$name', async (component) => {
		const { el, last, type } = setup(component, { precision: 2 });
		await type('1,234,567.89|', 'insertFromPaste');
		expect(el.value).toBe('1,234,567.89');
		expect(last()).toBe(1234567.89);
	});

	it.each(COMPONENTS)('聚焦、失焦保留分组，blur 的值与聚焦时的值都不含分隔符：$name', async (component) => {
		const { wrapper, el, input, type } = setup(component, { modelValue: 1234567, max: 5000 });
		expect(el.value).toBe('1,234,567');
		await input.trigger('focus');
		expect(el.value).toBe('1,234,567');
		await type('6000|');
		await input.trigger('blur');
		await Promise.resolve();
		await wrapper.vm.$nextTick();
		expect(el.value).toBe('5,000');
		expect(wrapper.emitted('blur')![0].slice(1)).toEqual([5000, 1234567]);
	});

	it.each(COMPONENTS)('外部改值、步进、after 回滚都按分组显示：$name', async (component) => {
		const onAfter = vi.fn(() => false);
		const current = ref<any>(999);
		const wrapper = mount(() => (<component v-model={current.value} separator="," {...{ onAfter }} />));
		onTestFinished(() => wrapper.unmount());
		const input = wrapper.find('input');
		await wrapper.find(component === InputNumber ? '.vc-input-number__up' : '.vcm-input-number__plus').trigger('click');
		expect(current.value).toBe(1000);
		expect(input.element.value).toBe('1,000');

		await input.trigger('focus');
		await input.setValue('23456');
		expect(input.element.value).toBe('23,456');
		await input.trigger('blur');
		expect(current.value).toBe(999);
		expect(input.element.value).toBe('999');
	});

	it.each(COMPONENTS)('分隔符不占 maxlength：$name', async (component) => {
		const { wrapper, el, type } = setup(component, { maxlength: 7 });
		expect(el.maxLength).toBe(7);
		await type('1234567|');
		expect(el.value).toBe('1,234,567');
		expect(el.maxLength).toBe(9);

		await wrapper.setProps({ maxlength: 4, bytes: true });
		expect(el.maxLength).toBe(10);
		// 非 ASCII 的分隔符同样不占长度
		await wrapper.setProps({ separator: '\u00a0' });
		expect(el.maxLength).toBe(10);
	});

	it.each(COMPONENTS)('清空、非数字初始值、指数形式：$name', async (component) => {
		const { wrapper, el, last } = setup(component, { modelValue: 1234, clearable: true });
		await wrapper.find('[class*="icon-clear"]').trigger('mousedown');
		expect(last()).toBe(NULL_VALUE);
		expect(el.value).toBe('');

		expect(setup(component, { modelValue: 'any' }).el.value).toBe('any');
		expect(setup(component, { modelValue: 1e21 }).el.value).toBe('1,000,000,000,000,000,000,000');
	});

	it.each(COMPONENTS)('自定义分隔符与 plaintext：$name', async (component) => {
		const { type, view, last } = setup(component, { separator: ' ' });
		await type('1 2345|');
		expect(view()).toBe('12 345|');
		expect(last()).toBe(12345);

		const wrapper = mount(component as any, { props: { plaintext: true, modelValue: -1234.5, separator: ',' } });
		onTestFinished(() => wrapper.unmount());
		expect(wrapper.text()).toBe('-1,234.5');
		expect(wrapper.attributes('separator')).toBeUndefined();
	});
});

describe('InputNumber controlled', () => {
	const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0));
	const mountRejected = (props: Record<string, any> = {}) => {
		const calls: any[] = [];
		const wrapper = mount(() => (
			// @ts-ignore
			<InputNumber modelValue={5} controlled {...props} onUpdate:modelValue={(v: any) => calls.push(v)} />
		));
		return { wrapper, calls, input: wrapper.find('input') };
	};

	it('没有被接受：回车、失焦不重复请求同一个值，失焦后显示 modelValue；重新输入时再次请求', async () => {
		const { wrapper, calls, input } = mountRejected();
		await input.trigger('focus');
		await input.setValue('7');
		expect(input.element.value).toBe('7');
		await input.trigger('keyup', { code: 'Enter' });
		await flush();
		await input.trigger('blur');
		await flush();
		expect(calls).toEqual([7]);
		expect(input.element.value).toBe('5');

		await input.trigger('focus');
		await input.setValue('7');
		await input.trigger('blur');
		await flush();
		expect(calls).toEqual([7, 7]);
		wrapper.unmount();
	});

	it('没有被接受：失焦时校正过的值仍会请求，改回原值后再输入也会请求', async () => {
		const { wrapper, calls, input } = mountRejected({ max: 10 });
		await input.trigger('focus');
		await input.setValue('70');
		await input.setValue('5');
		await input.setValue('70');
		await input.trigger('blur');
		await flush();
		expect(calls).toEqual([70, 70, 10]);
		wrapper.unmount();
	});

	it('没有被接受：每次点击步进按钮都请求', async () => {
		const { wrapper, calls } = mountRejected();
		await wrapper.find('.vc-input-number__up').trigger('click');
		await flush();
		await wrapper.find('.vc-input-number__up').trigger('click');
		await flush();
		expect(calls).toEqual([6, 6]);
		wrapper.unmount();
	});

	it('使用中改为受控：回到 modelValue', async () => {
		const wrapper = mount(InputNumber, { props: { modelValue: 5 } });
		const input = wrapper.find('input');
		await input.trigger('focus');
		await input.setValue('7');
		await input.trigger('blur');
		await flush();
		expect(input.element.value).toBe('7');
		await wrapper.setProps({ controlled: true });
		expect(input.element.value).toBe('5');
		wrapper.unmount();
	});
});
