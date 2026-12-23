import type Quill from 'quill';
import { registerExtends } from './register';
import { addLineHeightMatcher } from './line-height-matcher';
import { getEditorHTML } from './html';
import type { EditorHandle, EditorNode, EditorProvider, EditorRange } from '../types';

type QuillRange = { index: number; length: number };

// 嵌入节点（图片、提及等）在段落文字里的占位：保持下标与编辑器一致，且不算作空白（紧跟在它后面的前缀不触发提及）
const EMBED_CHAR = '\uFFFC';

const toRange = (index: number, length: number): EditorRange & QuillRange => ({ index, length, collapsed: !length });

/**
 * 优先使用 window.quill，否则动态导入；兼容不同打包工具的默认导出
 * @returns Quill 构造器
 */
const load = async (): Promise<typeof Quill> => {
	const module = (window as any).quill || await import('quill');
	return module.default || module;
};

/**
 * 内置的 Quill Provider
 *
 * options 作为 Quill 的初始化配置；工具栏由组件渲染，theme 与 modules.toolbar 不生效
 * @param context ~
 * @param context.el 编辑区容器
 * @param context.value 初始内容
 * @param context.options 合并后的配置；toolbar 里自定义的字号、行高、字间距并入格式白名单
 * @param context.disabled 是否禁用
 * @param context.register 创建前以 Quill 构造器调用，用于注册扩展
 * @returns ~
 */
export const quillProvider: EditorProvider = async ({ el, value, options, disabled, register }) => {
	const QuillClass = await load();
	registerExtends(QuillClass, options.toolbar);
	register?.(QuillClass);

	const modules = { ...options.modules };
	delete modules.toolbar;
	// 旧版本的内置模块，配置里可能还留着；粘贴、拖入与图片预览现由组件处理
	delete modules.EventExtend;
	const quill = new QuillClass(el, { ...options, theme: undefined, modules });
	addLineHeightMatcher(quill);

	// Quill 只看文档的选区：Firefox 里焦点移到输入框后，文档的选区仍在编辑区内
	const getSelection = () => (quill.hasFocus() ? quill.getSelection() : null);

	const setValue = (html: string) => {
		const range = getSelection();
		// 不用 clipboard.dangerouslyPasteHTML 直接写入：它会移动光标，从而抢占焦点
		html ? quill.setContents(quill.clipboard.convert({ html, text: '' })) : quill.setText('');
		const end = quill.getLength() - 1;
		if (range) {
			quill.setSelection(Math.min(range.index, end), 0, 'silent');
		} else {
			// 未聚焦：下次聚焦（如点工具栏）或插入时在文末
			quill.selection.savedRange = toRange(end, 0) as any;
		}
	};

	value && setValue(value);
	// 初始内容不进入撤销记录，否则撤销会清空内容
	quill.history.clear();
	quill.enable(!disabled);

	const getSavedRange = (): QuillRange => {
		const { index, length } = quill.selection.savedRange;
		const start = Math.min(index, quill.getLength() - 1);
		return { index: start, length: Math.min(length, quill.getLength() - 1 - start) };
	};
	const getCurrentRange = (): QuillRange => getSelection() || getSavedRange();
	// user 来源的修改在禁用时会被 Quill 忽略，而 add() 在禁用时仍可插入
	const getSource = () => (quill.isEnabled() ? 'user' : 'api');

	const embed = (index: number, node: EditorNode) => {
		const source = getSource();
		switch (node.type) {
			case 'text':
				quill.insertText(index, node.value, source);
				return node.value.length;
			case 'link':
				quill.insertText(index, node.label, 'link', node.value, source);
				return node.label.length;
			case 'audio':
				quill.insertEmbed(index, 'vc/audio', { src: node.value }, source);
				return 1;
			case 'video':
				quill.insertEmbed(index, 'vc/video', { src: node.value, poster: node.poster }, source);
				return 1;
			case 'mention':
				quill.insertEmbed(index, 'vc/mention', { value: node.value, label: node.label, prefix: node.prefix }, source);
				return 1;
			case 'iframe':
				quill.insertEmbed(index, 'video', node.value, source);
				return 1;
			default:
				quill.insertEmbed(index, node.type, node.value, source);
				return 1;
		}
	};

	const handle: EditorHandle = {
		instance: quill,
		dependencies: { quill: QuillClass },

		getValue: () => getEditorHTML(quill),
		setValue,
		setDisabled: v => quill.enable(!v),
		setPlaceholder: v => (quill.root.dataset.placeholder = v),

		focus: (range) => {
			quill.focus();
			range && quill.setSelection(range.index + range.length, 0, 'user');
		},
		getSelection: () => {
			const range = getSelection();
			return range && toRange(range.index, range.length);
		},
		getBounds: ({ index, length }) => {
			const bounds = quill.getBounds(index, length);
			if (!bounds) return null;
			const rect = quill.container.getBoundingClientRect();
			return { top: rect.top + bounds.top, left: rect.left + bounds.left, width: bounds.width, height: bounds.height };
		},

		getFormats: () => {
			const formats = quill.getFormat(getCurrentRange());
			// 待办项按是否完成分为两种，工具栏上是同一个工具
			return ['checked', 'unchecked'].includes(formats.list as string) ? { ...formats, list: 'check' } : formats;
		},
		format: (name, v, range) => {
			const next = name === 'list' && v === 'check' ? 'unchecked' : v;
			range
				? quill.formatText(range.index, range.length, name, next, 'user')
				: quill.format(name, next, 'user');
		},
		clearFormat: () => {
			const range = getCurrentRange();
			if (range.length) {
				quill.removeFormat(range.index, range.length, 'user');
				return;
			}
			const { Scope } = QuillClass.import('parchment') as any;
			Object.keys(quill.getFormat(range)).forEach((key) => {
				quill.scroll.query(key, Scope.INLINE) && quill.format(key, false, 'user');
			});
		},
		getLink: ({ index, length }) => {
			const LinkBlot = QuillClass.import('formats/link') as any;
			const [link, offset] = quill.scroll.descendant(LinkBlot, index) as any;
			// 选中文字时，只有完全落在同一个链接里才算
			if (!link || (length && length > link.length() - offset)) return null;
			const range = toRange(index - offset, link.length());
			return { href: String(quill.getFormat(range).link || ''), range };
		},

		insert: (node, range) => {
			const { index, length } = (range as EditorRange & QuillRange) || getCurrentRange();
			length && quill.deleteText(index, length, getSource());
			const size = embed(index, node);
			quill.setSelection(index + size, 0, getSource());
		},
		undo: () => quill.history.undo(),
		redo: () => quill.history.redo(),

		getLine: () => {
			const range = getSelection();
			if (!range || range.length) return null;
			const [line, offset] = quill.getLine(range.index);
			if (!line) return null;
			const start = range.index - offset;
			const text = quill.getContents(start, Math.max(0, line.length() - 1)).ops
				.map(op => (typeof op.insert === 'string' ? op.insert : EMBED_CHAR))
				.join('');
			return { text, offset, toRange: (from, to) => toRange(start + from, to - from) };
		},

		on: (event, handler) => {
			if (event === 'change') {
				quill.on('text-change', handler);
				return () => quill.off('text-change', handler);
			}
			// selection-change 不含静默的选区变化（如输入后光标后移），用 editor-change
			const listener = (type: string) => type === 'selection-change' && handler();
			quill.on('editor-change', listener);
			return () => quill.off('editor-change', listener);
		},
		// Quill 没有销毁方法：监听由组件取消，实例随容器一起释放
		destroy: () => {}
	};
	return handle;
};
