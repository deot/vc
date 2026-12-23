import type Quill from 'quill';
import { previewImages } from '../utils';
import { Upload } from '../../upload';
import { EXTENDS_CONTEXT_KEY } from './constant';
import { ACCEPTS } from '../../upload-picker/utils';
import { resolveFileName, resolveFileType } from '../../file-preview/utils';

const MODULE_NAME = 'modules/EventExtend';
const LINE_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, blockquote';

const accepts = {
	image: ACCEPTS.image,
	video: ACCEPTS.video
};

const getResponseValue = (response: unknown) => {
	if (!response || typeof response !== 'object') return;

	const values = [
		Reflect.get(response, 'value'),
		Reflect.get(response, 'source'),
		Reflect.get(response, 'url')
	];
	return values.find((value): value is string => typeof value === 'string');
};

/**
 * 插入位置：当前光标；失焦时（如点了外部按钮、选择文件）为最后一次光标所在处
 * @param editor Quill 实例
 * @returns ~
 */
const getInsertIndex = (editor: Quill) => {
	const range = editor.getSelection();
	return range ? range.index : Math.min(editor.selection.savedRange.index, editor.getLength() - 1);
};

export const insertFile = (body: any, context: any) => {
	if (!body.target) {
		body.target = {
			name: typeof body.value === 'string' ? resolveFileName(body.value) : undefined
		};
	}
	const fileType = resolveFileType(body.target.name);
	const index = getInsertIndex(context.editor);
	// 插入内容占的长度：嵌入节点为 1，附件为文件名的长度
	let length = 1;
	switch (fileType) {
		case 'image':
			context.editor.insertEmbed(index, 'image', body.value);
			break;
		case 'file':
			context.editor.insertText(index, body.target.name, 'link', body.value);
			length = body.target.name.length;
			break;
		case 'audio':
			context.editor.insertEmbed(index, 'vc/audio', {
				src: body.value
			});
			break;
		case 'video':
			context.editor.insertEmbed(index, 'vc/video', {
				src: body.value,
				poster: context.parent?.poster?.({ value: body.value, type: fileType })
			});
			break;
		default :
			break;
	}
	context.editor.setSelection(index + length);
};
export const uploadFile = (type: File | string, context: any) => {
	const silent = typeof type !== 'string';
	const leaf = Upload.open({
		silent,
		accept: silent ? (void 0) : accepts[type],
		onBegin: () => context.parent.onLoading(),
		onComplete: () => context.parent.onLoaded(),
		onFileSuccess: ({ response, file }) => {
			const value = getResponseValue(response);
			if (!value) return;

			insertFile({
				value,
				target: file.target
			}, context);
		}
	});

	silent && leaf.wrapper?.uploadFiles([type]);
	return leaf;
};
/**
 * 对事件模块的扩展（click/drop/paste）
 * 1. 输入框内可拖入图片文件
 * 2. 输入款内可以粘帖文件
 * 3. 点击图片可预览
 * @param QuillClass ~
 */
export const registerEventModule = (QuillClass: typeof Quill) => {
	if (QuillClass.imports[MODULE_NAME]) return;
	class EventModule {
		editor: Quill;
		options: any;
		spinEl: any;
		parent: any;
		constructor(editor: Quill, options = {}) {
			this.editor = editor;
			this.options = options;
			this.spinEl = null;

			// @ts-ignore
			this.parent = editor.options[EXTENDS_CONTEXT_KEY];
			this.operateDOMEvents('add');
			editor.clipboard.addMatcher(Node.ELEMENT_NODE, this.matchLineHeight);
			this.parent.onUnmounted(() => this.operateDOMEvents('remove'));
		}

		operateDOMEvents = (type: string) => {
			const fn = type === 'add' ? this.editor.root.addEventListener : this.editor.root.removeEventListener;
			fn('paste', this.handlePaste, true);
			fn('drop', this.handleDrop, true);
			fn('click', this.handlePreview, true);
		};

		handlePaste = (e: ClipboardEvent) => {
			if (!this.editor.root.contains(e.target as Node) || !this.editor.isEnabled()) return;
			if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length) {
				// word复制过来files存在，这里用text做个区分
				const text = e.clipboardData.getData('text');
				if (!text) {
					e.preventDefault();
					this.readFiles(e.clipboardData.files as any);
				}
			}
		};

		handleDrop = (e: any) => {
			if (!this.editor.root.contains(e.target)) return;
			e.preventDefault();
			// 禁用时不接收拖入的文件
			if (!this.editor.isEnabled()) return;
			if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
				// Quill 的 uploader 模块也监听 drop，会再插入一张 base64 图片
				e.stopImmediatePropagation();
				if (document.caretRangeFromPoint) {
					const selection = document.getSelection();
					const range = document.caretRangeFromPoint(e.clientX, e.clientY);
					if (selection && range) {
						selection.setBaseAndExtent(range.startContainer, range.startOffset, range.startContainer, range.startOffset);
					}
				}
				this.readFiles(e.dataTransfer.files);
			}
		};

		handlePreview = (e: any) => {
			if (!this.parent.previewable) return;
			const ImageBlot = QuillClass.import('formats/image');
			const current = QuillClass.find(e.target) as any;
			// @ts-ignore
			if (current instanceof ImageBlot) {
				previewImages(this.editor.root, current.domNode, this.parent.ImagePreview);
			}
		};

		/**
		 * 旧内容的行高写在行内元素上（<span style="line-height">），行高改为整段格式后读不到；
		 * 段落自身没有行高时，取段内第一个行内行高作为整段行高
		 * @param node 当前元素
		 * @param delta 元素对应的内容
		 * @returns ~
		 */
		matchLineHeight = (node: Node, delta: any) => {
			const element = node as HTMLElement;
			if (!element.matches?.(LINE_SELECTOR) || element.style.lineHeight) return delta;
			const inline = Array.from(element.querySelectorAll<HTMLElement>('[style*="line-height"]'))
				.find(it => it.closest(LINE_SELECTOR) === element);
			const ops = delta.ops;
			const last = ops[ops.length - 1];
			if (!inline || typeof last?.insert !== 'string' || !last.insert.endsWith('\n') || last.attributes?.['line-height']) {
				return delta;
			}
			const Delta = QuillClass.import('delta') as any;
			return delta.compose(new Delta().retain(delta.length() - 1).retain(1, { 'line-height': inline.style.lineHeight }));
		};

		readFiles = (files: any[]) => {
			[].forEach.call(files, (file: any) => {
				if (!file.type && !file.name) return;
				uploadFile(file, this);
			});
		};
	};
	QuillClass.register(MODULE_NAME, EventModule);
};
