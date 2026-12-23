<!-- 接入 TipTap：工具栏、链接、上传、提及与占位都由 Editor 提供，provider 只负责把它们翻译成 TipTap 的命令 -->
<template>
	<div class="demo">
		<div class="demo__row">
			<Button @click="isTiptap = !isTiptap">引擎：{{ isTiptap ? 'TipTap' : 'Quill' }}</Button>
			<Button @click="disabled = !disabled">{{ disabled ? '启用' : '禁用' }}</Button>
			<Button @click="value = ''">清空</Button>
			<Button @click="value = INITIAL">重置内容</Button>
			<Button @click="handleAdd">插入附件</Button>
		</div>
		<p class="demo__result">{{ status }}</p>
		<Editor
			ref="editor"
			v-model="value"
			:provider="isTiptap ? tiptapProvider : quillProvider"
			:disabled="disabled"
			:enhancer="handleEnhancer"
			:mention-options="mentionOptions"
			class="demo__editor"
			@ready="handleReady"
			@focus="status = '已聚焦'"
			@blur="status = '已失焦'"
		/>
		<strong>EditorView</strong>
		<EditorView :value="value" />
		<code class="demo__html">{{ value }}</code>
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { Editor, EditorView, quillProvider } from '../index';
import { Button } from '../../button';

let loader;
// 不进依赖：从 CDN 加载固定版本，各包在 esm.sh 上共用同一份 ProseMirror
const load = () => {
	const url = name => `https://esm.sh/@tiptap/${name}@3.35.3`;
	loader ||= Promise.all([
		import(/* @vite-ignore */ url('core')),
		import(/* @vite-ignore */ url('starter-kit')),
		import(/* @vite-ignore */ url('extensions')),
		import(/* @vite-ignore */ url('extension-text-style')),
		import(/* @vite-ignore */ url('extension-text-align')),
		import(/* @vite-ignore */ url('extension-image')),
		import(/* @vite-ignore */ url('extension-subscript')),
		import(/* @vite-ignore */ url('extension-superscript'))
	]).then(
		modules => Object.assign({}, ...modules),
		(e) => {
			// 加载失败不缓存，下次创建时重试
			loader = undefined;
			throw e;
		}
	);
	return loader;
};

// 音视频与提及：TipTap 没有内置，或结构不同；输出的 HTML 与 quillProvider 一致，EditorView 与 Editor.getMentions 照常可用
const createNodes = ({ Node }) => {
	const createMedia = (name, attributes) => Node.create({
		name,
		group: 'block',
		atom: true,
		addAttributes: () => Object.fromEntries(attributes.map(key => [key, { default: null }])),
		parseHTML: () => [{ tag: name }],
		renderHTML: ({ HTMLAttributes }) => [name, { controls: 'controls', style: 'max-width: 100%', ...HTMLAttributes }]
	});
	const Mention = Node.create({
		name: 'mention',
		group: 'inline',
		inline: true,
		atom: true,
		addAttributes: () => ({
			value: { default: '', parseHTML: el => el.dataset.value, renderHTML: ({ value: v }) => ({ 'data-value': v }) },
			prefix: { default: '', parseHTML: el => el.dataset.prefix, renderHTML: ({ prefix }) => ({ 'data-prefix': prefix }) },
			label: {
				default: '',
				parseHTML: el => el.textContent.slice((el.dataset.prefix || '').length),
				renderHTML: () => ({})
			}
		}),
		parseHTML: () => [{ tag: 'span.vc-editor-mention', priority: 100 }],
		renderHTML: ({ node, HTMLAttributes }) => [
			'span',
			{ class: 'vc-editor-mention', ...HTMLAttributes },
			`${node.attrs.prefix}${node.attrs.label}`
		]
	});
	return [createMedia('video', ['src', 'poster']), createMedia('audio', ['src']), Mention];
};

// 工具 → 命令：value 为 false 时清除
const createMark = name => (chain, value) => (value ? chain.setMark(name) : chain.unsetMark(name));
const createStyle = name => (chain, value) => (
	value ? chain.setMark('textStyle', { [name]: value }) : chain.setMark('textStyle', { [name]: null }).removeEmptyTextStyle()
);
const COMMANDS = {
	'bold': createMark('bold'),
	'italic': createMark('italic'),
	'underline': createMark('underline'),
	'strike': createMark('strike'),
	'color': createStyle('color'),
	'background': createStyle('backgroundColor'),
	'font': createStyle('fontFamily'),
	'font-size': createStyle('fontSize'),
	'script': (chain, value) => {
		chain.unsetMark('subscript').unsetMark('superscript');
		return value ? chain.setMark(value === 'sub' ? 'subscript' : 'superscript') : chain;
	},
	'link': (chain, value) => (value ? chain.setLink({ href: value }) : chain.unsetLink()),
	'header': (chain, value) => (value ? chain.setHeading({ level: Number(value) }) : chain.setParagraph()),
	'blockquote': (chain, value) => (value ? chain.setBlockquote() : chain.unsetBlockquote()),
	'code-block': (chain, value) => (value ? chain.setCodeBlock() : chain.setParagraph()),
	'align': (chain, value) => (value ? chain.setTextAlign(value) : chain.unsetTextAlign()),
	'list': (chain, value) => {
		if (!value) return chain.liftListItem('listItem');
		return value === 'ordered' ? chain.toggleOrderedList() : chain.toggleBulletList();
	},
	'indent': (chain, value) => (value === '+1' ? chain.sinkListItem('listItem') : chain.liftListItem('listItem'))
};
const OTHERS = ['undo', 'redo', 'clean', 'upload/image', 'upload/video'];

// Quill 把对齐与字体存成类名，换成 TipTap 能读的内联样式，否则编辑后丢失；行高、字间距、文字方向等示例没有接入的格式仍会丢失
const convert = (html) => {
	const { body } = new DOMParser().parseFromString(html, 'text/html');
	body.querySelectorAll('[class*="ql-"]').forEach(el => el.classList.forEach((name) => {
		const [, key, v] = name.match(/^ql-(align|font)-(.+)$/) || [];
		key && (el.style[key === 'align' ? 'textAlign' : 'fontFamily'] = v);
	}));
	return body.innerHTML;
};

const toRange = (from, to) => ({ from, to, collapsed: from === to });

/**
 * TipTap 的 Provider
 * @param context ~
 * @param context.el 编辑区容器
 * @param context.value 初始内容
 * @param context.options 合并后的配置，这里只用到 placeholder
 * @param context.disabled 是否禁用
 * @returns ~
 */
const tiptapProvider = async ({ el, value: content, options, disabled: isDisabled }) => {
	const tiptap = await load();
	let placeholder = options.placeholder;
	const editor = new tiptap.Editor({
		element: el,
		content: convert(content),
		editable: !isDisabled,
		extensions: [
			// autolink 开启时，紧跟在链接后输入的文字会并入链接
			tiptap.StarterKit.configure({ link: { openOnClick: false, autolink: false }, trailingNode: false }),
			tiptap.TextStyleKit.configure({ lineHeight: false }),
			tiptap.TextAlign.configure({ types: ['heading', 'paragraph'] }),
			tiptap.Image.configure({ inline: true, allowBase64: true }),
			tiptap.Placeholder.configure({ placeholder: () => placeholder }),
			tiptap.Subscript,
			tiptap.Superscript,
			...createNodes(tiptap)
		]
	});
	const { view } = editor;
	// 未聚焦时光标在文末：直接点工具栏或插入附件时作用于这里。末尾是音视频时放不下光标，取最后一个文字段落
	const moveToEnd = () => {
		let end = 0;
		editor.state.doc.descendants((node, pos) => {
			node.isTextblock && (end = pos + node.nodeSize - 1);
		});
		end && editor.commands.setTextSelection(end);
	};
	moveToEnd();
	const getRange = () => toRange(editor.state.selection.from, editor.state.selection.to);

	const toContent = (node) => {
		switch (node.type) {
			case 'text':
				return { type: 'text', text: node.value };
			case 'link':
				return { type: 'text', text: node.label, marks: [{ type: 'link', attrs: { href: node.value } }] };
			case 'mention':
				return { type: 'mention', attrs: { value: node.value, label: node.label, prefix: node.prefix } };
			default:
				return { type: node.type, attrs: { src: node.value, poster: node.poster } };
		}
	};

	return {
		instance: editor,
		dependencies: { tiptap },

		getValue: () => (editor.isEmpty ? '' : editor.getHTML()),
		setValue: (html) => {
			editor.commands.setContent(convert(html));
			view.hasFocus() || moveToEnd();
		},
		// 第二个参数：不触发 update，禁用不是内容变化
		setDisabled: v => editor.setEditable(!v, false),
		setPlaceholder: (v) => {
			placeholder = v;
			// 占位是装饰，派发一个空事务让它重算
			view.dispatch(editor.state.tr);
		},

		focus: (range) => {
			// commands.focus() 在下一帧才聚焦，组件需要立即读到选区
			view.focus();
			range && editor.commands.setTextSelection(range.to);
		},
		getSelection: () => (view.hasFocus() ? getRange() : null),
		getBounds: ({ from, to }) => tiptap.posToDOMRect(view, from, to),

		getFormats: () => {
			const formats = {};
			['bold', 'italic', 'underline', 'strike', 'blockquote'].forEach((name) => {
				editor.isActive(name) && (formats[name] = true);
			});
			const style = editor.getAttributes('textStyle');
			const values = {
				'color': style.color,
				'background': style.backgroundColor,
				'font': style.fontFamily,
				'font-size': style.fontSize,
				'link': editor.getAttributes('link').href,
				'header': editor.getAttributes('heading').level,
				'align': editor.getAttributes('heading').textAlign || editor.getAttributes('paragraph').textAlign,
				'code-block': editor.isActive('codeBlock'),
				'script': (editor.isActive('subscript') && 'sub') || (editor.isActive('superscript') && 'super'),
				'list': (editor.isActive('orderedList') && 'ordered') || (editor.isActive('bulletList') && 'bullet')
			};
			Object.keys(values).forEach(name => values[name] && (formats[name] = values[name]));
			return formats;
		},
		format: (name, v, range) => {
			const current = getRange();
			const chain = editor.chain();
			range && chain.setTextSelection(range);
			COMMANDS[name]?.(chain, v);
			// 作用于指定范围时，光标留在原处
			range && chain.setTextSelection(current);
			chain.run();
		},
		clearFormat: () => {
			editor.state.selection.empty
				? view.dispatch(editor.state.tr.setStoredMarks([]))
				: editor.chain().unsetAllMarks().clearNodes().run();
		},
		getLink: ({ from, to }) => {
			const link = tiptap.getMarkRange(editor.state.doc.resolve(from), editor.schema.marks.link);
			if (!link || to > link.to) return null;
			const { href } = editor.state.doc.nodeAt(link.from).marks.find(mark => mark.type.name === 'link').attrs;
			return { href, range: toRange(link.from, link.to) };
		},
		supports: (name, v) => {
			if (name === 'list') return v !== 'check';
			return !!COMMANDS[name] || OTHERS.includes(name);
		},

		insert: (node, range = getRange()) => {
			editor.commands.insertContentAt({ from: range.from, to: range.to }, toContent(node));
		},
		undo: () => editor.commands.undo(),
		redo: () => editor.commands.redo(),

		getLine: () => {
			const { empty, $from } = editor.state.selection;
			if (!view.hasFocus() || !empty || !$from.parent.isTextblock) return null;
			const start = $from.start();
			return {
				// 软换行算作空白，其余嵌入节点用占位字符
				text: $from.parent.textBetween(0, $from.parent.content.size, '', leaf => (leaf.type.name === 'hardBreak' ? '\n' : '\uFFFC')),
				offset: $from.parentOffset,
				toRange: (from, to) => toRange(start + from, start + to)
			};
		},

		on: (event, handler) => {
			const name = event === 'change' ? 'update' : 'selectionUpdate';
			editor.on(name, handler);
			return () => editor.off(name, handler);
		},
		destroy: () => editor.destroy()
	};
};

const createImage = color => `data:image/svg+xml,${encodeURIComponent(
	`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80"><rect width="160" height="80" fill="${color}"/></svg>`
)}`;

const INITIAL = [
	'<h2>标题</h2>',
	'<p>选中文字后使用工具栏，<strong>加粗</strong>、<a href="https://example.com">链接</a>；输入 @ 提及 ',
	'<span class="vc-editor-mention" data-value="u1" data-prefix="@">@成员1</span></p>',
	'<ol><li>第一项</li><li>第二项</li></ol>'
].join('');

const editor = ref();
const isTiptap = ref(true);
const disabled = ref(false);
const value = ref(INITIAL);
const status = ref('正在加载编辑器…');
const mentionOptions = {
	data: Array.from({ length: 20 }, (_, index) => ({ value: `u${index + 1}`, label: `成员${index + 1}` }))
};

const handleReady = ({ dependencies }) => {
	status.value = `已就绪：${Object.keys(dependencies).join('、')}`;
};

// 代替上传：直接插入示例图片
const handleEnhancer = async ({ type }) => {
	if (type !== 'image') return false;
	editor.value.add([{ value: createImage('#47cb89'), target: { name: '示例.png' } }]);
	return true;
};

const handleAdd = () => {
	editor.value.add([{ value: 'https://example.com/manual.pdf', target: { name: 'manual.pdf' } }]);
};
</script>
<style scoped>
.demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 16px;
}

.demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.demo__result {
	margin: 0;
}

.demo__editor {
	width: 100%;
	height: 320px;
}

/* TipTap 的占位写在首个空段落的 data-placeholder 上，由使用方绘制 */
.demo__editor :deep(p.is-editor-empty:first-child::before) {
	float: left;
	height: 0;
	color: #909399;
	pointer-events: none;
	content: attr(data-placeholder);
}

.demo__html {
	word-break: break-all;
}
</style>
