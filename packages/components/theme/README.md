## 主题映射（Theme）

将变量名映射为元素的文字色、背景、边框、图片及伪类样式，支持 CSS 自定义属性和 JavaScript 变量表。

移动端入口导出的 `Theme`、`ThemeView`、`ThemeText`、`ThemeImage` 与桌面端是同一实现，没有单独的 `MTheme` 别名。

### 何时使用

需要让业务内容随自定义变量切换外观，或通过变量表切换图片资源时使用。组件不提供默认主题色，变量和切换状态由调用方维护。

### 基础用法

颜色属性传入不带 `--` 的变量名。没有 JavaScript 映射时，`color="demo-text"` 生成 `color: var(--demo-text)`；`borderColor` 只设置边框颜色，宽度和线型需自行设置。`pseudo` 为当前实例追加伪类样式，示例变量只作用于局部容器。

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
	<div class="theme-demo" :class="{ 'is-dark': isDark }">
		<div class="theme-demo__toolbar">
			<ThemeText color="demo-text">当前预览：{{ isDark ? '暗色' : '亮色' }}</ThemeText>
			<Button size="small" type="primary" @click="handleToggle">切换主题</Button>
		</div>
		<ThemeView
			class="theme-demo__card"
			background-color="demo-surface"
			border-color="demo-border"
			:pseudo="{ ':hover > span': { color: 'demo-accent' } }"
		>
			<ThemeText color="demo-text">将鼠标移到卡片上，文字变为强调色。</ThemeText>
		</ThemeView>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, ThemeView, ThemeText } from '@deot/vc';

const isDark = ref(false);

const handleToggle = () => {
	isDark.value = !isDark.value;
};
</script>

<style scoped>
.theme-demo {
	--demo-text: #243247;
	--demo-surface: #f5f7fa;
	--demo-border: #b6c2d1;
	--demo-accent: #245ac2;
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.theme-demo.is-dark {
	--demo-text: #e5eaf2;
	--demo-surface: #202938;
	--demo-border: #64748b;
	--demo-accent: #93c5fd;
}

.theme-demo__toolbar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}

.theme-demo__card {
	padding: 16px;
	border: 1px solid;
}
</style>
```
:::

### JavaScript 变量与图片

`variables` 为当前实例提供具体 CSS 值或图片地址。`Theme` 的 `tag` 设置渲染的标签；`ThemeImage` 的 `src` 与 `ThemeView` 的 `backgroundImage`、`backgroundSize` 都可以传图片变量名。此示例切换文字、背景与内嵌 SVG 图片；变量表不向子组件注入，每个组件需要分别传入。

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
	<div class="theme-demo">
		<div class="theme-demo__toolbar">
			<ThemeText :variables="variables" color="text">当前变量表：{{ isDark ? '暗色' : '亮色' }}</ThemeText>
			<Button size="small" type="primary" @click="handleToggle">切换变量表</Button>
		</div>
		<Theme
			tag="section"
			:variables="variables"
			color="text"
			background-color="surface"
			class="theme-demo__card"
		>
			<p class="theme-demo__description">当前文字和背景来自局部变量表。</p>
			<div class="theme-demo__images">
				<ThemeImage :variables="variables" src="image" alt="主题色块" width="64" height="64" />
				<ThemeView
					:variables="variables"
					background-image="image"
					background-size="cover"
					aria-label="背景主题色块"
				/>
			</div>
		</Theme>
	</div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Button, Theme, ThemeView, ThemeImage, ThemeText } from '@deot/vc';

const isDark = ref(false);
const variables = computed(() => {
	const fill = isDark.value ? '#93c5fd' : '#245ac2';
	const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">'
		+ '<rect width="64" height="64" fill="' + fill + '"/></svg>';
	return {
		text: isDark.value ? '#e5eaf2' : '#243247',
		surface: isDark.value ? '#202938' : '#f5f7fa',
		image: 'data:image/svg+xml,' + encodeURIComponent(svg)
	};
});

const handleToggle = () => {
	isDark.value = !isDark.value;
};
</script>

<style scoped>
.theme-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.theme-demo__toolbar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}

.theme-demo__card {
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 16px;
}

.theme-demo__description {
	margin: 0;
}

.theme-demo__images {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.theme-demo__images > * {
	width: 64px;
	height: 64px;
	border-radius: 8px;
}
</style>
```
:::

## API

### 属性

四个组件共享下列属性。`Theme` 的 `tag` 默认是 `span`；`ThemeView`、`ThemeText`、`ThemeImage` 分别固定渲染 `div`、`span`、`img`，传入 `tag` 不会改变快捷组件的标签。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| tag | `Theme` 渲染的 HTML 标签 | `string` | - | `'span'` |
| color | 文字颜色的变量名 | `string` | - | - |
| borderColor | 边框颜色的变量名；宽度和线型需自行设置 | `string` | - | - |
| backgroundColor | 背景颜色的变量名 | `string` | - | - |
| backgroundImage | 图片地址或图片变量名，解析后包装为 `url(...)` | `string` | - | - |
| backgroundSize | 背景尺寸，仅设置 `backgroundImage` 时生效 | `string` | CSS `background-size` 值 | `'cover'` |
| src | 图片地址或图片变量名，仅渲染 `img` 时生效 | `string` | - | - |
| variables | 当前实例的变量映射表 | `object` | - | `{}` |
| pseudo | 完整 CSS 字符串，或选择器到声明的映射 | `string \| object` | - | - |

### 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 元素内容；`ThemeImage` 渲染 `img`，不应提供子内容 | - |

没有自定义事件或公开实例方法。`class`、`style`、`alt`、原生事件监听器等 attributes 透传到根元素。

### 变量解析与全局配置

颜色及对象形式的伪类声明按以下优先级取第一个真值：当前实例 `variables[name]` → `VcInstance.options.Theme.variables[name]` → `var(--name)`。空字符串继续回退，映射值不会递归解析。局部变量表不向子组件注入。

使用公开配置入口设置全局变量：

```ts
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Theme: {
		variables: {
			'brand-text': '#245ac2',
			'brand-image': '/assets/brand.svg'
		}
	}
});
```

`src` 和 `backgroundImage` 当前以字符串是否包含 `:` 判断直接地址（例如 `https:`、`data:`）；不含 `:` 的值按变量名查找，相对路径应放入变量表。`src` 不回退到 CSS 变量，未找到映射时不生成 `src`。背景图片应使用直接地址或 JavaScript 映射，未映射时生成的 `url(var(--name))` 不能作为可靠的 CSS 图片变量用法。

### 伪类和伪元素

对象形式示例：`{ before: { backgroundColor: 'accent' }, ':hover > span': { color: 'text' } }`。选择器拼接到当前实例生成的 class 后，不以 `:` 开头时自动补一个 `:`。声明属性转换为 kebab-case，值按变量名解析，并附加 `!important`。伪元素的 `content`、尺寸等可在调用方样式中声明；声明也可使用原始 CSS 字符串，例如 `{ before: 'content: ""; display: block;' }`。

顶层字符串作为完整 CSS 原样插入，不自动限定实例范围。当前伪类样式在 `pseudo` 或全局变量表引用变化时重建；仅修改局部 `variables` 不会触发重建。需要动态映射时可同步替换 `pseudo` 对象，或使用基础示例中的 CSS 变量。

### 与组件库主题的关系

本组件不自动切换组件库的 SCSS 主题，也不自动添加 `vc-` 前缀。引用已有的 `--vc-color-primary` 时传入 `color="vc-color-primary"`。`VcInstance.options.Theme.variables` 是此组件的 JavaScript 映射配置，与共享 SCSS token 系统独立。

## 组件库的主题

组件库的颜色都是 `--vc-*` 变量，亮暗各一套：默认跟随系统，在 `html` 或 `body` 上设置 `data-vc-theme="light"` / `"dark"` 可以固定，写在局部容器上则只作用于该容器。

### 一个值改全部色系

设置下面的输入变量，整组颜色随之派生，亮暗两套同时生效。不设置时使用默认配色。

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
	<div class="theme-inputs">
		<div class="theme-inputs__toolbar">
			<Button v-for="item in presets" :key="item.label" size="small" @click="values = { ...item.values }">
				{{ item.label }}
			</Button>
		</div>
		<div class="theme-inputs__toolbar">
			<label v-for="item in inputs" :key="item.name" class="theme-inputs__field">
				{{ item.label }}
				<ColorPicker v-model="values[item.name]" clearable />
			</label>
		</div>
		<div class="theme-inputs__areas">
			<section
				v-for="mode in ['light', 'dark']" :key="mode"
				class="theme-inputs__area" :data-vc-theme="mode" :style="variables"
			>
				<div class="theme-inputs__swatches">
					<span v-for="name in names" :key="name" :title="name" :style="{ background: `var(--vc-${name})` }" />
				</div>
				<div class="theme-inputs__content">
					<Button type="primary">主要</Button>
					<Button type="success">成功</Button>
					<Button type="warning">警告</Button>
					<Button type="error">错误</Button>
					<Button>默认</Button>
				</div>
				<div class="theme-inputs__content">
					<Input v-model="text" style="width: 120px;" />
					<Input model-value="禁用" disabled style="width: 120px;" />
					<Checkbox v-model="checked">选中</Checkbox>
					<Switch v-model="checked" />
				</div>
				<Alert type="error" title="错误提示" />
				<Tabs v-model="tab" type="card">
					<TabsPane label="标签一" value="1">内容一</TabsPane>
					<TabsPane label="标签二" value="2">内容二</TabsPane>
				</Tabs>
				<Pagination :count="30" :show-sizer="false" />
			</section>
		</div>
	</div>
</template>

<script setup>
import { computed, ref } from 'vue';
import {
	Alert, Button, Checkbox, ColorPicker, Input, Pagination, Switch, Tabs, TabsPane
} from '@deot/vc';

const inputs = [
	{ name: 'primary', label: '主色' },
	{ name: 'success', label: '成功色' },
	{ name: 'warning', label: '警告色' },
	{ name: 'error', label: '错误色' },
	{ name: 'black', label: '暗色底色' }
];
const presets = [
	{ label: '默认', values: {} },
	{ label: '绿色', values: { primary: '#12A150', black: '#071410' } },
	{ label: '紫色', values: { primary: '#7A5AF8', black: '#080216' } },
	{ label: '橙色', values: { primary: '#F2711C', error: '#D92D20', black: '#17110D' } }
];
// 由输入派生的部分变量
const names = [
	'color-primary', 'color-primary-light', 'background-color-primary-light',
	'color-success', 'color-warning', 'color-error',
	'background-color', 'background-color-light', 'color-disabled', 'border-color', 'color-neutral'
];

const values = ref({ ...presets[1].values });
const text = ref('文本');
const checked = ref(true);
const tab = ref('1');

// 没有设置的不输出，使用默认配色
const variables = computed(() => Object.fromEntries(
	Object.entries(values.value).filter(([, value]) => value).map(([name, value]) => [`--vc-theme-${name}`, value])
));
</script>

<style scoped>
.theme-inputs {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.theme-inputs__toolbar,
.theme-inputs__content {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 12px;
}

.theme-inputs__field {
	display: flex;
	align-items: center;
	gap: 8px;
}

.theme-inputs__areas {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
	gap: 16px;
}

.theme-inputs__area {
	display: flex;
	flex-direction: column;
	gap: 16px;
	min-width: 0;
	padding: 16px;
	color: var(--vc-foreground-color);
	background: var(--vc-background-color-lightest);
	border: 1px solid var(--vc-border-color);
	border-radius: 8px;
}

.theme-inputs__swatches {
	display: flex;
	gap: 4px;
}

.theme-inputs__swatches > span {
	flex: 1;
	height: 24px;
	border: 1px solid var(--vc-border-color);
	border-radius: 4px;
}
</style>
```
:::

| 变量 | 说明 | 派生的变量 |
| --- | --- | --- |
| --vc-theme-primary | 主色 | `color-primary`（暗色自动提亮）、`color-primary-light`、`color-primary-lighter`、`background-color-primary-light` |
| --vc-theme-success | 成功色 | `color-success`、`color-success-light` |
| --vc-theme-warning | 警告色 | `color-warning`、`color-warning-light` |
| --vc-theme-error | 错误色 | `color-error`、`color-error-light`、`background-color-error-light` |
| --vc-theme-black | 暗色的底色，亮色不受影响 | `color-light`、`background-color` 及各自的各级、`color-disabled` 及其 `light`、`color-neutral`、`color-neutral-light`、`border-color`：按白色占比由底色推亮，表面约 6%，边框约 24% |

全站使用时写在 `html` 上：

```css
html {
	--vc-theme-primary: #12a150;
	--vc-theme-black: #080216;
}
```

- 组件库只读取、不声明这些变量，`body` 等元素上带有 `data-vc-theme` 时也不会被覆盖。
- 只在局部生效时，与 `data-vc-theme` 写在同一个元素上（如上例）。弹层挂在 `body` 下，不在该容器内，需要跟随时写在 `html` 上。
- 需要单独调整某一级时，直接覆盖对应的 `--vc-*` 变量，优先于派生的结果。此时要写在带 `data-vc-theme` 的元素上，且选择器权重更高，例如 `html body[data-vc-theme]`。
- 设置后，用 `getComputedStyle` 读取 `--vc-*` 得到的可能是 `color-mix(…)` 表达式。画布等需要具体色值时，把变量写到元素的 `color` 上再读取。
- 派生使用 `color-mix`；不支持的浏览器中，只有亮色的主色与各状态色本身跟随，其余保持默认配色。
