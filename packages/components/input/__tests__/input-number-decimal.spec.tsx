// @vitest-environment jsdom
import { InputNumber, MInputNumber } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { add, compare, expand, formatZeros } from '../input-number/decimal';

const BIG = '12345678901234567891';
const flush = () => new Promise(resolve => setTimeout(resolve));

describe('decimal', () => {
	it.each([
		[1e-7, '0.0000001'],
		[-1.25e-7, '-0.000000125'],
		[1e21, '1000000000000000000000'],
		['1.5e3', '1500'],
		['1.2345e2', '123.45'],
		['.5E1', '5'],
		['0e5', '0'],
		['1e-999', '0'],
		['1e999', '1e999'],
		[0.1, 0.1],
		['1.10', '1.10'],
		['', ''],
		[undefined, undefined]
	])('expand: %s -> %s', (value, expected) => {
		expect(expand(value)).toBe(expected);
	});

	it.each([
		[10.9, '10.90', '10.9'],
		['10.90', '10.90', '10.9'],
		[10, '10.00', '10'],
		['10.', '10.00', '10'],
		['10.905', '10.905', '10.905'],
		['10.9000', '10.9000', '10.9'],
		[-0.5, '-0.50', '-0.5'],
		[1e21, '1000000000000000000000.00', '1000000000000000000000'],
		['100', '100.00', '100'],
		['', '', ''],
		['-', '-', '-'],
		['a', 'a', 'a'],
		[null, null, null],
		[undefined, undefined, undefined]
	])('formatZeros: %s -> %s / %s', (value, padded, trimmed) => {
		expect(formatZeros(value, 2, false)).toBe(padded);
		expect(formatZeros(value, 2, true)).toBe(trimmed);
	});

	it.each([
		[0.1, 0.2, 0.3],
		[0.3, -0.1, 0.2],
		[0.1, -0.1, 0],
		[1, -1.05, -0.05],
		[1e-7, 2e-7, 3e-7],
		['1.10', 0.1, 1.2],
		['', 1, 1],
		[null, 1, 1],
		[' 5', 1, 6],
		[BIG, 1, '12345678901234567892'],
		[`-${BIG}`, 1, '-12345678901234567890'],
		['0.12345678901234567891', 1, '1.12345678901234567891'],
		['9'.repeat(400), 1, `1${'0'.repeat(400)}`],
		['a', 1, NaN],
		[1, Infinity, NaN]
	])('add: %s + %s = %s', (a, b, expected) => {
		expect(add(a, b)).toBe(expected);
	});

	it.each([
		[0.1, 0.1, 0],
		['1.10', 1.1, 0],
		[BIG, '12345678901234567890', 1],
		[`-${BIG}`, '-12345678901234567890', -1],
		[BIG, Infinity, -Infinity],
		['', 1, -1],
		['a', 1, NaN]
	])('compare: %s, %s', (a, b, expected) => {
		expect(compare(a, b)).toBe(expected);
	});
});

describe.each([
	[InputNumber, '.vc-input-number__up', '.vc-input-number__down'],
	[MInputNumber, '.vcm-input-number__plus', '.vcm-input-number__minus']
])('InputNumber 精度：$name', (component: any, up, down) => {
	const setup = (props: any) => {
		const onUpdate = vi.fn((modelValue: any) => wrapper.setProps({ modelValue }));
		const wrapper: any = mount(component, {
			attachTo: document.body,
			props: { ...props, 'onUpdate:modelValue': onUpdate }
		});
		onTestFinished(() => wrapper.unmount());
		const input = wrapper.find('input');
		return {
			wrapper,
			onUpdate,
			last: () => onUpdate.mock.lastCall?.[0],
			text: () => input.element.value,
			step: async (selector: string) => {
				await wrapper.find(selector).trigger('click');
				await flush();
			},
			type: async (value: string) => {
				await input.trigger('focus');
				await input.setValue(value);
				await input.trigger('blur');
				await flush();
			}
		};
	};

	it('步进没有浮点误差', async () => {
		const number = setup({ modelValue: 0.1, step: 0.2, precision: 2, trimZeros: true });
		await number.step(up);
		expect(number.last()).toBe(0.3);
		expect(number.text()).toBe('0.3');

		const string = setup({ modelValue: '0.3', step: 0.1, precision: 1, output: 'string' });
		await string.step(down);
		expect(string.last()).toBe('0.2');
	});

	it('步进正好到达边界时不再多走一步', async () => {
		const onTip = vi.fn();
		const { step, last, onUpdate } = setup({ modelValue: 0.7, step: 0.1, max: 0.8, onTip });
		await step(up);
		expect(last()).toBe(0.8);
		expect(onTip).not.toHaveBeenCalled();
		await step(up);
		expect(onUpdate).toHaveBeenCalledTimes(1);
	});

	it('字符串输出：超出安全整数时输入、失焦、步进都保留每一位', async () => {
		const { type, step, last, text } = setup({ modelValue: '', output: 'string', precision: 20, trimZeros: true });
		await type(BIG);
		expect(last()).toBe(BIG);
		expect(text()).toBe(BIG);
		await step(up);
		expect(last()).toBe('12345678901234567892');
		await step(down);
		await step(down);
		expect(last()).toBe('12345678901234567890');

		await type('0.12345678901234567891');
		await step(up);
		expect(last()).toBe('1.12345678901234567891');
	});

	it.each([
		['number', false, '10.9', 10.9, '10.90'],
		['number', true, '10.90', 10.9, '10.9'],
		['string', false, '10.9', '10.90', '10.90'],
		['string', false, '10.90', '10.90', '10.90'],
		['string', false, '10', '10.00', '10.00'],
		['string', true, '10.90', '10.9', '10.9'],
		['string', true, '10.00', '10', '10']
	])('末尾的 0：output=%s trimZeros=%s 输入 %s', async (output, trimZeros, typed, value, shown) => {
		for (const event of ['blur', 'enter']) {
			const { wrapper, last, text } = setup({ modelValue: '', precision: 2, output, trimZeros });
			const input = wrapper.find('input');
			await input.trigger('focus');
			await input.setValue(typed);
			// 输入过程中不改动文字
			expect(text()).toBe(typed);
			await (event === 'blur' ? input.trigger('blur') : input.trigger('keyup', { code: 'Enter' }));
			await flush();
			expect(last()).toBe(value);
			expect(text()).toBe(shown);
		}
	});

	it('末尾的 0：步进后同样处理', async () => {
		const padded = setup({ modelValue: '10.9', precision: 2, output: 'string' });
		await padded.step(up);
		expect(padded.last()).toBe('11.90');

		const trimmed = setup({ modelValue: '10.90', precision: 2, output: 'string', trimZeros: true });
		await trimmed.step(up);
		expect(trimmed.last()).toBe('11.9');
	});

	it('末尾的 0：没有编辑时只影响显示，失焦、回车不触发更新；超出 precision 的值不截断', async () => {
		const { wrapper, onUpdate, text } = setup({ modelValue: '10.9', precision: 2, output: 'string' });
		const input = wrapper.find('input');
		expect(text()).toBe('10.90');
		await input.trigger('focus');
		await input.trigger('keyup', { code: 'Enter' });
		await flush();
		await input.trigger('blur');
		await flush();
		expect(onUpdate).not.toHaveBeenCalled();

		await wrapper.setProps({ modelValue: '10.905' });
		expect(text()).toBe('10.905');
	});

	it('末尾的 0：回车后再失焦不重复触发，自定义 output 收到输入的文字', async () => {
		const output = vi.fn((v: any) => String(v));
		const custom = setup({ modelValue: '', precision: 2, output });
		await custom.type('10.9');
		expect(output).toHaveBeenLastCalledWith('10.9');

		const { wrapper, onUpdate } = setup({ modelValue: '', precision: 2, output: 'string' });
		const input = wrapper.find('input');
		await input.trigger('focus');
		await input.setValue('10.9');
		await input.trigger('keyup', { code: 'Enter' });
		await flush();
		await input.trigger('blur');
		await flush();
		expect(onUpdate.mock.calls.map(([v]: any) => v)).toEqual(['10.9', '10.90']);
	});

	it('末尾的 0：不占 maxlength，删掉一位整数后仍能补回', async () => {
		const { wrapper } = setup({ modelValue: 1234, precision: 2, separator: ',', maxlength: 4 });
		const el = wrapper.find('input').element;
		expect(el.value).toBe('1,234.00');
		expect(el.maxLength).toBe(8);

		await wrapper.find('input').trigger('focus');
		await wrapper.find('input').setValue('123.00');
		expect(el.maxLength - el.value.length).toBe(1);
		await wrapper.find('input').setValue('1235.00');
		expect(el.value).toBe('1,235.00');
		expect(el.maxLength - el.value.length).toBe(0);
	});

	it('min、max、step 为字符串：超出安全整数时边界与步长也保留每一位', async () => {
		const onTip = vi.fn();
		const { type, step, last, text } = setup({
			modelValue: '12345678901234567890',
			output: 'string',
			min: '12345678901234567890',
			max: '32345678901234567899',
			step: '10000000000000000001',
			onTip
		});
		await step(down);
		expect(onTip).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'min', tag: 'button' }));
		await step(up);
		expect(last()).toBe('22345678901234567891');
		await step(up);
		expect(last()).toBe('32345678901234567892');
		await step(up);
		expect(last()).toBe('32345678901234567899');
		await step(down);
		expect(last()).toBe('22345678901234567898');

		await type('12345678901234567889');
		expect(text()).toBe('12345678901234567890');
		await type('32345678901234567900');
		expect(text()).toBe('32345678901234567899');
	});

	it('min、max、step 为字符串：数字输出仍为数字', async () => {
		const { type, step, last } = setup({ modelValue: 0.1, min: '0', max: '0.5', step: '0.2', precision: 1 });
		await step(up);
		expect(last()).toBe(0.3);
		await type('9');
		expect(last()).toBe(0.5);
	});

	it('step 为 "0" 时不显示步进按钮', () => {
		const { wrapper } = setup({ modelValue: 1, step: '0' });
		expect(wrapper.find(up).exists()).toBe(false);
		expect(wrapper.find(down).exists()).toBe(false);
	});

	it.each(['number', 'string', (v: any) => v])('null 没有编辑时，失焦、回车保持不变：output=%s', async (output) => {
		const onTip = vi.fn();
		const onAfter = vi.fn();
		const { wrapper, onUpdate } = setup({ modelValue: null, min: 5, output, onTip, onAfter });
		const input = wrapper.find('input');
		await input.trigger('focus');
		await input.trigger('keyup', { code: 'Enter' });
		await flush();
		await input.trigger('blur');
		await flush();
		expect(onUpdate).not.toHaveBeenCalled();
		expect(onTip).not.toHaveBeenCalled();
		expect(onAfter.mock.calls).toEqual([[null], [null]]);
	});

	it('null：required 时归整为 min，编辑后清空为 nullValue', async () => {
		const required = setup({ modelValue: null, min: 5, required: true });
		await required.wrapper.find('input').trigger('focus');
		await required.wrapper.find('input').trigger('blur');
		await flush();
		expect(required.last()).toBe(5);

		const { type, last } = setup({ modelValue: null, nullValue: null });
		await type('1');
		expect(last()).toBe(1);
		await type('');
		expect(last()).toBe(null);
	});

	it('required：0 不是空值，清空后归整为 min', async () => {
		const { type, wrapper, onUpdate, last } = setup({ modelValue: 0, min: -5, required: true });
		await wrapper.find('input').trigger('focus');
		await wrapper.find('input').trigger('blur');
		await flush();
		expect(onUpdate).not.toHaveBeenCalled();
		await type('');
		expect(last()).toBe(-5);
	});

	it('required：校正到 max 为 0 时不再归整为 min', async () => {
		const { type, last } = setup({ modelValue: -1, min: -5, max: 0, required: true });
		await type('3');
		expect(last()).toBe(0);
	});

	it('字符串输出：仍按设置的 max 校正', async () => {
		const { type, last } = setup({ modelValue: '', output: 'string', max: 100 });
		await type(BIG);
		expect(last()).toBe('100');
	});

	it('数字输出：未设置 max 时以安全整数为上限', async () => {
		const { type, last } = setup({ modelValue: 0 });
		await type(BIG);
		expect(last()).toBe(Number.MAX_SAFE_INTEGER);
	});

	it('不显示、不输出指数形式，粘贴的指数形式展开', async () => {
		const number = setup({ modelValue: 0, precision: 8, trimZeros: true });
		await number.type('0.0000001');
		expect(number.last()).toBe(1e-7);
		expect(number.text()).toBe('0.0000001');

		const string = setup({ modelValue: '', output: 'string' });
		await string.type('1e21');
		expect(string.last()).toBe('1000000000000000000000');
		await string.type('Infinity');
		expect(string.last()).toBe('');
	});

	it('边界提示不显示指数形式', async () => {
		const onTip = vi.fn();
		const { type } = setup({ modelValue: 1, min: 1e-7, precision: 8, onTip });
		await type('0');
		expect(onTip.mock.lastCall?.[0].message).toContain('0.0000001');
	});

	it('步进后 after 接收校正并转换后的值', async () => {
		const onAfter = vi.fn();
		const { step, last } = setup({ modelValue: '9', step: 5, max: 10, output: 'string', onAfter });
		await step(up);
		expect(last()).toBe('10');
		await vi.waitFor(() => expect(onAfter).toHaveBeenCalledTimes(1));
		expect(onAfter).toHaveBeenCalledWith('10');
	});
});
