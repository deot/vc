// @vitest-environment jsdom

import { nextTick, reactive, ref } from 'vue';
import { Form, FormItem, MForm, MFormItem } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import * as path from 'node:path';
import * as sass from 'sass';
import { Input } from './fixtures/input';
import { Select } from './fixtures/select';

// 记录所有 ResizeObserver 实例：按被观察的元素找到对应的观察器再触发回调
const observers: any[] = [];
const MockResizeObserver = (globalThis as any).ResizeObserver;
(globalThis as any).ResizeObserver = class extends MockResizeObserver {
	constructor(cb: any) {
		super(cb);
		observers.push(this);
	}
};
const observerOf = (el: Element) => observers.find(ro => ro.targets.has(el));
const triggerResize = async (els: Element[]) => {
	els.forEach(el => observerOf(el).trigger(el));
	await nextTick();
};

// 宽度按文字长度模拟（带小数时向上取整）；必填项标签的 ::before 视为 6px 宽、右边距 4px
const mockLabelSize = () => {
	const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
		return { width: this.textContent!.length * 10 + 0.4 } as DOMRect;
	});
	const getComputedStyle = window.getComputedStyle;
	const style = vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
		if (!pseudo) return getComputedStyle(el);
		const required = pseudo === '::before' && !!el.parentElement?.classList.contains('is-required');
		return (required
			? { content: '"*"', display: 'inline-block', width: '6px', marginLeft: '0px', marginRight: '4px' }
			: { content: 'none' }) as CSSStyleDeclaration;
	});
	return () => (rect.mockRestore(), style.mockRestore());
};

describe('index.ts', () => {
	it('basic', () => {
		expect(typeof Form).toBe('object');
		expect(typeof FormItem).toBe('object');
	});
	it('create', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});
		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem>
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem>
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));
		await form.value.validate();
		expect(wrapper.classes()).toContain('vc-form');
		expect(wrapper.find('.vc-form-item').exists()).toBeTruthy();
	});

	it('styleless', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});
		const wrapper = mount(() => (
			<Form ref={form} model={formData} styleless={true}>
				<FormItem>
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem>
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));
		await form.value.validate();
		expect(wrapper.classes()).toContain('vc-form');
		expect(wrapper.find('.vc-form-item').exists()).toBeFalsy();
	});

	it('styleless, m-form', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});
		const wrapper = mount(() => (
			<MForm ref={form} model={formData} styleless={true}>
				<MFormItem>
					<Input v-model={formData.input} />
				</MFormItem>
				<MFormItem>
					<Select v-model={formData.select} />
				</MFormItem>
			</MForm>
		));
		await form.value.validate();
		expect(wrapper.classes()).toContain('vcm-form');
		expect(wrapper.find('.vcm-form-item').exists()).toBeFalsy();
	});

	it('create, m-form', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});
		const wrapper = mount(() => (
			<MForm ref={form} model={formData}>
				<MFormItem>
					<Input v-model={formData.input} />
				</MFormItem>
				<MFormItem>
					<Select v-model={formData.select} />
				</MFormItem>
			</MForm>
		));
		await form.value.validate();
		expect(wrapper.classes()).toContain('vcm-form');
		expect(wrapper.find('.vcm-form-item').exists()).toBeTruthy();
	});

	it('m-form, border 绑定 is-border', () => {
		const wrapper = mount(() => (
			<MForm border>
				<MFormItem label="名称" />
			</MForm>
		));
		expect(wrapper.classes()).toContain('is-border');
		expect(mount(() => <MForm />).classes()).not.toContain('is-border');
	});

	it('m-form, labelWidth 默认 192（750 稿），内容区与之对齐', () => {
		const wrapper = mount(() => (
			<MForm>
				<MFormItem label="名称">
					<input />
				</MFormItem>
				<MFormItem label="名称" labelPosition="top">
					<input />
				</MFormItem>
			</MForm>
		));
		const items = wrapper.findAll('.vcm-form-item');
		const label = items[0].find('.vcm-form-item__label').element as HTMLElement;
		const content = items[0].find('.vcm-form-item__content').element as HTMLElement;
		expect(label.style.width).toBe('calc(var(--vc-rem) * 192)');
		expect(content.style.marginLeft).toBe('calc(var(--vc-rem) * 192)');

		// 顶部标签不使用宽度
		expect((items[1].find('.vcm-form-item__label').element as HTMLElement).style.width).toBe('auto');
	});

	it('m-form, 嵌套项之间的间距为 32（750 稿）', async () => {
		const wrapper = mount(() => (
			<MForm>
				<MFormItem label="嵌套">
					<MFormItem prop="a">
						<input />
					</MFormItem>
					<MFormItem prop="b">
						<input />
					</MFormItem>
				</MFormItem>
			</MForm>
		));
		await nextTick();
		const contents = wrapper.findAll('.vcm-form-item.is-nested > .vcm-form-item__wrapper > .vcm-form-item__content');
		expect(contents).toHaveLength(2);
		expect((contents[0].element as HTMLElement).style.marginBottom).toBe('calc(var(--vc-rem) * 32)');
	});

	it('errorLayout：Form 默认 overlay、MForm 默认 flow，FormItem 可覆盖', async () => {
		const desktop = mount(() => (
			<Form model={{ a: '', b: '' }}>
				<FormItem prop="a" required="a">
					<input />
				</FormItem>
				<FormItem prop="b" required="b" errorLayout="flow">
					<input />
				</FormItem>
			</Form>
		));
		const tips = desktop.findAll('.vc-form-item__tip');
		expect(tips[0].classes()).toContain('is-overlay');
		expect(tips[1].classes()).toContain('is-flow');

		const form = ref();
		const mobile = mount(() => (
			<MForm ref={form} model={{ a: '', b: '' }}>
				<MFormItem prop="a" required="a">
					<input />
				</MFormItem>
				<MFormItem prop="b" required="b" errorLayout="overlay">
					<input />
				</MFormItem>
			</MForm>
		));
		await form.value.validate().catch(() => {});
		await nextTick();
		const errors = mobile.findAll('.vcm-form-item__error');
		expect(errors[0].classes()).toContain('is-flow');
		expect(errors[1].classes()).toContain('is-overlay');

		const overlay = mount(() => (
			<MForm ref={form} model={{ a: '' }} errorLayout="overlay">
				<MFormItem prop="a" required="a" v-slots={{ error: ({ message }: any) => message }}>
					<input />
				</MFormItem>
			</MForm>
		));
		await form.value.validate().catch(() => {});
		await nextTick();
		expect(overlay.find('.vcm-form-item__error').classes()).toContain('is-overlay');
	});

	it('errorLayout 样式：overlay 绝对定位，flow 在文档流里', () => {
		const compile = (file: string) => sass.compile(path.resolve(process.cwd(), `packages/components/form/${file}`)).css;
		const rule = (css: string, selector: string) => {
			const start = css.indexOf(`${selector} {`);
			return start === -1 ? '' : css.slice(start, css.indexOf('}', start));
		};
		const desktop = compile('style.scss');
		const mobile = compile('mobile/style.scss');

		expect(rule(desktop, '.vc-form-item__tip')).not.toContain('position');
		expect(rule(desktop, '.vc-form-item__tip.is-overlay')).toContain('position: absolute');
		expect(rule(desktop, '.vc-form-item__tip.is-flow')).toContain('line-height: 1.4');
		expect(rule(mobile, '.vcm-form-item__error.is-overlay')).toContain('position: absolute');
		expect(rule(mobile, '.vcm-form-item__error.is-flow')).toContain('margin-top: calc(var(--vc-rem) * 22)');
	});

	it('m-form, 移动端样式：必填星号与分隔线的选择器匹配实际层级', () => {
		const css = sass.compile(path.resolve(process.cwd(), 'packages/components/form/mobile/style.scss')).css;
		const rule = (selector: string) => {
			const start = css.indexOf(`${selector} {`);
			return start === -1 ? '' : css.slice(start, css.indexOf('}', start));
		};

		expect(rule('.vcm-form-item.is-required > .vcm-form-item__wrapper > .vcm-form-item__label::before')).toContain('margin-left: -0.6em');
		expect(css).toContain('.vcm-form-item:last-child > .vcm-form-item__wrapper::after');
		expect(css).toContain('.vcm-form-item.is-nested > .vcm-form-item__wrapper::after');
		expect(css).not.toContain('__wrapper ::after');
		expect(rule('.vcm-form-item__wrapper')).toContain('padding-top: calc(var(--vc-rem) * 32)');
		expect(rule('.vcm-form-item__label')).toContain('line-height: calc(var(--vc-rem) * 44)');
	});

	it('字段 change / blur 校验失败只显示错误，不产生未处理的拒绝', async () => {
		const unhandled = vi.fn();
		process.on('unhandledRejection', unhandled);
		const formData = reactive({ input: 'x' });
		const wrapper = mount(() => (
			<Form model={formData}>
				<FormItem prop="input" label="A" required="必填">
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));
		const input = wrapper.find('input');
		await input.setValue('');
		await input.trigger('blur');
		await new Promise(r => setTimeout(r, 50));
		process.off('unhandledRejection', unhandled);

		expect(wrapper.find('.vc-form-item').classes()).toContain('is-error');
		expect(unhandled).not.toHaveBeenCalled();
	});

	it('failed', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});

		const formRules = reactive({
			input: {
				trigger: 'change',
				required: true,
				message: 'input必填'
			},
			select: {
				trigger: 'change',
				required: true,
				message: 'select必填'
			}
		});

		mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="select">
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));
		await form.value.validate().catch((errors: any) => {
			expect(errors[0]).toEqual({ prop: 'input', message: formRules.input.message });
			expect(errors[1]).toEqual({ prop: 'select', message: formRules.select.message });
		});
	});

	it('pass', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});

		const formRules = reactive({
			input: {
				trigger: 'change',
				required: true,
				message: 'input必填'
			},
			select: {
				trigger: 'change',
				required: true,
				message: 'select必填'
			}
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="select">
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));

		await wrapper.find('input').setValue('1');
		await wrapper.find('.a').trigger('click');
		await form.value.validate();

		expect(formData.input).toBe('1');
		expect(formData.select).toEqual(['a']);
	});

	it('validate, empty fields', async () => {
		expect.hasAssertions();
		const form = ref();
		mount(() => (
			<Form ref={form} model={{}} />
		));

		// 没有 field 时直接返回 undefined
		await expect(form.value.validate()).resolves.toBeUndefined();
	});

	it('validate, fields option', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});
		const formRules = reactive({
			input: {
				trigger: 'change',
				required: true,
				message: 'input必填'
			},
			select: {
				trigger: 'change',
				required: true,
				message: 'select必填'
			}
		});

		mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="select">
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));

		// 只校验 input
		let errors: any;
		await form.value.validate({ fields: ['input'], scroll: false }).catch((e: any) => {
			errors = e;
		});
		expect(errors).toHaveLength(1);
		expect(errors[0]).toEqual({ prop: 'input', message: formRules.input.message });
	});

	it('validateField', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});
		const formRules = reactive({
			input: {
				trigger: 'change',
				required: true,
				message: 'input必填'
			}
		});

		mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		// 校验失败，抛出单个错误对象
		let error: any;
		await form.value.validateField('input', { scroll: false }).catch((e: any) => {
			error = e;
		});
		expect(error).toEqual({ prop: 'input', message: formRules.input.message });

		// 修改后校验通过
		formData.input = '1';
		await expect(form.value.validateField('input', { scroll: false })).resolves.toBeUndefined();
	});

	it('getField', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });

		mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		await nextTick();
		expect(form.value.getField('input').props.prop).toBe('input');
		// 无效 prop 抛出错误
		expect(() => form.value.getField('unknown')).toThrow();
	});

	it('reset', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="select">
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));

		await wrapper.find('input').setValue('1');
		await wrapper.find('.a').trigger('click');
		expect(formData.input).toBe('1');
		expect(formData.select).toEqual(['a']);

		// 重置回初始值
		form.value.reset();
		await nextTick();
		expect(formData.input).toBe('');
		expect(formData.select).toEqual([]);
	});

	it('reset, original & fields', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			other: ''
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="other">
					<Input v-model={formData.other} />
				</FormItem>
			</Form>
		));

		const inputs = wrapper.findAll('input');
		await inputs[0].setValue('1');
		await inputs[1].setValue('2');

		// 只重置 input，且重置为指定的 original 值
		form.value.reset({ fields: ['input'], original: { input: 'reset-value' } });
		await nextTick();
		expect(formData.input).toBe('reset-value');
		expect(formData.other).toBe('2');
	});

	it('validate, excludeFields option', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});
		const formRules = reactive({
			input: {
				required: true,
				message: 'input必填'
			},
			select: {
				required: true,
				message: 'select必填'
			}
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="select">
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));

		// 跳过 select
		let errors: any;
		await form.value.validate({ excludeFields: ['select'], scroll: false }).catch((e: any) => {
			errors = e;
		});
		expect(errors).toEqual([{ prop: 'input', message: formRules.input.message }]);

		const items = wrapper.findAll('.vc-form-item');
		expect(items[0].classes()).toContain('is-error');
		expect(items[1].classes()).not.toContain('is-error');

		// 全部排除时直接通过
		await expect(form.value.validate({ excludeFields: ['input', 'select'], scroll: false })).resolves.toBeUndefined();
	});

	it('validate, fields & excludeFields', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			other: '',
			select: []
		});
		const formRules = reactive({
			input: { required: true, message: 'input必填' },
			other: { required: true, message: 'other必填' },
			select: { required: true, message: 'select必填' }
		});

		mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="other">
					<Input v-model={formData.other} />
				</FormItem>
				<FormItem prop="select">
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));

		// 先按 fields 选择，再排除 excludeFields
		let errors: any;
		await form.value.validate({
			fields: ['input', 'other'],
			excludeFields: ['input'],
			scroll: false
		}).catch((e: any) => {
			errors = e;
		});
		expect(errors).toEqual([{ prop: 'other', message: formRules.other.message }]);
	});

	it('clear', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			select: []
		});
		const formRules = reactive({
			input: {
				required: true,
				message: 'input必填'
			},
			select: {
				required: true,
				message: 'select必填'
			}
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="select">
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));

		const items = () => wrapper.findAll('.vc-form-item');

		await form.value.validate({ scroll: false }).catch(() => {});
		await nextTick();
		expect(items()[0].classes()).toContain('is-error');
		expect(items()[1].classes()).toContain('is-error');

		// 只清除 input
		form.value.clear({ fields: ['input'] });
		await nextTick();
		expect(items()[0].classes()).not.toContain('is-error');
		expect(items()[0].find('.vc-form-item__tip').isVisible()).toBe(false);
		expect(items()[1].classes()).toContain('is-error');

		// 清除除 input 外的字段
		await form.value.validate({ scroll: false }).catch(() => {});
		await nextTick();
		form.value.clear({ excludeFields: ['input'] });
		await nextTick();
		expect(items()[0].classes()).toContain('is-error');
		expect(items()[1].classes()).not.toContain('is-error');

		// 全部清除，不改变值
		form.value.clear();
		await nextTick();
		expect(wrapper.findAll('.vc-form-item.is-error')).toHaveLength(0);
		expect(formData.input).toBe('');
		expect(formData.select).toEqual([]);
	});

	it('clear, keep value', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });
		const formRules = reactive({
			input: {
				validate: (v: string) => v.length >= 3 || '至少3个字符'
			}
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		await wrapper.find('input').setValue('1');
		await form.value.validate({ scroll: false }).catch(() => {});
		await nextTick();
		expect(wrapper.find('.vc-form-item').classes()).toContain('is-error');

		// 单个 form-item 清除
		form.value.getField('input').exposed.clear();
		await nextTick();
		expect(wrapper.find('.vc-form-item').classes()).not.toContain('is-error');
		expect(formData.input).toBe('1');
	});

	it('clear, during validating', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });
		const formRules = reactive({
			input: { required: true, message: 'input必填' }
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		// 校验尚未完成时清除，结果照常返回，但不再显示错误
		const validating = form.value.validate({ scroll: false });
		form.value.clear();
		await expect(validating).rejects.toEqual([{ prop: 'input', message: 'input必填' }]);
		await nextTick();
		expect(wrapper.find('.vc-form-item').classes()).not.toContain('is-error');

		// clear 之后发起的校验正常显示
		await form.value.validate({ scroll: false }).catch(() => {});
		await nextTick();
		expect(wrapper.find('.vc-form-item').classes()).toContain('is-error');
	});

	it('reset, excludeFields', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({
			input: '',
			other: ''
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				<FormItem prop="other">
					<Input v-model={formData.other} />
				</FormItem>
			</Form>
		));

		const inputs = wrapper.findAll('input');
		await inputs[0].setValue('1');
		await inputs[1].setValue('2');

		form.value.reset({ excludeFields: ['other'] });
		await nextTick();
		expect(formData.input).toBe('');
		expect(formData.other).toBe('2');
	});

	it('reset, initial value undefined', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive<{ select?: string[] }>({});

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="select">
					<Select v-model={formData.select} />
				</FormItem>
			</Form>
		));

		await wrapper.find('.a').trigger('click');
		expect(formData.select).toEqual(['a']);

		// 恢复为 undefined，而不是 [undefined]
		form.value.reset();
		await nextTick();
		expect(formData.select).toBeUndefined();
	});

	it('unmount form-item without prop, keep registered fields', async () => {
		expect.hasAssertions();
		const form = ref();
		const show = ref(true);
		const formData = reactive({ input: '' });
		const formRules = reactive({
			input: { required: true, message: 'input必填' }
		});

		mount(() => (
			<Form ref={form} model={formData} rules={formRules}>
				<FormItem prop="input">
					<Input v-model={formData.input} />
				</FormItem>
				{ show.value && <FormItem label="无prop" /> }
			</Form>
		));

		show.value = false;
		await nextTick();

		// 没有 prop 的项卸载时，不能误删已注册的字段
		expect(form.value.getField('input').props.prop).toBe('input');
		await expect(form.value.validate({ scroll: false })).rejects.toHaveLength(1);
	});

	it('label & required & asterisk', () => {
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input" label="用户名" required={true}>
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		const item = wrapper.find('.vc-form-item');
		expect(item.find('.vc-form-item__label').text()).toBe('用户名');
		expect(item.classes()).toContain('is-required');
		expect(item.classes()).toContain('is-right');
	});

	it('label slot', () => {
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input" v-slots={{ label: () => <span class="custom-label">自定义</span> }}>
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		expect(wrapper.find('.custom-label').text()).toBe('自定义');
	});

	it('asterisk=false, no is-required', () => {
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input" label="用户名" required={true} asterisk={false}>
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		expect(wrapper.find('.vc-form-item').classes()).not.toContain('is-required');
	});

	it('inline & labelPosition', () => {
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<Form ref={form} model={formData} inline={true} labelPosition="top">
				<FormItem prop="input" label="用户名">
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		const item = wrapper.find('.vc-form-item');
		expect(item.classes()).toContain('is-inline');
		expect(item.classes()).toContain('is-top');
	});

	it('error prop', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });
		const error = ref('');

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input" error={error.value}>
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		expect(wrapper.find('.vc-form-item').classes()).not.toContain('is-error');

		error.value = '出错了';
		await nextTick();
		expect(wrapper.find('.vc-form-item').classes()).toContain('is-error');
		expect(wrapper.find('.vc-form-item__tip').text()).toBe('出错了');

		// 置空清除错误
		error.value = '';
		await nextTick();
		expect(wrapper.find('.vc-form-item').classes()).not.toContain('is-error');
	});

	it('rules on form-item', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });

		mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input" rules={{ required: true, message: 'form-item必填' }}>
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		let errors: any;
		await form.value.validate({ scroll: false }).catch((e: any) => {
			errors = e;
		});
		expect(errors[0]).toEqual({ prop: 'input', message: 'form-item必填' });
	});

	describe('规则的生效方式', () => {
		// 单个字段校验一次，返回错误文案；通过时返回 undefined
		const run = async (value: any, rules: any) => {
			const form = ref();
			const formData = reactive({ input: value });
			const wrapper = mount(() => (
				<Form ref={form} model={formData}>
					<FormItem prop="input" rules={rules}><span /></FormItem>
				</Form>
			));
			const errors = await form.value.validate({ scroll: false }).then(() => undefined, (e: any) => e);
			await nextTick();
			const state = wrapper.find('.vc-form-item').classes().includes('is-error');
			wrapper.unmount();
			expect(state).toBe(!!errors);
			errors && expect(errors).toEqual([{ prop: 'input', message: expect.any(String) }]);
			return errors?.[0].message;
		};

		it.each([
			['required 与 pattern：空值不通过', '', { required: true, pattern: /^\d*$/ }, false],
			['required 与 pattern：格式不对不通过', 'a', { required: true, pattern: /^\d*$/ }, false],
			['required 与 pattern：都满足', '1', { required: true, pattern: /^\d*$/ }, true],
			['required 与 enum：空值不通过', '', { required: true, enum: ['', 'a'] }, false],
			['required 与 enum：都满足', 'a', { required: true, enum: ['', 'a'] }, true],
			['pattern 与 enum：不在枚举内不通过', 'c', { pattern: /^[a-z]$/, enum: ['a', 'b'] }, false],
			['pattern 与 enum：都满足', 'b', { pattern: /^[a-z]$/, enum: ['a', 'b'] }, true],
			['pattern：null 按空字符串匹配，而不是 "null"', null, { pattern: /^[a-z]+$/ }, false]
		])('%s', async (_, value, rule, passed) => {
			expect(await run(value, { ...rule, message: '不符合' })).toBe(passed ? undefined : '不符合');
		});

		it.each([
			['resolve true', async () => true, undefined],
			['resolve undefined', async () => {}, undefined],
			['resolve false：用 message', async () => false, '默认文案'],
			['resolve 字符串：作为错误文案', async () => '已被占用', '已被占用'],
			['reject Error', async () => { throw new Error('请求失败'); }, '请求失败'],
			['同步抛错', () => { throw new Error('同步抛错'); }, '同步抛错'],
			['同步抛出字符串', () => { throw '抛出字符串'; }, '抛出字符串']
		])('validate %s', async (_, validate, message) => {
			expect(await run('x', { validate, message: '默认文案' })).toBe(message);
		});

		it('transform 抛错算作该规则未通过，不影响其他字段的校验', async () => {
			const form = ref();
			const rules = {
				a: { transform: (v: any) => v.trim(), required: true, message: 'a 不符合' },
				b: { required: true, message: 'b 必填' }
			};
			const wrapper = mount(() => (
				<Form ref={form} model={{ a: null, b: '' }} rules={rules}>
					<FormItem prop="a"><span /></FormItem>
					<FormItem prop="b"><span /></FormItem>
				</Form>
			));
			const errors = await form.value.validate({ scroll: false }).catch((e: any) => e);
			expect(errors.map((i: any) => i.prop)).toEqual(['a', 'b']);
			expect(errors[1].message).toBe('b 必填');
			wrapper.unmount();
		});
	});

	it('required as string message', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });

		mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input" required="不能为空">
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		let errors: any;
		await form.value.validate({ scroll: false }).catch((e: any) => {
			errors = e;
		});
		expect(errors[0]).toEqual({ prop: 'input', message: '不能为空' });
	});

	it('showMessage=false, is-alone & hide tip', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input" required={true} showMessage={false}>
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		expect(wrapper.find('.vc-form-item').classes()).toContain('is-alone');

		await form.value.validate({ scroll: false }).catch(() => { /* empty */ });
		await nextTick();
		// showMessage=false 时不显示提示信息
		const tip = wrapper.find('.vc-form-item__tip');
		if (tip.exists()) {
			expect(tip.attributes('style')).toContain('display: none');
		}
	});

	it('blur trigger validate', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="input" rules={{ trigger: 'blur', required: true, message: 'blur必填' }}>
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		await wrapper.find('input').trigger('blur');
		// blur 校验是异步的（内部 await nextTick + 异步校验），需等待微任务队列清空
		await new Promise(resolve => setTimeout(resolve));
		await nextTick();
		expect(wrapper.find('.vc-form-item').classes()).toContain('is-error');
		expect(wrapper.find('.vc-form-item__tip').text()).toBe('blur必填');
	});

	it('nested form-item', () => {
		const form = ref();
		const formData = reactive({
			nest: {
				value: '',
				value1: ''
			}
		});

		const wrapper = mount(() => (
			<Form ref={form} model={formData}>
				<FormItem prop="nest.value" label="外层">
					<Input v-model={formData.nest.value} />
					<FormItem prop="nest.value1" label="内层">
						<Input v-model={formData.nest.value1} />
					</FormItem>
				</FormItem>
			</Form>
		));

		const items = wrapper.findAll('.vc-form-item');
		expect(items).toHaveLength(2);
		// 内层是嵌套的
		expect(items[1].classes()).toContain('is-nested');
		expect(items[0].classes()).not.toContain('is-nested');
	});

	it('form-item outside form throws', () => {
		expect.hasAssertions();
		expect(() => mount(() => (
			<FormItem prop="input">
				<Input />
			</FormItem>
		))).toThrow();
	});

	it('inject class/style from form', () => {
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<Form ref={form} model={formData} contentClass="from-form-content" labelClass="from-form-label">
				<FormItem prop="input" label="用户名">
					<Input v-model={formData.input} />
				</FormItem>
			</Form>
		));

		expect(wrapper.find('.vc-form-item__content').classes()).toContain('from-form-content');
		expect(wrapper.find('.vc-form-item__label').classes()).toContain('from-form-label');
	});

	it('m-form, label & indent', () => {
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<MForm ref={form} model={formData} labelWidth={160}>
				<MFormItem prop="input" label="移动端" indent={20}>
					<Input v-model={formData.input} />
				</MFormItem>
				<MFormItem class="default-indent" label="默认" />
			</MForm>
		));

		// 移动端数字长度为 750 稿
		expect(wrapper.find('.vcm-form-item__label').text()).toBe('移动端');
		expect(wrapper.find('.vcm-form-item').attributes('style')).toContain('padding-left: calc(var(--vc-rem) * 20)');
		expect(wrapper.find('.vcm-form-item__label').attributes('style')).toContain('width: calc(var(--vc-rem) * 160)');
		expect(wrapper.find('.vcm-form-item__content').attributes('style')).toContain('margin-left: calc(var(--vc-rem) * 160)');
		expect(wrapper.find('.default-indent').attributes('style')).toBeUndefined();
	});

	it('m-form, failed & showMessage', async () => {
		expect.hasAssertions();
		const form = ref();
		const formData = reactive({ input: '' });

		const wrapper = mount(() => (
			<MForm ref={form} model={formData}>
				<MFormItem prop="input" required="移动端必填">
					<Input v-model={formData.input} />
				</MFormItem>
			</MForm>
		));

		let errors: any;
		await form.value.validate({ scroll: false }).catch((e: any) => {
			errors = e;
		});
		await nextTick();
		expect(errors[0]).toEqual({ prop: 'input', message: '移动端必填' });
		expect(wrapper.find('.vcm-form-item__error').text()).toBe('移动端必填');
	});

	it('labelWidth: auto, 取最宽（含必填标记）, 内容变化与增删时更新, 不参与的项', async () => {
		const restore = mockLabelSize();
		const long = ref(false);
		const extra = ref(true);
		const position = ref<any>('right');
		const inline = ref(false);
		const wrapper = mount(() => (
			<Form labelWidth="auto" labelPosition={position.value} inline={inline.value}>
				<FormItem label="a" required />
				<FormItem label={long.value ? 'cccccc' : 'cc'} />
				{ extra.value && <FormItem label="dddd" /> }
				<FormItem label="fixed" labelWidth={60} />
				<FormItem label="nest">
					<FormItem label="nested-label" />
				</FormItem>
				<FormItem />
			</Form>
		));
		const contents = () => wrapper.findAll('.vc-form-item__label-content').map(item => item.element);
		const widths = () => wrapper.findAll('.vc-form-item__label').map(item => (item.element as HTMLElement).style.width);
		const margins = () => wrapper.findAll('.vc-form-item__content').map(item => (item.element as HTMLElement).style.marginLeft);

		// 尺寸回调之前按内容排版；固定宽度与嵌套项不包裹
		expect(widths()).toEqual(['auto', 'auto', 'auto', '60px', 'auto', 'auto']);
		expect(contents()).toHaveLength(4);
		await triggerResize(contents());
		// a + * = 11 + 10 → 21；dddd → 41；nest → 41
		expect(widths()).toEqual(['41px', '41px', '41px', '60px', '41px', 'auto']);
		expect(margins()).toEqual(['41px', '41px', '41px', '60px', '41px', 'unset', '41px']);

		long.value = true;
		await nextTick();
		await triggerResize(contents());
		expect(widths().slice(0, 3)).toEqual(['61px', '61px', '61px']);

		long.value = false;
		extra.value = false;
		await nextTick();
		await triggerResize(contents());
		expect(widths().slice(0, 2)).toEqual(['41px', '41px']);
		expect(widths()[2]).toBe('60px');

		position.value = 'top';
		await nextTick();
		expect(contents()).toHaveLength(0);
		expect(widths()).toEqual(['auto', 'auto', 'auto', 'auto', 'auto']);

		position.value = 'right';
		inline.value = true;
		await nextTick();
		expect(contents()).toHaveLength(0);
		restore();
	});

	it('MForm: labelWidth auto', async () => {
		const restore = mockLabelSize();
		const wrapper = mount(() => (
			<MForm labelWidth="auto">
				<MFormItem label="a" />
				<MFormItem label="bbbbb" />
			</MForm>
		));
		const contents = () => wrapper.findAll('.vcm-form-item__label-content').map(item => item.element);
		await triggerResize(contents());
		const widths = wrapper.findAll('.vcm-form-item__label').map(item => (item.element as HTMLElement).style.width);
		expect(widths).toEqual(['51px', '51px']);
		restore();
	});
});
