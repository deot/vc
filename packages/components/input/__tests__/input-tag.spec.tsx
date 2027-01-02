// @vitest-environment jsdom
/** @jsxImportSource vue */

import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { Form, FormItem, InputTag, MInputTag } from '@deot/vc-components';
import { rectOf } from '../../vc/__tests__/fixtures/click';
import { getDropPosition } from '../input-tag/utils';

const mounted: any[] = [];
const create = (props: Record<string, any> = {}, options: Record<string, any> = {}) => {
	const value = ref('modelValue' in props ? props.modelValue : []);
	const component = ref<any>();
	const wrapper = mount(() => (
		<InputTag
			ref={component}
			{...props}
			modelValue={value.value}
			onUpdate:modelValue={(v: any) => (value.value = v)}
		>
			{{ ...options.slots }}
		</InputTag>
	), { attachTo: document.body });
	mounted.push(wrapper);
	const input = () => wrapper.find('input');
	return {
		wrapper,
		value,
		input,
		tag: () => wrapper.findComponent(InputTag),
		el: () => input().element as HTMLInputElement,
		tags: () => wrapper.findAll('.vc-tags > .vc-tag').map(i => i.text()),
		type: (v: string) => input().setValue(v),
		enter: () => input().trigger('keydown', { key: 'Enter' }),
		paste: async (content: string) => {
			const e = new Event('paste', { bubbles: true, cancelable: true });
			(e as any).clipboardData = { getData: () => content };
			input().element.dispatchEvent(e);
			await nextTick();
			return e;
		}
	};
};

const defer = <T, >() => {
	let resolve!: (v: T) => void;
	const promise = new Promise<T>((a) => {
		resolve = a;
	});
	return { promise, resolve };
};

describe('input-tag', () => {
	afterEach(() => {
		mounted.splice(0).forEach(i => i.unmount());
	});

	describe('添加', () => {
		it('回车添加并阻止默认行为，文字为空时不处理', async () => {
			const it = create();
			await it.type(' a ');
			const e = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true });
			it.el().dispatchEvent(e);
			await nextTick();
			expect(e.defaultPrevented).toBe(true);
			expect(it.value.value).toEqual(['a']);
			expect(it.tags()).toEqual(['a']);
			expect(it.el().value).toBe('');

			const empty = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true });
			it.el().dispatchEvent(empty);
			expect(empty.defaultPrevented).toBe(false);
			expect(it.tag().emitted('change')).toEqual([[['a']]]);
			expect(it.tag().emitted('add')).toEqual([[{ values: ['a'] }]]);
		});

		it('输入法组合期间的回车不处理', async () => {
			const it = create();
			await it.type('a');
			await it.input().trigger('keydown', { key: 'Enter', isComposing: true });
			await it.input().trigger('keydown', { key: 'Enter', keyCode: 229 });
			expect(it.value.value).toEqual([]);
			expect(it.el().value).toBe('a');
		});

		it('键入拆分符：之前的添加，最后一段留在输入框', async () => {
			const it = create();
			await it.type('a，b');
			expect(it.value.value).toEqual(['a']);
			expect(it.el().value).toBe('b');
			await it.type('b,');
			expect(it.value.value).toEqual(['a', 'b']);
			expect(it.el().value).toBe('');
		});

		it('只键入拆分符时输入框保持为空', async () => {
			const it = create();
			await it.type(',');
			expect(it.value.value).toEqual([]);
			expect(it.el().value).toBe('');
		});

		it('粘贴：与光标处的文字拼接后整批添加，换行也拆，只触发一次 change', async () => {
			const it = create();
			await it.type('xy');
			it.el().setSelectionRange(1, 1);
			const e = await it.paste('1\n2\r\n\n3,2');
			expect(e.defaultPrevented).toBe(true);
			expect(it.value.value).toEqual(['x1', '2', '3', '2y']);
			expect(it.el().value).toBe('');
			expect(it.tag().emitted('change')!.length).toBe(1);
			expect(it.tag().emitted('add')).toEqual([[{ values: ['x1', '2', '3', '2y'] }]]);
		});

		it('粘贴内容没有拆分符时交给浏览器', async () => {
			const it = create();
			const e = await it.paste('abc');
			expect(e.defaultPrevented).toBe(false);
			expect(it.value.value).toEqual([]);
		});

		it('同一批内、与已有的值都去重；重复时清空文字，不触发事件', async () => {
			const it = create({ modelValue: [1] });
			await it.paste('a,a,1');
			expect(it.value.value).toEqual([1, 'a']);
			await it.type('a');
			await it.enter();
			expect(it.value.value).toEqual([1, 'a']);
			expect(it.el().value).toBe('');
			expect(it.tag().emitted('change')!.length).toBe(1);
		});

		it('splitter 可自定义；为空时键入不拆', async () => {
			const it = create({ splitter: '||' });
			await it.type('a,b||c');
			expect(it.value.value).toEqual(['a,b']);
			expect(it.el().value).toBe('c');

			const none = create({ splitter: [] });
			await none.type('a,b');
			expect(none.el().value).toBe('a,b');
			await none.enter();
			expect(none.value.value).toEqual(['a,b']);
		});

		it('maxlength 限制单个标签，不妨碍输入拆分符', async () => {
			const it = create({ maxlength: 3 });
			expect(it.el().hasAttribute('maxlength')).toBe(false);
			await it.type('abcd');
			expect(it.el().value).toBe('abc');
			await it.type('abc,');
			await it.paste('12345,6');
			expect(it.value.value).toEqual(['abc', '123', '6']);
		});
	});

	describe('失焦', () => {
		it('默认添加未提交的文字，且先于 blur', async () => {
			const order: string[] = [];
			const it = create({ onChange: () => order.push('change'), onBlur: () => order.push('blur') });
			await it.input().trigger('focus');
			expect(it.wrapper.find('.vc-input-tag').classes()).toContain('is-focus');
			await it.type('a');
			await it.input().trigger('blur');
			expect(it.value.value).toEqual(['a']);
			expect(order).toEqual(['change', 'blur']);
			expect(it.wrapper.find('.vc-input-tag').classes()).not.toContain('is-focus');
		});

		it('addOnBlur 为 false 时清空', async () => {
			const it = create({ addOnBlur: false });
			await it.type('a');
			await it.input().trigger('blur');
			expect(it.value.value).toEqual([]);
			expect(it.el().value).toBe('');
		});
	});

	describe('beforeAdd', () => {
		it('false 不添加：单个时保留文字，成批时丢弃；字符串代替原值', async () => {
			const beforeAdd = vi.fn(({ value }) => (value.startsWith('x') ? false : value.toUpperCase()));
			const it = create({ beforeAdd, modelValue: ['O'] });
			await it.type('x1');
			await it.enter();
			expect(it.value.value).toEqual(['O']);
			expect(it.el().value).toBe('x1');
			await it.type('x1,');
			expect(it.el().value).toBe('x1');
			await it.type('');
			await it.paste('a,x2,A,b');
			expect(it.value.value).toEqual(['O', 'A', 'B']);
			expect(it.el().value).toBe('');
			expect(beforeAdd.mock.lastCall).toEqual([{ value: 'b', values: ['O', 'A'] }]);
		});

		it('异步：提交后立即清空，连按回车、失焦不重复提交，完成后添加', async () => {
			const d = defer<any>();
			const beforeAdd = vi.fn(() => d.promise);
			const it = create({ beforeAdd });
			await it.type('a');
			await it.enter();
			await it.enter();
			await it.input().trigger('blur');
			expect(it.el().value).toBe('');
			expect(it.value.value).toEqual([]);
			d.resolve(true);
			await flushPromises();
			expect(beforeAdd).toHaveBeenCalledTimes(1);
			expect(it.value.value).toEqual(['a']);
			expect(it.el().value).toBe('');
		});

		it('异步：拒绝时不添加，文字放回输入框，之后可以再次提交', async () => {
			let ok = false;
			const it = create({ beforeAdd: () => (ok ? Promise.resolve() : Promise.reject(new Error('x'))) });
			await it.type('a');
			await it.enter();
			await flushPromises();
			expect(it.value.value).toEqual([]);
			expect(it.el().value).toBe('a');
			ok = true;
			await it.enter();
			await flushPromises();
			expect(it.value.value).toEqual(['a']);
		});

		it('异步：没通过时，期间有新输入则不放回', async () => {
			const d = defer<any>();
			const it = create({ beforeAdd: () => d.promise });
			await it.type('a');
			await it.enter();
			await it.type('b');
			d.resolve(false);
			await flushPromises();
			expect(it.el().value).toBe('b');
			expect(it.value.value).toEqual([]);
		});

		it('异步：先后提交的按提交顺序添加，等待期间的新文字不清空，外部的改动不丢', async () => {
			const first = defer<any>();
			const results: Record<string, any> = { a: first.promise, b: Promise.resolve() };
			const it = create({ beforeAdd: ({ value }: any) => results[value] });
			await it.type('a');
			await it.enter();
			await it.type('b');
			await it.enter();
			await it.type('bc');
			it.value.value = ['z'];
			await nextTick();
			expect(it.value.value).toEqual(['z']);
			first.resolve(true);
			await flushPromises();
			expect(it.value.value).toEqual(['z', 'a', 'b']);
			expect(it.el().value).toBe('bc');
		});

		it('异步：等待期间禁用或卸载后不再添加', async () => {
			const d = defer<any>();
			const disabled = ref(false);
			const onChange = vi.fn();
			const wrapper = mount(() => (
				<InputTag modelValue={[]} disabled={disabled.value} beforeAdd={() => d.promise} onChange={onChange} />
			));
			await wrapper.find('input').setValue('a');
			await wrapper.find('input').trigger('keydown', { key: 'Enter' });
			disabled.value = true;
			d.resolve(true);
			await flushPromises();
			expect(onChange).not.toHaveBeenCalled();
			wrapper.unmount();

			const e = defer<any>();
			const other = mount(() => (<InputTag modelValue={[]} beforeAdd={() => e.promise} onChange={onChange} />));
			await other.find('input').setValue('a');
			await other.find('input').trigger('keydown', { key: 'Enter' });
			other.unmount();
			e.resolve(true);
			await flushPromises();
			expect(onChange).not.toHaveBeenCalled();
		});
	});

	describe('max', () => {
		it('超出的不添加；选满后只读，仍可退格删除', async () => {
			const it = create({ max: 2 });
			await it.paste('a,b,c');
			expect(it.value.value).toEqual(['a', 'b']);
			expect(it.el().readOnly).toBe(true);
			await it.input().trigger('keydown', { key: 'Backspace' });
			expect(it.value.value).toEqual(['a']);
			expect(it.el().readOnly).toBe(false);
		});

		it('max 为 1 时输出形状仍跟随 modelValue；选满时清空剩余文字', async () => {
			const it = create({ max: 1, modelValue: '' });
			await it.type('a,b');
			await nextTick();
			expect(it.value.value).toBe('a');
			expect(it.el().value).toBe('');
		});
	});

	describe('删除与清空', () => {
		it('输入为空时退格删除最后一个，长按与有文字时不删', async () => {
			const it = create({ modelValue: ['a', 'b'] });
			await it.input().trigger('keydown', { key: 'Backspace', repeat: true });
			await it.type('c');
			await it.input().trigger('keydown', { key: 'Backspace' });
			expect(it.value.value).toEqual(['a', 'b']);
			await it.type('');
			await it.input().trigger('keydown', { key: 'Backspace' });
			expect(it.value.value).toEqual(['a']);
			expect(it.tag().emitted('remove')).toEqual([[{ value: 'b', index: 1 }]]);
		});

		it('外部传入重复的值时按下标删除', async () => {
			const it = create({ modelValue: ['a', 'b', 'a'] });
			await it.wrapper.findAll('.vc-tag__close')[2].trigger('click');
			expect(it.value.value).toEqual(['a', 'b']);
		});

		it('按下标签、空白处时焦点移到输入框，不失焦', async () => {
			const it = create({ modelValue: ['a'] });
			const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
			it.wrapper.find('.vc-tag__close').element.dispatchEvent(e);
			expect(e.defaultPrevented).toBe(true);
			expect(document.activeElement).toBe(it.el());
			const self = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
			it.el().dispatchEvent(self);
			expect(self.defaultPrevented).toBe(false);
		});

		it('clearable：清空值与未提交的文字', async () => {
			const it = create({ modelValue: ['a'], clearable: true });
			await it.type('b');
			await it.wrapper.find('.vc-input__icon-clear').trigger('mousedown');
			expect(it.value.value).toEqual([]);
			expect(it.el().value).toBe('');
			expect(it.tag().emitted('clear')).toEqual([[]]);
			expect(it.tag().emitted('change')).toEqual([[[]]]);
			expect(document.activeElement).toBe(it.el());
		});
	});

	describe('modelValue', () => {
		it('字符串：按 separator 连接与拆开，键入 separator 也拆', async () => {
			const it = create({ modelValue: 'a|b', separator: '|', splitter: [] });
			expect(it.tags()).toEqual(['a', 'b']);
			await it.type('c|');
			expect(it.value.value).toBe('a|b|c');
			expect(it.tags()).toEqual(['a', 'b', 'c']);
		});

		it('nullValue 用于清空后的非数组值，之后再添加时为字符串', async () => {
			const it = create({ modelValue: 'a', nullValue: null });
			await it.input().trigger('keydown', { key: 'Backspace' });
			expect(it.value.value).toBe(null);
			await it.type('b');
			await it.enter();
			expect(it.value.value).toBe('b');
		});

		it('不修改传入的数组', async () => {
			const source = Object.freeze(['a']);
			const it = create({ modelValue: source });
			await it.type('b');
			await it.enter();
			expect(source).toEqual(['a']);
			expect(it.value.value).toEqual(['a', 'b']);
		});
	});

	describe('状态与外观', () => {
		it.each(['disabled', 'readonly'])('%s：不能增删', async (key) => {
			const it = create({ modelValue: ['a'], [key]: true, clearable: true });
			expect(it.wrapper.find('.vc-tag__close').exists()).toBe(false);
			expect(it.wrapper.find('.vc-input__icon-clear').exists()).toBe(false);
			await it.type('b');
			await it.enter();
			await it.paste('c,d');
			await it.type('');
			await it.input().trigger('keydown', { key: 'Backspace' });
			expect(it.value.value).toEqual(['a']);
		});

		it('placeholder 只在没有标签时显示；属性、监听、插槽与标识', async () => {
			const onKeydown = vi.fn();
			const onClick = vi.fn();
			const it = create({
				'placeholder': '请输入',
				'id': 'root',
				'inputId': 'native',
				'data-x': '1',
				'class': 'custom',
				onKeydown,
				onClick
			}, { slots: { prepend: () => '前', append: () => '后' } });
			const root = it.wrapper.find('.vc-input-tag');
			expect(root.attributes('id')).toBe('root');
			expect(root.classes()).toContain('custom');
			expect(it.el().id).toBe('native');
			expect(it.el().dataset.x).toBe('1');
			expect(it.el().placeholder).toBe('请输入');
			expect(it.wrapper.find('.vc-input__prepend').text()).toBe('前');
			expect(it.wrapper.find('.vc-input__append').text()).toBe('后');
			await it.type('a');
			await it.enter();
			expect(onKeydown).toHaveBeenCalledTimes(1);
			await it.input().trigger('click');
			expect(onClick).toHaveBeenCalledTimes(1);
			expect(it.el().placeholder).toBe('');
		});

		it('默认不折叠；maxTags、tagOptions 生效', async () => {
			const modelValue = Array.from({ length: 30 }, (_, i) => `v${i}`);
			expect(create({ modelValue }).tags().length).toBe(30);
			const tagOptions = ({ value }: any) => ({ color: value === 'v0' ? 'success' : 'error' });
			const it = create({ modelValue, maxTags: 2, tagOptions });
			expect(it.tags()).toEqual(['v0', 'v1', '+28']);
			expect(it.wrapper.find('.vc-tag').classes()).toContain('is-success');
			expect(it.wrapper.find('.vc-tags').classes()).not.toContain('is-nowrap');
		});

		it('plaintext', () => {
			const it = create({ modelValue: ['a', 'b'], plaintext: true });
			expect(it.wrapper.find('.vc-input-plaintext').text()).toBe('a, b');
			expect(it.wrapper.find('input').exists()).toBe(false);
			expect(create({ modelValue: [], plaintext: true, extra: '-' }).wrapper.text()).toBe('-');
		});

		it('暴露 focus / blur', async () => {
			const it = create();
			const vm = it.tag().vm as any;
			vm.focus();
			expect(document.activeElement).toBe(it.el());
			vm.blur();
			expect(document.activeElement).not.toBe(it.el());
		});
	});

	describe('getDropPosition', () => {
		// 每个标签宽 40、高 20、间距 10；每行 3 个
		const rects = Array.from({ length: 5 }, (_, i) => {
			const left = (i % 3) * 50;
			const top = Math.floor(i / 3) * 30;
			return { left, right: left + 40, top, bottom: top + 20 };
		});

		it.each([
			['首个之前', 5, 10, { index: 0, isAfter: false }],
			['中线之后', 30, 10, { index: 1, isAfter: false }],
			['行尾', 400, 10, { index: 3, isAfter: true }],
			['下一行行首，下标与行尾相同', -5, 40, { index: 3, isAfter: false }],
			['最后一个之后', 400, 40, { index: 5, isAfter: true }],
			['高于第一行', 5, -100, { index: 0, isAfter: false }],
			['低于最后一行', 400, 1000, { index: 5, isAfter: true }],
			['行间空隙的上半归上一行', 400, 24, { index: 3, isAfter: true }],
			['行间空隙的下半归下一行', 400, 26, { index: 5, isAfter: true }]
		])('%s', (_, x, y, result) => {
			expect(getDropPosition(rects, x, y)).toEqual(result);
		});

		it('没有标签时为 null', () => {
			expect(getDropPosition([], 0, 0)).toBe(null);
		});
	});

	describe('拖拽排序', () => {
		const mouse = (type: string, x: number, options: MouseEventInit = {}) => {
			return new MouseEvent(type, { bubbles: true, cancelable: true, buttons: 1, clientX: x, clientY: 10, ...options });
		};
		// 第 i 个标签：left = i * 50，宽 40、高 20
		const layout = () => vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
			const index = Array.from(this.parentElement?.children || []).indexOf(this);
			return rectOf(this.classList.contains('vc-tag') ? index * 50 : 0, 0, 40, 20);
		});
		const press = (it: ReturnType<typeof create>, index: number, selector = '') => {
			const tag = it.wrapper.findAll('.vc-tags > .vc-tag')[index];
			(selector ? tag.find(selector) : tag).element.dispatchEvent(mouse('mousedown', index * 50 + 10));
		};
		const moveTo = (x: number) => window.dispatchEvent(mouse('mousemove', x));
		const release = (x: number) => window.dispatchEvent(mouse('mouseup', x, { buttons: 0 }));

		afterEach(() => {
			vi.restoreAllMocks();
			// 拖拽结束后会吞掉紧随其后的一次点击，不留给后面的用例
			document.body.click();
		});

		it('向后、向前移动；只发 change，不发 add / remove', async () => {
			layout();
			const it = create({ modelValue: ['a', 'b', 'c'], draggable: true });
			press(it, 0);
			moveTo(85);
			expect(it.wrapper.find('.vc-input-tag__drag-ghost').text()).toBe('a');
			expect(it.wrapper.find('.vc-tags').classes()).toContain('is-dragging');
			release(85);
			await nextTick();
			expect(it.value.value).toEqual(['b', 'a', 'c']);
			expect(it.tags()).toEqual(['b', 'a', 'c']);
			expect(it.wrapper.find('.vc-drag__ghost').exists()).toBe(false);
			expect(it.wrapper.find('.vc-drag__indicator').exists()).toBe(false);
			expect(it.wrapper.findAll('.is-dragging').length).toBe(0);

			press(it, 2);
			moveTo(0);
			release(0);
			await nextTick();
			expect(it.value.value).toEqual(['c', 'b', 'a']);
			expect(it.tag().emitted('change')!.length).toBe(2);
			expect(it.tag().emitted('add')).toBe(undefined);
			expect(it.tag().emitted('remove')).toBe(undefined);
		});

		it('位置不变、按 Esc、拖拽中值变化时不移动', async () => {
			layout();
			const it = create({ modelValue: ['a', 'b', 'c'], draggable: true });
			press(it, 0);
			moveTo(55);
			release(55);
			press(it, 0);
			moveTo(140);
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
			release(140);
			await nextTick();
			expect(it.tag().emitted('change')).toBe(undefined);

			press(it, 0);
			moveTo(140);
			it.value.value = ['a', 'b'];
			await nextTick();
			expect(it.wrapper.find('.vc-drag__ghost').exists()).toBe(false);
			release(140);
			expect(it.tag().emitted('change')).toBe(undefined);
		});

		it.each([
			['没有开启', {}, ''],
			['禁用', { draggable: true, disabled: true }, ''],
			['只读', { draggable: true, readonly: true }, ''],
			['从关闭图标按下', { draggable: true }, '.vc-tag__close']
		])('%s时不能拖拽', async (_, props, selector) => {
			layout();
			const it = create({ modelValue: ['a', 'b', 'c'], ...props });
			press(it, 0, selector);
			moveTo(140);
			expect(it.wrapper.find('.vc-drag__ghost').exists()).toBe(false);
			release(140);
			expect(it.value.value).toEqual(['a', 'b', 'c']);
		});

		it('折叠时只在显示的标签之间移动，折叠标签不能拖', async () => {
			layout();
			const it = create({ modelValue: ['a', 'b', 'c', 'd'], maxTags: 2, draggable: true });
			press(it, 2);
			moveTo(0);
			expect(it.wrapper.find('.vc-drag__ghost').exists()).toBe(false);
			release(0);
			press(it, 0);
			moveTo(500);
			release(500);
			await nextTick();
			expect(it.value.value).toEqual(['b', 'a', 'c', 'd']);
		});
	});

	it.each([['InputTag', InputTag], ['MInputTag', MInputTag]])('%s：输入文字时不重新渲染标签', async (_, Component: any) => {
		const tagOptions = vi.fn(() => ({ color: ['#fff', '#000'] }));
		const updated = vi.fn();
		const wrapper = mount(Component, {
			props: { modelValue: ['a', 'b'], tagOptions },
			global: {
				mixins: [{
					updated(this: any) {
						/^vcm?-tag$/.test(this.$options.name) && updated();
					}
				}]
			}
		});
		mounted.push(wrapper);
		await nextTick();
		tagOptions.mockClear();
		await wrapper.find('input').setValue('c');
		await wrapper.find('input').setValue('cd');
		expect(updated).not.toHaveBeenCalled();
		expect(tagOptions).not.toHaveBeenCalled();
		await wrapper.setProps({ tagOptions: { color: 'success' } });
		expect(updated).toHaveBeenCalledTimes(2);
	});

	describe('MInputTag', () => {
		const createMobile = (props: Record<string, any> = {}) => {
			const value = ref<any>(['a', 'b']);
			const wrapper = mount(() => (<MInputTag v-model={value.value} {...props} />), { attachTo: document.body });
			mounted.push(wrapper);
			return { wrapper, value, input: () => wrapper.find('input') };
		};
		const press = (wrapper: any, selector: string) => {
			const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
			wrapper.find(selector).element.dispatchEvent(e);
			return e;
		};

		it('结构：MInput 外壳、MTag、输入框在标签之后', async () => {
			const { wrapper, value, input } = createMobile({ class: 'custom', tagOptions: { color: 'success' } });
			expect(wrapper.find('.vcm-input').classes()).toEqual(expect.arrayContaining(['vcm-input-tag', 'custom']));
			const content = wrapper.find('.vcm-input-tag__content');
			expect(content.findAll('.vcm-tag.is-large.is-success').map(i => i.text())).toEqual(['a', 'b']);
			expect(content.element.lastElementChild).toBe(input().element);
			expect(input().attributes('enterkeyhint')).toBe('done');
			await input().setValue('c,d');
			expect(value.value).toEqual(['a', 'b', 'c']);
			expect((input().element as HTMLInputElement).value).toBe('d');
		});

		it('点空白处聚焦；没有聚焦时点关闭图标只删除，不弹出键盘', async () => {
			const { wrapper, value, input } = createMobile();
			expect(press(wrapper, '.vc-tag__close').defaultPrevented).toBe(true);
			expect(document.activeElement).not.toBe(input().element);
			await wrapper.find('.vc-tag__close').trigger('click');
			expect(value.value).toEqual(['b']);

			press(wrapper, '.vcm-input-tag__content');
			expect(document.activeElement).toBe(input().element);
			expect(press(wrapper, '.vc-tag__close').defaultPrevented).toBe(true);
			expect(document.activeElement).toBe(input().element);
		});

		it('plaintext', () => {
			expect(createMobile({ plaintext: true }).wrapper.find('.vcm-input-plaintext').text()).toBe('a, b');
		});
	});

	it('表单：变化与失焦时校验，出错时显示错误态', async () => {
		const model = reactive({ value: ['a'] as string[] });
		const rules = { value: [{ required: true, trigger: 'change', message: '必填' }] };
		const wrapper = mount(() => (
			<Form model={model} rules={rules}>
				<FormItem prop="value"><InputTag v-model={model.value} /></FormItem>
			</Form>
		), { attachTo: document.body });
		mounted.push(wrapper);
		await wrapper.find('input').trigger('keydown', { key: 'Backspace' });
		await flushPromises();
		expect(model.value).toEqual([]);
		expect(wrapper.find('.vc-input-tag').classes()).toContain('is-error');
		await wrapper.find('input').setValue('b');
		await wrapper.find('input').trigger('keydown', { key: 'Enter' });
		await flushPromises();
		expect(wrapper.find('.vc-input-tag').classes()).not.toContain('is-error');
	});
});
