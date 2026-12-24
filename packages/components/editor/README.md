## 富文本（Editor）

HTML 富文本编辑器，提供格式工具栏、提及、图片预览和上传扩展；通过 Provider 接入编辑器库（内置 Quill）。EditorView 用于展示 HTML 内容。

移动端入口导出的 `MEditor`、`MEditorView` 与 `Editor`、`EditorView` 的属性、事件、插槽相同，工具栏、选择项与尺寸按移动端重做，见 [移动端](#移动端)。

### 何时使用

- 编辑包含标题、列表、链接和媒体的内容。
- 将编辑结果通过 `v-model` 保存，并用 `EditorView` 展示。
- 需要改用其它编辑器库时，见[接入其它编辑器](#接入其它编辑器)。

### 基础用法

输入内容后，下方预览会同步更新。`disabled` 控制编辑区域是否可编辑；通过 `options.toolbar` 选择需要的工具。`ready` 在编辑器创建完成后触发，`input`、`change`、`focus`、`blur` 的参数都是 `{ value, editor }`。`EditorView` 按 HTML 渲染 `value`，`previewable`（默认开启）时点击图片打开预览。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="editor-demo">
		<div class="editor-demo__row">
			<Button @click="handleToggle">{{ isDisabled ? '启用编辑' : '禁用编辑' }}</Button>
			<Button @click="handleClear">清空内容</Button>
		</div>
		<Editor
			v-model="value"
			:disabled="isDisabled"
			:options="options"
			class="editor-demo__input"
			@ready="handleReady"
			@focus="handleFocus"
			@blur="handleBlur"
			@change="handleChange"
		/>
		<p class="editor-demo__result">{{ status }}，change 触发 {{ changeCount }} 次</p>
		<EditorView :value="value" class="editor-demo__view" />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Editor, EditorView } from '@deot/vc';

const image = 'data:image/svg+xml,' + encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#5b8ff9"/></svg>'
);

const value = ref(`<p>试试选中文字，再点击<strong>加粗</strong>工具。</p><p><img src="${image}"></p>`);
const isDisabled = ref(false);
const status = ref('初始化中');
const changeCount = ref(0);
const options = {
	toolbar: [
		['bold', 'italic', 'underline'],
		[{ header: [1, 2, 3, false] }, { list: 'ordered' }, { list: 'bullet' }],
		['link', 'undo', 'redo']
	]
};

const handleToggle = () => {
	isDisabled.value = !isDisabled.value;
};

const handleClear = () => {
	value.value = '';
};

const handleReady = () => {
	status.value = '已就绪';
};

const handleFocus = () => {
	status.value = '已聚焦';
};

const handleBlur = () => {
	status.value = '已失焦';
};

const handleChange = () => {
	changeCount.value++;
};
</script>

<style scoped>
.editor-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.editor-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.editor-demo__input {
	width: 100%;
	height: 240px;
}

.editor-demo__result {
	margin: 0;
}

.editor-demo__view {
	padding: 12px;
	border: 1px solid var(--vc-color-light-deeper);
	border-radius: 8px;
}
</style>
```
:::

### 接入上传

默认工具栏包含 `upload/image` 和 `upload/video`，通过 `Upload.open()` 上传。先配置公开的 `VcInstance.configure({ Upload: … })` 上传能力；成功响应应包含字符串 `value`、`source` 或 `url`，依次取首个字符串作为文件地址。

工具栏上传前会调用 `enhancer({ instance, type, types })`（`types` 为 `[type]`，与 UploadPicker 的签名一致），异步返回真值时终止默认上传。可在自定义资源选择完成后调用组件实例的 `add()` 插入资源。粘贴或拖入文件走默认上传流程，不经过工具栏 enhancer。

资源类型根据 `target.name` 识别；省略 `target` 时从地址推导文件名。两者分别读取全局 `VcInstance.options.FilePreview.getFileType`、`getFileName`，未配置或返回空值时使用内置规则（按扩展名识别；取地址最后一段，去掉 `?`、`#` 之后的部分并解码）。普通文件插入链接，图片、音频和视频插入对应媒体元素。插入到光标处并替换选中的内容；未聚焦时使用最后一次的光标位置，从未聚焦过时插到文末。应在 `ready` 后调用。

下例中 `enhancer` 拦截工具栏上传，改为插入示例图片；`extend` 插槽在默认工具栏末尾追加按钮；`poster` 为插入的视频设置封面；`previewable` 为 `false` 时点击编辑区内的图片不打开预览；`register` 在创建编辑器前拿到 Quill 构造器，用于注册扩展；组件 ref 的 `editor` 为编辑器库的实例，默认是 Quill 实例。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="editor-demo">
		<Editor
			ref="editorRef"
			v-model="value"
			:options="options"
			:enhancer="handleEnhancer"
			:poster="handlePoster"
			:previewable="false"
			:register="handleRegister"
			class="editor-demo__input"
		>
			<template #extend>
				<Button size="small" @click="handleAddFile">插入附件</Button>
			</template>
		</Editor>
		<p class="editor-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Editor } from '@deot/vc';

const createImage = color => 'data:image/svg+xml,' + encodeURIComponent(
	`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="${color}"/></svg>`
);

const editorRef = ref();
const value = ref('<p>点击工具栏的图片按钮，或末尾的「插入附件」。</p>');
const status = ref('');
const options = {
	toolbar: [['bold', 'italic'], ['upload/image', 'upload/video']]
};

const handleRegister = (QuillClass) => {
	status.value = `已加载 Quill ${QuillClass.version || ''}`;
};

const handlePoster = () => createImage('#023047');

const handleEnhancer = async ({ type }) => {
	if (type !== 'image') return false;
	editorRef.value.add([{ value: createImage('#47cb89'), target: { name: '示例.png' } }]);
	status.value = '已由 enhancer 插入图片';
	return true;
};

const handleAddFile = () => {
	editorRef.value.add([{ value: 'https://example.com/manual.pdf', target: { name: 'manual.pdf' } }]);
	status.value = `已插入附件，当前 ${editorRef.value.editor.getLength()} 个字符`;
};
</script>

<style scoped>
.editor-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.editor-demo__input {
	width: 100%;
	height: 240px;
}

.editor-demo__result {
	margin: 0;
}
</style>
```
:::

### 自定义工具栏

`toolbar` 插槽替换默认工具栏，参数 `formats` 为当前选区的格式，`format(name, value?, toggle?)` 应用格式（`toggle` 为 `true` 时与当前取值相同则清除），`editor` 为编辑器库的实例。待办列表的取值为 `check`，不区分是否完成。使用 `toolbar` 插槽时不渲染 `extend`。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="editor-demo">
		<Editor v-model="value" class="editor-demo__input">
			<template #toolbar="{ formats, format }">
				<div class="editor-demo__toolbar">
					<Button size="small" :type="formats.bold ? 'primary' : 'default'" @click="format('bold', true, true)">加粗</Button>
					<Button size="small" :type="formats.italic ? 'primary' : 'default'" @click="format('italic', true, true)">斜体</Button>
					<Button size="small" :type="formats.header === 2 ? 'primary' : 'default'" @click="format('header', 2, true)">标题</Button>
				</div>
			</template>
		</Editor>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Editor } from '@deot/vc';

const value = ref('<p>选中文字后点击上方按钮。</p>');
</script>

<style scoped>
.editor-demo__input {
	width: 100%;
	height: 200px;
}

.editor-demo__toolbar {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	padding: 8px;
}
</style>
```
:::

### 提及

`mentionOptions` 开启提及：输入前缀（默认 `@`）后按前缀之后的文字联想，选中后在原处插入一个**原子的提及节点**和一个空格。提及节点整体选中、整体删除，保存选中项的 `value`（如成员 id），显示 `前缀 + label`；撤销、重做照常。

- 找词规则与 [Mention](../mention/README.md#基础用法) 相同（只看光标所在段落、光标之前的文字）；嵌入的节点（图片、提及）按一个非空白字符计，紧跟在它后面的前缀不触发。
- 键盘：↑ ↓ 移动、Enter 选中（不换行）、Esc 关闭；弹层跟随光标，编辑区滚动时重新定位。
- 输出的 HTML 为 `<span class="vc-editor-mention" data-value="…" data-prefix="@">@文字</span>`；回填、粘贴同样的 HTML 时还原为提及节点。EditorView 按同样的样式显示。配置了全局 `sanitize` 时，需要保留这个 class 与 `data-value`、`data-prefix`（DOMPurify 默认保留）。
- `Editor.getMentions(html)` 按出现顺序取出 `[{ value, prefix, label }]`，如提交时得到要通知的成员。
- `mentionOptions` 的字段同 Mention 的同名属性：`data`、`prefix`、`loadData(keyword, instance, { prefix })`、`virtualized`、`renderOption`、`renderLabel`、`renderOptionGroup`、`placement`、`portal`、`portalClass`。传入固定的对象（不要在模板里每次渲染新建），列表才不会随父组件重渲染而重新过滤。
- 选中后触发 `mention-select`，参数为 `{ value, item, prefix, editor }`。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="editor-demo">
		<Editor
			v-model="value"
			:mention-options="mentionOptions"
			class="editor-demo__input"
			@mention-select="handleSelect"
		/>
		<p class="editor-demo__result">mention-select：{{ selected || '-' }}</p>
		<p class="editor-demo__result">Editor.getMentions：{{ mentions }}</p>
	</div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Editor } from '@deot/vc';

const USERS = Array.from({ length: 30 }, (_, index) => ({ value: `u${index + 1}`, label: `成员${index + 1}` }));
const TOPICS = [{ value: 't1', label: '话题一' }, { value: 't2', label: '话题二' }];

const value = ref('<p>已有的提及会还原：<span class="vc-editor-mention" data-value="u2" data-prefix="@">@成员2</span> 你好</p>');
const selected = ref('');
const mentions = computed(() => JSON.stringify(Editor.getMentions(value.value)));

// 按前缀返回不同的数据；Promise 解析为数组时直接作为结果
const mentionOptions = {
	prefix: ['@', '#'],
	virtualized: true,
	loadData: (keyword, instance, { prefix }) => Promise.resolve(
		(prefix === '#' ? TOPICS : USERS).filter(item => item.label.includes(keyword))
	)
};

const handleSelect = ({ value: id, prefix, item }) => {
	selected.value = `${prefix}${item.label}（${id}）`;
};
</script>

<style scoped>
.editor-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.editor-demo__input {
	width: 100%;
	height: 240px;
}

.editor-demo__result {
	margin: 0;
	word-break: break-all;
}
</style>
```
:::

### 接入其它编辑器

`provider` 是一个函数：拿到容器、初始内容与配置，加载编辑器库并创建实例，返回操作句柄（见 [Provider 协议](#provider-协议)）。组件只通过句柄操作编辑器：工具栏、链接浮层、上传与拖入、图片预览、提及、移动端停靠、`focus` / `blur` 与 FormItem 对任何编辑器库都一样生效。不传时使用内置的 `quillProvider`。

- 句柄实现 `supports` 后，不支持的工具不显示；没有实现 `getLine` 时不开启提及。
- 编辑区容器带有 `vc-editor__content` 类，标题、列表、引用、代码等排版样式直接可用，与 EditorView 一致。
- `provider` 变化时销毁旧实例，在新的容器里重建并保留内容。传入固定的函数，不要在模板里每次渲染新建。
- **已有内容的格式由 provider 负责转换。** 各编辑器库保存格式的写法不同，如 Quill 把对齐存成类名 `ql-align-center`；新的编辑器库不认识的格式会在编辑后丢失，更换前应先用已有内容验证。
- 需要全局替换时设置 `VcInstance.options.Editor.provider`。

下面以 TipTap 为例：从 CDN 加载，不进依赖；只接入了部分格式，工具栏随之减少。覆盖字体、颜色、提及、音视频等的完整写法见示例 `editor/examples/provider-tiptap.vue`。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="editor-demo">
		<div class="editor-demo__row">
			<Button @click="isTiptap = !isTiptap">切换为 {{ isTiptap ? 'Quill' : 'TipTap' }}</Button>
			<Button @click="handleAddFile">插入附件</Button>
		</div>
		<Editor
			ref="editorRef"
			v-model="value"
			:provider="isTiptap ? tiptapProvider : quillProvider"
			:enhancer="handleEnhancer"
			class="editor-demo__input"
			@ready="handleReady"
		/>
		<p class="editor-demo__result">{{ status }}</p>
		<EditorView :value="value" />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Editor, EditorView, quillProvider } from '@deot/vc';

let loader;
const load = () => {
	loader ||= Promise.all(
		['core', 'starter-kit', 'extension-image'].map(name => import(/* @vite-ignore */ `https://esm.sh/@tiptap/${name}@3.35.3`))
	).then(modules => Object.assign({}, ...modules));
	return loader;
};

// 工具 → 命令：取值为 false 时清除
const createMark = name => (chain, v) => (v ? chain.setMark(name) : chain.unsetMark(name));
const COMMANDS = {
	bold: createMark('bold'),
	italic: createMark('italic'),
	underline: createMark('underline'),
	strike: createMark('strike'),
	link: (chain, v) => (v ? chain.setLink({ href: v }) : chain.unsetLink()),
	header: (chain, v) => (v ? chain.setHeading({ level: Number(v) }) : chain.setParagraph()),
	blockquote: (chain, v) => (v ? chain.setBlockquote() : chain.unsetBlockquote()),
	list: (chain, v) => {
		if (!v) return chain.liftListItem('listItem');
		return v === 'ordered' ? chain.toggleOrderedList() : chain.toggleBulletList();
	}
};
const toRange = (from, to) => ({ from, to, collapsed: from === to });
const toContent = ({ type, value: v, label }) => {
	if (type === 'image') return { type, attrs: { src: v } };
	return type === 'link' ? { type: 'text', text: label, marks: [{ type, attrs: { href: v } }] } : { type: 'text', text: v };
};

const tiptapProvider = async ({ el, value: content, disabled }) => {
	const tiptap = await load();
	const editor = new tiptap.Editor({
		element: el,
		content,
		editable: !disabled,
		extensions: [
			tiptap.StarterKit.configure({ link: { openOnClick: false, autolink: false } }),
			tiptap.Image.configure({ inline: true, allowBase64: true })
		]
	});
	const { view } = editor;
	const getRange = () => toRange(editor.state.selection.from, editor.state.selection.to);
	const moveToEnd = () => editor.commands.setTextSelection(editor.state.doc.content.size);
	moveToEnd();

	return {
		instance: editor,
		dependencies: { tiptap },
		getValue: () => (editor.isEmpty ? '' : editor.getHTML()),
		setValue: (html) => {
			editor.commands.setContent(html);
			view.hasFocus() || moveToEnd();
		},
		setDisabled: v => editor.setEditable(!v, false),
		focus: (range) => {
			// commands.focus() 在下一帧才聚焦，组件随后就要读取选区
			view.focus();
			range && editor.commands.setTextSelection(range.to);
		},
		getSelection: () => (view.hasFocus() ? getRange() : null),
		getBounds: ({ from, to }) => tiptap.posToDOMRect(view, from, to),
		getFormats: () => {
			const formats = {
				link: editor.getAttributes('link').href,
				header: editor.getAttributes('heading').level,
				list: (editor.isActive('orderedList') && 'ordered') || (editor.isActive('bulletList') && 'bullet')
			};
			['bold', 'italic', 'underline', 'strike', 'blockquote'].forEach(name => (formats[name] = editor.isActive(name)));
			return formats;
		},
		format: (name, v, range) => {
			const current = getRange();
			const chain = editor.chain();
			range && chain.setTextSelection(range);
			COMMANDS[name](chain, v);
			range && chain.setTextSelection(current);
			chain.run();
		},
		clearFormat: () => editor.chain().unsetAllMarks().clearNodes().run(),
		getLink: ({ from, to }) => {
			const link = tiptap.getMarkRange(editor.state.doc.resolve(from), editor.schema.marks.link);
			if (!link || to > link.to) return null;
			const { href } = editor.state.doc.nodeAt(link.from).marks.find(mark => mark.type.name === 'link').attrs;
			return { href, range: toRange(link.from, link.to) };
		},
		supports: (name, v) => {
			if (name === 'list') return v !== 'check';
			return !!COMMANDS[name] || name === 'upload/image';
		},
		insert: (node, range = getRange()) => {
			editor.commands.insertContentAt({ from: range.from, to: range.to }, toContent(node));
		},
		undo: () => editor.commands.undo(),
		redo: () => editor.commands.redo(),
		on: (event, handler) => {
			const name = event === 'change' ? 'update' : 'selectionUpdate';
			editor.on(name, handler);
			return () => editor.off(name, handler);
		},
		destroy: () => editor.destroy()
	};
};

const image = 'data:image/svg+xml,' + encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80"><rect width="160" height="80" fill="#47cb89"/></svg>'
);
const editorRef = ref();
const isTiptap = ref(true);
const value = ref('<h2>标题</h2><p>选中文字后使用工具栏，或按 Ctrl / Cmd + K 添加<a href="https://example.com">链接</a>。</p>');
const status = ref('正在加载编辑器');

const handleReady = ({ dependencies }) => {
	status.value = `当前编辑器：${Object.keys(dependencies).join('、')}`;
};

const handleEnhancer = async ({ type }) => {
	if (type !== 'image') return false;
	editorRef.value.add([{ value: image, target: { name: '示例.png' } }]);
	return true;
};

const handleAddFile = () => {
	editorRef.value.add([{ value: 'https://example.com/manual.pdf', target: { name: 'manual.pdf' } }]);
};
</script>

<style scoped>
.editor-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.editor-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.editor-demo__input {
	width: 100%;
	height: 260px;
}

.editor-demo__result {
	margin: 0;
}
</style>
```
:::

## 移动端

`MEditor`、`MEditorView` 与桌面端结构相同，属性、事件、插槽一致；根节点另有标记类 `vcm-editor` / `vcm-editor-view`，尺寸随 `--vc-rem` 缩放（750 稿）。

- 正文字号 32（375 宽下 16px，iOS 聚焦时不放大页面）。
- 工具栏单行横向滚动：按钮 72 见方、图标 40，工具栏高 88；分组之间为竖线。
- 选择项（标题、字体、字号、对齐、行高、字间距）用动作面板，当前值高亮；文字颜色、背景色用底部弹出层的色块网格（色块 64）。
- 链接、视频、公式的输入用底部弹出层；光标停在链接里时仍以浮层显示预览。
- `toolbarPlacement` 默认 `keyboard`：聚焦时工具栏固定在虚拟键盘上方，按 `visualViewport` 计算位置，原位置保留占位；光标被工具栏挡住时滚动页面。失焦或禁用时回到编辑区顶部。
- 停靠时工具栏移到弹层挂载点 `VcInstance.options.Portal.element` 下（未设置时为 `body`；脱离编辑器的层叠上下文，不会被页面上后面的内容盖住）；移动端工具栏的尺寸变量写在工具栏的标记类 `vcm-editor-toolbar` 上，覆盖时设置在它上面。
- 提及（`mentionOptions`）同样是跟随光标的下拉，750 稿尺寸，按可视区翻转、限高；点按选中，不默认高亮。
- 点击图片用移动端查看器预览；`enhancer` 收到的 `mobile` 为 `true`。

下例第一个编辑器使用默认的 `toolbarPlacement="keyboard"`，第二个固定在顶部并精简工具，第三个开启提及；最后用 `MEditorView` 展示内容。工具栏停靠、动作面板与弹出层都挂到弹层挂载点，在文档的移动端预览中收在预览列内。

:::playground
<!--
<config lang="json5">
{
	mobile: true
}
</config>
-->
```vue
<template>
	<div class="m-editor-demo">
		<MEditor v-model="value" :disabled="isDisabled" class="m-editor-demo__input" />
		<div class="m-editor-demo__row">
			<MButton size="small" @click="handleToggle">{{ isDisabled ? '启用' : '禁用' }}</MButton>
			<MButton size="small" @click="handleClear">清空</MButton>
		</div>
		<MEditor
			v-model="value"
			toolbar-placement="top"
			:options="options"
			class="m-editor-demo__input"
		/>
		<MEditor v-model="mentionValue" :mention-options="mentionOptions" class="m-editor-demo__input" />
		<MEditorView :value="value" class="m-editor-demo__view" />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MButton, MEditor, MEditorView } from '@deot/vc';

const image = 'data:image/svg+xml,' + encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#5b8ff9"/></svg>'
);

const value = ref([
	'<h2>标题</h2>',
	'<p>选中文字后点击工具栏的<strong>加粗</strong>、颜色或链接。</p>',
	'<ol><li>第一项</li><li>第二项</li></ol>',
	`<p><img src="${image}"></p>`
].join(''));
const isDisabled = ref(false);
const options = {
	toolbar: [['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['color', 'link', 'upload/image']]
};
const mentionValue = ref('');
const mentionOptions = {
	data: Array.from({ length: 20 }, (_, index) => ({ value: `u${index + 1}`, label: `成员${index + 1}` }))
};

const handleToggle = () => {
	isDisabled.value = !isDisabled.value;
};

const handleClear = () => {
	value.value = '';
};
</script>

<style scoped>
.m-editor-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 32);
	padding-inline: calc(var(--vc-rem) * 32);
}

.m-editor-demo__input {
	width: 100%;
	height: calc(var(--vc-rem) * 560);
}

.m-editor-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: calc(var(--vc-rem) * 16);
}

.m-editor-demo__view {
	padding: calc(var(--vc-rem) * 24);
	border-radius: calc(var(--vc-rem) * 8);
}
</style>
```
:::

移动端覆盖的局部变量（`.vcm-editor` 上；弹出层在 `body` 下，各自设置）：

| 参数 | 值（750 稿） |
| --- | --- |
| font-size | 32（MEditorView 同） |
| toolbar-padding / toolbar-font-size | `8 16` / 28 |
| group-gap / divider-height / tool-gap | 24 / 32 / 4 |
| tool-size / tool-padding / tool-radius | 72 / `0 16` / 8 |
| icon-size / color-bar-height | 44 / 4 |
| color-size / color-gap（颜色弹出层） | 64 / 24 |

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，组件级覆盖使用 `--vc-editor-<参数>`。局部参数仅提供组件级入口；可在组件根节点或其祖先上设置。

工具栏文案跟随 locale。下拉、颜色和链接浮层复用 Popover / Dropdown 的主题入口，文件预览和加载图标分别复用 FilePreview、Spin 的主题入口。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-dark-extralight | 占位文字、待办列表标记及默认色块的斜线 | 亮色：`#909399`；暗色：`#B9B9B9` |
| color-neutral-light | 工具栏下边线、内容表格、引用块及链接预览的分隔线 | 亮色：`#EDEFF1`；暗色：`#3B4354` |
| color-primary | 链接、激活的工具 | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| background-color | 代码及代码块背景 | 亮色：`#F5F6FA`；暗色：`#252B3A` |
| background-color-primary-light | 激活工具的底色 | 亮色：`#E6F7FF`；暗色：`#273E5E` |
| color-neutral-deep | 悬停工具的底色（10%） | `#86909C` |
| background-color-lightest | 编辑区背景及上传时的遮罩 | 亮色：`#FFFFFF`；暗色：`#252B3A` |
| border-color | 编辑区外框及默认色块边框 | 亮色：`#D5D9E1`；暗色：`#4C566B` |
| foreground-color | 正文、代码、工具栏图标与文字、选中色块的边框 | 亮色：`#080F20`；暗色：`#F8F8F8` |

### 局部

尺寸为局部变量 `--vc-editor-<参数>`，默认值为下表。

| 参数 | 使用位置 | 默认值 |
| --- | --- | --- |
| font-size | 正文字号（Editor 与 EditorView） | `13px` |
| toolbar-padding | 工具栏内边距 | `6px 8px` |
| toolbar-font-size | 工具栏文字字号 | `14px` |
| group-gap | 工具分组的间距，分割线位于正中；折行后行首不显示分割线 | `13px` |
| divider-height | 分组分割线的高度 | `16px` |
| tool-gap | 组内工具的间距，也是折行后的行距 | `2px` |
| tool-size | 工具按钮的边长（方形），也是选择项的高度 | `28px` |
| tool-padding | 选择项的左右内边距 | `0 6px` |
| tool-radius | 按钮与选择项悬停、激活底色的圆角 | `4px` |
| icon-size | 工具图标大小，也是颜色条的宽度 | `18px` |
| color-bar-height | 颜色按钮下方色条的高度 | `2px` |
| color-size / color-gap | 色块大小与间距 | `16px` / `4px` |
| prompt-padding / prompt-gap | 链接浮层的内边距与间距 | `8px 12px` / `8px` |
| prompt-input-width | 链接浮层输入框宽度，也是预览中链接的最大宽度 | `200px` |

## API

### Editor 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue | HTML 内容，支持 `v-model` | `string` | - | `''` |
| provider | 编辑器库接入；不传时为 `VcInstance.options.Editor.provider`，再缺省为内置的 `quillProvider` | `EditorProvider` | - | - |
| options | `toolbar`、`placeholder` 由组件使用，其余交给 Provider（默认作为 Quill 的初始化配置），见下文 | `object` | - | `undefined` |
| disabled | 是否禁用编辑；禁用时工具栏上传、撤销、重做以及粘贴、拖入文件都不响应。Quill 下优先于 `options.readOnly` | `boolean` | - | `false` |
| register | 注册扩展，由 Provider 解释；内置 Provider 在创建编辑器前以 Quill 构造器调用 | `Function` | - | `undefined` |
| poster | 插入视频时的封面地址；未提供或返回空值时不设置封面 | `({ value, type }) => string \| undefined` | - | `undefined` |
| enhancer | 工具栏上传增强函数；`true` 使用全局配置，`false` 跳过增强 | `boolean \| Function` | - | `true` |
| previewable | 点击编辑区域内图片时是否打开预览 | `boolean` | - | `true` |
| toolbarPlacement | 工具栏位置：`keyboard` 聚焦时停在虚拟键盘上方，仅 MEditor 生效，桌面端同 `top` | `string` | `top` / `keyboard` | Editor：`'top'`；MEditor：`'keyboard'` |
| mentionOptions | 提及，见[提及](#提及)；不传时不开启 | `EditorMentionOptions` | - | `undefined` |

`options` 按 `Editor.defaults` → `VcInstance.options.Editor.options` → 组件 `options` 的顺序合并；`modules` 单独浅合并。占位文案跟随 locale，可通过 `options.placeholder` 覆盖（包括空字符串）。除占位文案外，应通过重新挂载应用新的初始化配置。

工具栏从 `options.toolbar` 读取数组或 `{ container: [...] }`：顶层的数组为一组，相邻的散项合成一组。每项可以是：

- 格式名，如 `'bold'`、`'blockquote'`、`'code-block'`、`'clean'`；`'color'`、`'header'`、`'font-size'` 等有默认取值的格式显示为选择项。
- `{ 格式: 取值 }`，按钮点击在设置与清除之间切换，如 `{ header: 1 }`、`{ list: 'check' }`、`{ indent: '+1' }`。
- `{ 格式: [取值…] }`，显示为下拉选择；空数组使用默认取值，`'selected'` 或空值表示默认（清除该格式）。`color`、`background` 显示为色块。
- `'link'`、`'video'`、`'formula'` 弹出输入框；`'image'` 与 `'upload/image'` 相同，走上传。
- `'upload/<类型>'`、`'undo'`、`'redo'`。

默认工具包括常用格式、标题、列表、字体、颜色、对齐、字号、行高、字间距、链接、图片/视频上传及撤销/重做。

选中文字后按 `Ctrl / Cmd + K` 或点击链接工具可添加链接；未选中文字时插入地址本身作为链接。光标停在链接里时显示链接预览，可打开、编辑或删除。

字号、字间距作用于选中文字，行高作用于整段（写在段落上，可以调小）。旧内容里写在行内元素上的行高，在重新载入编辑器时会提升为所在段落的行高。`{ 'font-size': [...] }` 等自定义取值会并入格式白名单，不在白名单内的值会被忽略。列表项上的对齐、行高等段落格式会保留在输出的 HTML 中。

全局 enhancer 优先使用 `VcInstance.options.Editor.enhancer`，其次使用 `VcInstance.options.UploadPicker.enhancer`。函数收到 `{ instance, type, types, mobile }`，分别是 Vue 组件内部实例、上传类型（如 `image`、`video`）、`[type]`，以及是否为 MEditor。

### Editor 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | HTML 内容更新 | `(value)` | `value: string` |
| input | 内容变化 | `({ value, editor })` | `value: string`；`editor`：编辑器库的实例，默认为 Quill 实例 |
| change | 内容变化，同时通知 FormItem | `({ value, editor })` | 同上 |
| focus | 编辑区获得焦点；光标在编辑区内移动不会重复触发。挂载和外部更新 `modelValue` 不会使编辑器获得焦点 | `({ value, editor })` | 同上 |
| blur | 编辑区失去焦点，同时通知 FormItem；切换到其它窗口不算 | `({ value, editor })` | 同上 |
| ready | 每次创建编辑器完成（含切换 `provider`） | `({ instance, dependencies })` | `instance` 为编辑器库的实例；`dependencies` 为 Provider 用到的编辑器库，默认为 `{ quill }`（Quill 构造器） |
| mention-select | 插入提及 | `({ value, item, prefix, editor })` | `value: string`：选中项的 value；`item`：选中项；`prefix`：前缀；`editor` 同上 |

程序修改内容（包括外部更新 `modelValue`）也可能触发内容事件。

### Editor 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| toolbar | 替换默认工具栏 | `{ formats, format, editor }`：`formats` 为当前选区的格式；`format(name, value?, toggle?)` 应用格式，`toggle` 为 `true` 时与当前取值相同则清除；`editor` 为编辑器库的实例 |
| extend | 默认工具栏末尾的扩展内容；使用 toolbar 插槽时不渲染 | - |

### Editor 方法与实例成员

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| add | 插入已上传资源 | `Array<{ value: string; target?: { name: string } }>`，默认为 `[]` | `void` |
| editor | 组件 ref 暴露的编辑器库实例，默认为 Quill 实例；`ready` 前、切换 `provider` 期间为空 | - | `any` |
| Editor.getMentions | 静态方法：HTML 中的提及，按出现顺序（MEditor.getMentions 相同） | `html: string` | `Array<{ value: string; prefix: string; label: string }>` |

### EditorView 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| value | 直接渲染的 HTML 内容 | `string` | - | `undefined` |
| previewable | 点击内容中的图片时是否打开预览 | `boolean` | - | `true` |

EditorView 没有公开事件、插槽或方法。`previewable` 开启时，点击内容中的图片会打开预览，预览列表为内容内的全部图片。

### Provider 协议

```ts
type EditorProvider = (context: EditorProviderContext) => EditorHandle | Promise<EditorHandle>;
```

`EditorProviderContext`：

| 属性 | 说明 | 类型 |
| --- | --- | --- |
| el | 编辑区容器，空节点，由组件创建并负责滚动 | `HTMLElement` |
| value | 初始 HTML，空内容为 `''` | `string` |
| options | 合并后的 `options`，含 `toolbar`、`placeholder` | `object` |
| disabled | 是否禁用 | `boolean` |
| register | 组件的 `register` 属性，由 Provider 解释 | `Function` |

`EditorHandle`：

| 成员 | 说明 | 类型 |
| --- | --- | --- |
| instance | 编辑器库的实例，作为组件 ref、事件与 `toolbar` 插槽的 `editor`，以及 `ready` 的 `instance` | `any` |
| dependencies | 用到的编辑器库，按名称索引，原样作为 `ready` 的 `dependencies` | `Record<string, any>` |
| getValue | 当前内容，空文档返回 `''` | `() => string` |
| setValue | 替换全部内容；不抢占焦点，未聚焦时光标位置移到文末 | `(value: string) => void` |
| setDisabled | 切换禁用；不触发 `change` | `(disabled: boolean) => void` |
| setPlaceholder | 可选，更新占位文案；占位由 Provider 显示，不实现时切换语言后不更新 | `(value: string) => void` |
| focus | 聚焦，须同步生效；传入 `range` 时光标放到它的末尾，否则恢复最后一次的选区，从未聚焦过时为文末 | `(range?: EditorRange) => void` |
| getSelection | 当前选区，未聚焦时返回 `null` | `() => EditorRange \| null` |
| getBounds | 选区在视口中的位置（同 `getBoundingClientRect()`），用于定位链接浮层与提及 | `(range: EditorRange) => { top, left, width, height } \| null` |
| getFormats | 当前选区的格式，名称与取值同 `options.toolbar`，如 `{ bold: true, header: 1, list: 'check' }` | `() => Record<string, any>` |
| format | 应用格式，`value` 为 `false` 时清除；不传 `range` 时作用于当前选区 | `(name: string, value: any, range?: EditorRange) => void` |
| clearFormat | 清除选中内容的格式；没有选中内容时只清除光标处的行内格式 | `() => void` |
| getLink | 选区所在的链接与它的完整范围；不在链接里，或选中的内容超出链接时返回 `null` | `(range: EditorRange) => { href: string; range: EditorRange } \| null` |
| supports | 可选，是否支持某个工具，不支持的不显示；询问整个工具时不传 `value`；撤销、重做必须实现，不会询问。不实现时全部显示 | `(name: string, value?: any) => boolean` |
| insert | 插入内容并把光标移到其后；`range` 为被替换的范围，不传时为当前选区，未聚焦时为最后一次的选区，从未聚焦过时为文末 | `(node: EditorNode, range?: EditorRange) => void` |
| undo / redo | 撤销 / 重做 | `() => void` |
| getLine | 可选，光标所在段落的文字，用于提及；没有光标或有选中内容时返回 `null`。不实现则不支持提及 | `() => EditorLine \| null` |
| on | 监听 `change`（内容变化）或 `selection`（选区变化），返回取消函数 | `(event: 'change' \| 'selection', handler: () => void) => () => void` |
| destroy | 销毁实例 | `() => void` |

- `EditorRange`：选区，内容由 Provider 决定（下标、节点均可）；组件只读取其中的 `collapsed`（没有选中内容），其余原样交回，不做位置运算。
- `EditorNode`：插入的内容，`{ type, value }`。`type` 为 `text`、`link`（另有 `label`，附件也是这种）、`image`、`audio`、`video`（另有 `poster`）、`iframe`（工具栏「视频」输入的嵌入地址）、`formula`、`mention`（另有 `label`、`prefix`）。
- `EditorLine`：`{ text, offset, toRange(start, end) }`，分别是段落文字（图片等嵌入节点各按一个非空白字符计）、光标在其中的位置、把文字下标换成选区的函数；`toRange` 的结果须是可比较的数据，用来判断光标是否换了段落。

提及节点应输出 `<span class="vc-editor-mention" data-value="…" data-prefix="@">@文字</span>`，`Editor.getMentions` 与 EditorView 才能识别。

创建是异步的，期间组件卸载或切换 `provider` 时，返回的句柄会立即 `destroy`；期间发生的内容、禁用与占位文案变化，在创建完成后补一次。协议类型 `EditorProvider`、`EditorProviderContext`、`EditorHandle`、`EditorRange`、`EditorNode`、`EditorLine`、`EditorBounds` 从 `@deot/vc` 导出。

### 内置 Quill Provider

`quillProvider` 从 `@deot/vc` 导出，是 `provider` 的缺省值。优先使用 `window.quill`，否则动态导入 `quill`；使用其它 Provider 时不会加载。

- `options` 作为 `new Quill()` 的配置；工具栏由组件渲染，`options.theme` 与 `options.modules.toolbar` 不生效。旧的内置模块 `modules.EventExtend` 已移除，传入时忽略。
- `register` 在创建编辑器前以 Quill 构造器调用。
- `ready` 的 `dependencies` 为 `{ quill }`，值为 Quill 构造器。
- 初始内容不进入撤销记录。

内容由 `getSemanticHTML()` 生成，空段落 `<p><br></p>` 转换为 `''`。`getSemanticHTML()` 会把所有空格转为 `&nbsp;`，组件会将其还原为普通空格，保证英文可以换行：连续空格交替保留 `&nbsp;`，段首段尾的空格保留 `&nbsp;`，`pre`、`code` 内的内容保持原样。

## 注意事项

- EditorView 的内容按 HTML 渲染，组件本身不清洗；展示外部内容前应由业务侧完成可信校验，或配置全局的 `sanitize` 统一清洗（钩子里可用 `instance.parent` 识别 EditorView，为富文本放行更多标签），见 [Customer](../customer/README.md)。
- 旧的 `imageUploadOptions`、`videoUploadOptions`、`uploadOptions` 不属于当前公开属性。
