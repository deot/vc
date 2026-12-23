// @vitest-environment jsdom

import { Editor } from '@deot/vc-components';
import type { EditorHandle, EditorProvider } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VcInstance } from '../../vc';
import { Upload } from '../../upload';
import { ImagePreview } from '../../file-preview';
import { flush, sleep } from './utils';

/**
 * 不依赖任何编辑器库的 Provider：选区是编号，不是下标，确认组件不做位置运算
 * @param overrides 覆盖句柄的成员；值为 undefined 表示不实现
 * @returns ~
 */
const createProvider = (overrides: Partial<EditorHandle> = {}) => {
	const handlers: Record<string, Set<() => void>> = { change: new Set(), selection: new Set() };
	const state = { value: '', selection: null as any, formats: {} as Record<string, any> };
	const emit = (event: string) => handlers[event].forEach(fn => fn());
	const calls: any[] = [];
	const instance = { name: 'fake' };
	let el!: HTMLElement;
	const handle = {
		instance,
		dependencies: { fake: 1 },
		getValue: () => state.value,
		setValue: vi.fn((v: string) => {
			state.value = v;
			emit('change');
		}),
		setDisabled: vi.fn(),
		setPlaceholder: vi.fn(),
		focus: vi.fn(() => (state.selection ||= { id: 'caret', collapsed: true })),
		getSelection: () => state.selection,
		getBounds: () => ({ top: 10, left: 20, width: 0, height: 16 }),
		getFormats: () => state.formats,
		format: vi.fn(),
		clearFormat: vi.fn(),
		getLink: vi.fn(() => null),
		insert: vi.fn(),
		undo: vi.fn(),
		redo: vi.fn(),
		on: (event: string, fn: () => void) => {
			handlers[event].add(fn);
			return () => handlers[event].delete(fn);
		},
		destroy: vi.fn(),
		...overrides
	} as any;
	const provider = vi.fn((context: any) => {
		calls.push(context);
		el = context.el;
		el.innerHTML = '<div contenteditable="true" tabindex="0"><p>text<img src="https://site/a.png"></p></div>';
		state.value = context.value;
		return handle;
	}) as unknown as EditorProvider & ReturnType<typeof vi.fn>;
	return {
		provider, handle, state, emit, calls, instance, handlers,
		get el() {
			return el;
		}
	};
};

const mountEditor = async (props: Record<string, any>) => {
	const wrapper = mount(Editor, { attachTo: document.body, props });
	await flush();
	return wrapper;
};

describe('Editor provider', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		VcInstance.options.Editor = { provider: undefined, options: undefined, enhancer: undefined };
		vi.restoreAllMocks();
	});

	it('以容器、内容与合并后的配置创建；实例从 ref、事件、插槽与 ready 取得', async () => {
		const fake = createProvider();
		const register = vi.fn();
		const toolbar = vi.fn(() => null);
		const wrapper = mount(Editor, {
			attachTo: document.body,
			props: { provider: fake.provider, modelValue: '<p>a</p>', disabled: true, register, options: { toolbar: ['bold'], custom: 1 } },
			slots: { toolbar }
		});
		await flush();

		expect(fake.calls).toHaveLength(1);
		expect(fake.calls[0]).toEqual({
			el: wrapper.find('.vc-editor__content').element,
			value: '<p>a</p>',
			disabled: true,
			register,
			options: expect.objectContaining({ toolbar: ['bold'], custom: 1, placeholder: expect.any(String) })
		});
		expect((wrapper.vm as any).editor).toBe(fake.instance);
		expect(wrapper.emitted('ready')).toEqual([[{ instance: fake.instance, dependencies: { fake: 1 } }]]);
		expect(toolbar).toHaveBeenLastCalledWith(expect.objectContaining({ editor: fake.instance }));

		fake.state.value = '<p>b</p>';
		fake.emit('change');
		expect(wrapper.emitted('update:modelValue')).toEqual([['<p>b</p>']]);
		expect(wrapper.emitted('change')).toEqual([[{ value: '<p>b</p>', editor: fake.instance }]]);

		wrapper.unmount();
		expect(fake.handle.destroy).toHaveBeenCalledTimes(1);
		expect(fake.handlers.change.size + fake.handlers.selection.size).toBe(0);
	});

	it('全局 provider；组件的优先', async () => {
		const global = createProvider();
		const own = createProvider();
		VcInstance.options.Editor!.provider = global.provider;
		const first = await mountEditor({});
		const second = await mountEditor({ provider: own.provider });
		expect(global.calls).toHaveLength(1);
		expect(own.calls).toHaveLength(1);
		first.unmount();
		second.unmount();
	});

	it('异步创建：期间的属性变化补上；期间卸载则销毁', async () => {
		const fake = createProvider();
		let resolve!: () => void;
		const provider = (context: any) => new Promise<EditorHandle>((r) => {
			resolve = () => r((fake.provider as any)(context));
		});
		const wrapper = mount(Editor, { props: { provider, modelValue: '<p>a</p>', options: { placeholder: 'a' } } });
		await flush();
		await wrapper.setProps({ modelValue: '<p>b</p>', disabled: true, options: { placeholder: 'b' } });
		resolve();
		await flush();
		expect(fake.handle.setValue).toHaveBeenCalledWith('<p>b</p>');
		expect(fake.handle.setDisabled).toHaveBeenCalledWith(true);
		expect(fake.handle.setPlaceholder).toHaveBeenCalledWith('b');
		wrapper.unmount();

		const late = mount(Editor, { props: { provider } });
		await flush();
		fake.handle.destroy.mockClear();
		late.unmount();
		resolve();
		await flush();
		expect(fake.handle.destroy).toHaveBeenCalledTimes(1);
		expect(late.emitted('ready')).toBeUndefined();
	});

	it('切换 provider：销毁旧实例，在新的空容器里重建并保留内容（未绑定 v-model 时也是）', async () => {
		const a = createProvider();
		const b = createProvider();
		const wrapper = await mountEditor({ provider: a.provider });
		a.state.value = '<p>typed</p>';
		a.emit('change');
		await wrapper.setProps({ provider: b.provider });
		await flush();
		expect(a.handle.destroy).toHaveBeenCalledTimes(1);
		expect(b.calls[0].value).toBe('<p>typed</p>');
		expect(b.el).not.toBe(a.el);
		expect((wrapper.vm as any).editor).toBe(b.instance);
		expect(wrapper.emitted('ready')).toHaveLength(2);

		// 连续切换只按最后一次创建
		wrapper.setProps({ provider: a.provider });
		await nextTick();
		await wrapper.setProps({ provider: b.provider });
		await flush();
		expect((wrapper.vm as any).editor).toBe(b.instance);
		expect(b.handle.destroy).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});

	it('supports：不支持的工具与取值不显示，空的分组去掉；不询问撤销、重做', async () => {
		const supports = vi.fn((name: string, value?: any) => ({
			'bold': true,
			'header': value === undefined || value === 1,
			'color': value === undefined,
			'upload/image': true
		} as Record<string, boolean>)[name] ?? false);
		const fake = createProvider({ supports });
		const wrapper = await mountEditor({
			provider: fake.provider,
			options: {
				toolbar: [
					['bold', 'italic'],
					['link'],
					['undo', 'redo'],
					[{ header: 1 }, { header: 2 }, { header: [1, 2, false] }, 'color'],
					['upload/image', 'upload/video']
				]
			}
		});
		expect(wrapper.findAll('.vc-editor__group')).toHaveLength(4);
		const names = wrapper.findAll('.vc-editor__tool').map(tool => tool.classes()[1]);
		expect(names).toEqual(['is-bold', 'is-undo', 'is-redo', 'is-header', 'is-upload']);
		expect(supports.mock.calls.some(([name]) => ['undo', 'redo'].includes(name))).toBe(false);
		await wrapper.find('.vc-editor__select.is-header').trigger('click');
		await flush();
		expect(document.querySelectorAll('.vc-editor-dropdown .vc-dropdown-item')).toHaveLength(2);
		wrapper.unmount();
	});

	it('输入、父组件重新渲染时工具栏不更新；extend 插槽的变化照常显示', async () => {
		const fake = createProvider();
		const value = ref('');
		const count = ref(0);
		const updated = vi.fn();
		const wrapper = mount(() => (
			<Editor
				provider={fake.provider}
				modelValue={value.value}
				// 内联对象：每次渲染都是新的
				options={{ toolbar: ['bold', { header: [1, false] }, 'color'] }}
				onUpdate:modelValue={(v: string) => (value.value = v)}
			/>
		), {
			global: {
				mixins: [{
					updated() {
						updated(this.$options.name);
					}
				}]
			}
		});
		await flush();
		updated.mockClear();
		fake.state.value = '<p>a</p>';
		fake.emit('change');
		await flush();
		const names = updated.mock.calls.map(([name]) => name);
		expect(names).toContain('vc-editor');
		expect(names.filter(name => /toolbar|select|color|dropdown|popover/.test(name || ''))).toEqual([]);
		wrapper.unmount();

		const extended = mount(() => (
			<Editor provider={fake.provider} options={{ toolbar: ['bold'] }}>
				{{ extend: () => <i class="extra">{count.value}</i> }}
			</Editor>
		));
		await flush();
		count.value++;
		await nextTick();
		expect(extended.find('.extra').text()).toBe('1');
		extended.unmount();
	});

	it('格式：切换、联动与换向由组件算好，provider 只收到最终的取值', async () => {
		const fake = createProvider();
		const wrapper = await mountEditor({
			provider: fake.provider,
			options: { toolbar: [['bold', 'code-block', 'clean', 'undo', 'redo'], [{ list: 'check' }, { indent: '+1' }, { direction: 'rtl' }]] }
		});
		const click = (name: string) => wrapper.find(`.vc-editor__tool.is-${name}`).trigger('click');
		await click('bold');
		expect(fake.handle.format).toHaveBeenLastCalledWith('bold', true);
		await click('direction');
		expect(fake.handle.format.mock.calls.slice(-2)).toEqual([['align', 'right'], ['direction', 'rtl']]);

		fake.state.formats = { 'bold': true, 'code-block': 'plain', 'list': 'check', 'direction': 'rtl', 'align': 'right' };
		fake.emit('selection');
		await nextTick();
		expect(wrapper.findAll('.vc-editor__tool.is-active')).toHaveLength(4);
		await click('bold');
		expect(fake.handle.format).toHaveBeenLastCalledWith('bold', false);
		await click('code-block');
		expect(fake.handle.format).toHaveBeenLastCalledWith('code-block', false);
		await click('list');
		expect(fake.handle.format).toHaveBeenLastCalledWith('list', false);
		await click('indent');
		expect(fake.handle.format).toHaveBeenLastCalledWith('indent', '-1');
		await click('direction');
		expect(fake.handle.format.mock.calls.slice(-2)).toEqual([['align', false], ['direction', false]]);
		await click('clean');
		await click('undo');
		await click('redo');
		expect(fake.handle.clearFormat).toHaveBeenCalledTimes(1);
		expect(fake.handle.undo).toHaveBeenCalledTimes(1);
		expect(fake.handle.redo).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});

	it('链接、视频与公式：选区原样交回', async () => {
		const fake = createProvider();
		const wrapper = await mountEditor({ provider: fake.provider, options: { toolbar: ['link', 'video', 'formula'] } });
		const save = async (name: string, value: string) => {
			await wrapper.find(`.vc-editor__tool.is-${name}`).trigger('click');
			await flush();
			const input = document.querySelector<HTMLInputElement>('.vc-editor-prompt input')!;
			input.value = value;
			input.dispatchEvent(new Event('input'));
			await nextTick();
			document.querySelector<HTMLElement>('.vc-editor-prompt .vc-button')!.click();
			await sleep(300);
		};
		const caret = { id: 'caret', collapsed: true };
		await save('link', 'https://site/a');
		expect(fake.handle.insert).toHaveBeenLastCalledWith({ type: 'link', value: 'https://site/a', label: 'https://site/a' }, caret);
		await save('video', 'https://site/embed');
		expect(fake.handle.insert).toHaveBeenLastCalledWith({ type: 'iframe', value: 'https://site/embed' }, caret);
		await save('formula', 'x^2');
		expect(fake.handle.insert).toHaveBeenLastCalledWith({ type: 'formula', value: 'x^2' }, caret);

		const selected = { id: 'selected', collapsed: false };
		fake.state.selection = selected;
		await save('link', 'https://site/b');
		expect(fake.handle.format).toHaveBeenLastCalledWith('link', 'https://site/b', selected);
		expect(fake.handle.focus).toHaveBeenLastCalledWith(selected);

		const whole = { id: 'whole', collapsed: false };
		fake.handle.getLink.mockReturnValue({ href: 'https://site/b', range: whole });
		await save('link', '');
		expect(fake.handle.format).toHaveBeenLastCalledWith('link', false, whole);
		wrapper.unmount();
	});

	it('Ctrl + K 打开链接输入，不再交给编辑器库；带 Shift 或禁用时不处理', async () => {
		const fake = createProvider();
		const wrapper = await mountEditor({ provider: fake.provider });
		const target = fake.el.firstElementChild!;
		const onKeydown = vi.fn();
		target.addEventListener('keydown', onKeydown);
		const press = (init: KeyboardEventInit) => {
			const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true, ...init });
			target.dispatchEvent(event);
			return event;
		};
		expect(press({ shiftKey: true }).defaultPrevented).toBe(false);
		expect(onKeydown).toHaveBeenCalledTimes(1);
		expect(press({}).defaultPrevented).toBe(true);
		expect(onKeydown).toHaveBeenCalledTimes(1);
		await flush();
		expect(document.querySelector('.vc-editor-prompt input')).not.toBe(null);
		wrapper.unmount();
	});

	it('没有选中内容时用快捷键切换格式：按钮随之更新', async () => {
		const fake = createProvider();
		const wrapper = await mountEditor({ provider: fake.provider });
		fake.state.selection = { id: 'caret', collapsed: true };
		const target = fake.el.firstElementChild!;
		// 编辑器库在自己的 keydown 里处理，不触发 change 与 selection
		target.addEventListener('keydown', () => (fake.state.formats = { bold: true }));
		target.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true }));
		await nextTick();
		expect(wrapper.find('.vc-editor__tool.is-bold').classes()).toContain('is-active');
		wrapper.unmount();
	});

	it('提及：在段落文字里找词，选区由 toRange 给出；没有 getLine 时不开启', async () => {
		const line = { text: '你好 @成', offset: 5 };
		const toRange = (start: number, end: number) => ({ id: `p1:${start}-${end}`, collapsed: start === end });
		const fake = createProvider({ getLine: () => ({ ...line, toRange }) });
		const mentionOptions = { data: [{ value: 'u1', label: '成员' }] };
		const wrapper = await mountEditor({ provider: fake.provider, mentionOptions });
		fake.emit('change');
		await flush();
		document.querySelector<HTMLElement>('.vc-suggest .vc-select-option')!.click();
		await flush();
		expect(fake.handle.insert.mock.calls).toEqual([
			[{ type: 'mention', value: 'u1', label: '成员', prefix: '@' }, toRange(3, 5)],
			[{ type: 'text', value: ' ' }]
		]);
		expect(wrapper.emitted('mention-select')![0][0]).toEqual(expect.objectContaining({ value: 'u1', editor: fake.instance }));
		wrapper.unmount();

		const plain = createProvider();
		const other = await mountEditor({ provider: plain.provider, mentionOptions });
		expect(other.find('.vc-editor__mention-anchor').exists()).toBe(false);
		other.unmount();
	});

	it('add：按文件类型插入，名称与类型读取 FilePreview 配置', async () => {
		const fake = createProvider();
		const wrapper = await mountEditor({ provider: fake.provider, poster: ({ value, type }: any) => `${type}:${value}` });
		const add = (value: string, name?: string) => {
			(wrapper.vm as any).add([name ? { value, target: { name } } : { value }]);
			return fake.handle.insert.mock.calls.at(-1)[0];
		};
		expect(add('https://site/a', 'a.png')).toEqual({ type: 'image', value: 'https://site/a' });
		expect(add('https://site/a', 'a.mp3')).toEqual({ type: 'audio', value: 'https://site/a' });
		expect(add('https://site/a', 'a.mp4')).toEqual({ type: 'video', value: 'https://site/a', poster: 'video:https://site/a' });
		expect(add('https://site/a', 'a.pdf')).toEqual({ type: 'link', value: 'https://site/a', label: 'a.pdf' });
		expect(add('https://site/b.png')).toEqual({ type: 'image', value: 'https://site/b.png' });

		VcInstance.options.FilePreview!.getFileName = ({ source }) => (source.includes('download') ? '报价单.pdf' : undefined);
		VcInstance.options.FilePreview!.getFileType = ({ source }) => (/\.jpg!/.test(source) ? 'image' : undefined);
		try {
			expect(add('https://site/download?id=1')).toEqual({ type: 'link', value: 'https://site/download?id=1', label: '报价单.pdf' });
			expect(add('https://site/a.jpg!4-4')).toEqual({ type: 'image', value: 'https://site/a.jpg!4-4' });
		} finally {
			VcInstance.options.FilePreview!.getFileName = undefined;
			VcInstance.options.FilePreview!.getFileType = undefined;
		}
		wrapper.unmount();
	});

	it('粘贴、拖入文件由组件上传，不再交给编辑器库；禁用时不上传', async () => {
		const uploadFiles = vi.fn();
		vi.spyOn(Upload, 'open').mockImplementation((options: any) => {
			options.onFileSuccess({ response: { url: 'https://site/up.png' }, file: { target: { name: 'up.png' } } });
			return { wrapper: { uploadFiles } } as any;
		});
		const fake = createProvider();
		const wrapper = await mountEditor({ provider: fake.provider });
		const target = fake.el.firstElementChild!;
		const onEvent = vi.fn();
		target.addEventListener('paste', onEvent);
		target.addEventListener('drop', onEvent);
		const file = new File(['a'], 'a.png', { type: 'image/png' });
		const fire = (type: string, data: Record<string, any>) => {
			const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), data);
			target.dispatchEvent(event);
			return event;
		};

		const text = target.querySelector('p')!.firstChild!;
		(document as any).caretPositionFromPoint = () => ({ offsetNode: text, offset: 2 });
		expect(fire('drop', { dataTransfer: { files: [file] } }).defaultPrevented).toBe(true);
		delete (document as any).caretPositionFromPoint;
		// 光标移到松手的位置
		expect(document.activeElement).toBe(target);
		expect([document.getSelection()!.anchorNode, document.getSelection()!.anchorOffset]).toEqual([text, 2]);
		expect(uploadFiles).toHaveBeenLastCalledWith([file]);
		expect(fake.handle.insert).toHaveBeenLastCalledWith({ type: 'image', value: 'https://site/up.png' });

		fire('paste', { clipboardData: { files: [file], getData: () => '' } });
		expect(uploadFiles).toHaveBeenCalledTimes(2);
		expect(onEvent).not.toHaveBeenCalled();

		// 带文字的粘贴（Word）与没有文件的拖放留给编辑器库
		fire('paste', { clipboardData: { files: [file], getData: () => 'text' } });
		expect(fire('drop', { dataTransfer: { files: [] } }).defaultPrevented).toBe(false);
		expect(onEvent).toHaveBeenCalledTimes(2);

		await wrapper.setProps({ disabled: true });
		fire('paste', { clipboardData: { files: [file], getData: () => '' } });
		// 仍阻止默认行为，否则浏览器会打开文件
		expect(fire('drop', { dataTransfer: { files: [file] } }).defaultPrevented).toBe(true);
		expect(uploadFiles).toHaveBeenCalledTimes(2);
		wrapper.unmount();
	});

	it('点击编辑区内的图片打开预览；previewable 为 false 时不打开', async () => {
		const open = vi.spyOn(ImagePreview, 'open').mockReturnValue({} as any);
		const fake = createProvider();
		const wrapper = await mountEditor({ provider: fake.provider });
		const image = fake.el.querySelector('img')!;
		image.click();
		expect(open).toHaveBeenCalledWith({ current: 0, data: [{ source: 'https://site/a.png', element: image }] });
		await wrapper.setProps({ previewable: false });
		image.click();
		expect(open).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});
});
