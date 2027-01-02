## 标签（Tag）

用于标记属性、分类、状态和展示选择结果的小标签。

移动端入口导出的 `MTag` 与 `Tag` 的属性、事件和插槽相同，尺寸按 750 稿随 `--vc-rem` 缩放，见 [移动端](#移动端)。

### 何时使用

- 展示内容的属性或分类。
- 展示状态，颜色与文案由值匹配得到。
- 提供可选择或可移除的标签。

### 基础用法

`type` 控制浅底、实心、描边或圆点样式，`color` 选择颜色。标签没有外边距，间距由外层的 `gap` 决定。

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
	<div class="tag-demo">
		<div v-for="type in types" :key="type" class="tag-demo__row">
			<Tag v-for="color in colors" :key="color" :type="type" :color="color">
				{{ color }}
			</Tag>
		</div>
	</div>
</template>

<script setup>
import { Tag } from '@deot/vc';

const types = ['default', 'fill', 'border', 'dot'];
const colors = ['default', 'primary', 'success', 'warning', 'error'];
</script>

<style scoped>
.tag-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 关闭标签

`closable` 显示关闭图标；组件只发出 `close` 事件，由调用方移除数据。使用 `value` 标识标签。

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
	<div class="tag-demo">
		<div class="tag-demo__row">
			<Tag
				v-for="(value, index) in tags"
				:key="value"
				:value="value"
				:type="types[index % types.length]"
				closable
				color="primary"
				@close="handleClose"
			>
				{{ value }}
			</Tag>
		</div>
		<div class="tag-demo__row">
			<Button size="small" @click="handleReset">重置</Button>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Tag } from '@deot/vc';

const initialTags = ['标签一', '标签二', '标签三'];
const types = ['default', 'fill', 'border', 'dot'];
const tags = ref([...initialTags]);

const handleClose = (event, value) => {
	tags.value = tags.value.filter(item => item !== value);
};

const handleReset = () => {
	tags.value = [...initialTags];
};
</script>

<style scoped>
.tag-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 选择状态

`checkable` 开启点击切换，`checked` 设置初始状态并在属性变化时同步内部状态。组件通过 `change` 返回切换结果，不提供 `v-model:checked`。标签可用 Tab 聚焦，空格与回车切换。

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
	<div class="tag-demo">
		<div class="tag-demo__row">
			<Tag
				v-for="option in options"
				:key="option.value"
				:value="option.value"
				:checked="option.checked"
				:color="option.color"
				checkable
				@change="handleChange"
			>
				{{ option.value }}
			</Tag>
		</div>
		<p class="tag-demo__result">已选中：{{ checkedText }}</p>
	</div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Tag } from '@deot/vc';

const options = ref([
	{ value: '选项 A', color: 'primary', checked: true },
	{ value: '选项 B', color: 'success', checked: false },
	{ value: '选项 C', color: 'warning', checked: false }
]);

const checkedText = computed(() => {
	const values = options.value.filter(item => item.checked).map(item => item.value);
	return values.length ? values.join('、') : '无';
});

const handleChange = (checked, value) => {
	const option = options.value.find(item => item.value === value);
	if (option) option.checked = checked;
};
</script>

<style scoped>
.tag-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.tag-demo__result {
	margin: 0;
}
</style>
```
:::

### 尺寸

`size` 有 `mini`、`small`、`medium`、`large` 四档，默认 `medium`；同一档下各种 `type` 等高。文字始终单行，超出可用宽度时省略。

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
	<div class="tag-demo__row">
		<Tag v-for="size in sizes" :key="size" :size="size" color="primary">{{ size }}</Tag>
	</div>
</template>

<script setup>
import { Tag } from '@deot/vc';

const sizes = ['mini', 'small', 'medium', 'large'];
</script>

<style scoped>
.tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 按值匹配

`options` 由 `value` 得到颜色名称：`{ 名称: 值[] }`，或 `value => 名称`；匹配不到时为 `default`。`label`、`icon`、`color` 传对象时按这个名称选取，只传 `value` 就能得到颜色与文案。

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
	<div class="tag-demo">
		<div class="tag-demo__row">
			<Tag v-for="value in [0, 1, 2]" :key="value" :value="value" :options="options" :label="label" />
		</div>
		<div class="tag-demo__row">
			<Tag v-for="score in [30, 60, 90]" :key="score" :value="score" :options="getLevel" :label="`${score} 分`" />
		</div>
		<div class="tag-demo__row">
			<!-- 同一编码始终得到同一颜色 -->
			<Tag v-for="code in codes" :key="code" color="auto" :value="code" :label="code" />
		</div>
	</div>
</template>

<script setup>
import { Tag } from '@deot/vc';

const options = { warning: [0], success: [1], error: [2] };
const label = { warning: '待处理', success: '已通过', error: '已驳回' };
const getLevel = score => (score >= 80 ? 'success' : (score >= 60 ? 'warning' : 'error'));
const codes = ['编码一', '编码二', '编码三', '编码四'];
</script>

<style scoped>
.tag-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 涨跌趋势

`trend` 传数值时按正负判断方向，也可以直接写 `up`、`down`、`flat`。标签按方向显示箭头与颜色，默认绿涨红跌，持平为灰色、不显示箭头；文本由 `label` 或插槽给出，不会自动格式化。

方向同时是颜色名称，`color`、`label`、`icon` 传对象时可按 `up`、`down`、`flat` 取值；`:icon="false"` 隐藏箭头。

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
	<div class="tag-demo">
		<div class="tag-demo__row">
			<Tag v-for="item in data" :key="item.text" :trend="item.ratio" :label="item.text" />
		</div>
		<div class="tag-demo__row">
			<!-- 红涨绿跌 -->
			<Tag v-for="item in data" :key="item.text" :trend="item.ratio" :color="inverted" :label="item.text" />
		</div>
		<div class="tag-demo__row">
			<Tag v-for="item in data" :key="item.text" :trend="item.ratio" :icon="icon" :label="item.text" />
		</div>
	</div>
</template>

<script setup>
import { Tag } from '@deot/vc';

const data = [
	{ ratio: 0.033, text: '+3.3%' },
	{ ratio: -0.021, text: '-2.1%' },
	{ ratio: 0, text: '0.0%' }
];
const inverted = { up: 'error', down: 'success' };
const icon = { up: 'trending-up', down: 'trending-down', flat: 'trending-flat' };
</script>

<style scoped>
.tag-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

整个应用使用红涨绿跌时，在全局配置（`configure` 会替换整个 `Tag`，与其他 `colors` 写在一起）：

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Tag: {
		colors: { up: 'error', down: 'success' }
	}
});
```

### 自定义颜色

`color` 可以是任意 CSS 颜色，背景、文字与边框由它派生；也可以用 `[背景, 文字, 图标?]` 直接指定。`red`、`blue` 等与预设同名时使用预设。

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
	<div class="tag-demo__row">
		<Tag color="#d4380d">单个颜色</Tag>
		<Tag type="fill" color="#d4380d">实心</Tag>
		<Tag type="border" color="#d4380d">描边</Tag>
		<Tag :color="['#222', '#ffd591']">背景与文字</Tag>
	</div>
</template>

<script setup>
import { Tag } from '@deot/vc';
</script>

<style scoped>
.tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

`color` 是单个标签的颜色；`Tag.colors` 是应用注册的颜色名称，`Tag` 与 `MTag` 共用，每一项的写法与 `color` 相同。优先级：`color` > `Tag.colors` > 预设；`color` 对象中写的名称也会取 `Tag.colors` 的配置。

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Tag: {
		colors: { vip: '#b8860b', closed: ['#eee', '#999'] }
	}
});
```

## 移动端

`MTag` 的属性、事件、插槽、结构与 `Tag` 相同，根节点另有标记类 `.vcm-tag`，结构样式、颜色与主题参数共用。尺寸按 750 稿设计，写为 `calc(var(--vc-rem) * n)`，随 `--vc-rem` 缩放；底栏切换 `rem` 可查看不同屏宽下的效果。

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
	<div class="m-tag-demo">
		<div v-for="type in types" :key="type" class="m-tag-demo__row">
			<MTag v-for="color in colors" :key="color" :type="type" :color="color">
				{{ color }}
			</MTag>
		</div>
		<div class="m-tag-demo__row">
			<MTag
				v-for="(value, index) in tags"
				:key="value"
				:value="value"
				:type="types[index % types.length]"
				color="primary"
				closable
				@close="handleClose"
			>
				{{ value }}
			</MTag>
		</div>
		<div class="m-tag-demo__row">
			<MTag
				v-for="(color, index) in colors.slice(1)"
				:key="color"
				:checked="index % 2 === 0"
				:color="color"
				checkable
			>
				选项 {{ index + 1 }}
			</MTag>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MTag } from '@deot/vc';

const types = ['default', 'fill', 'border', 'dot'];
const colors = ['default', 'primary', 'success', 'warning', 'error'];
const tags = ref(['标签一', '标签二', '标签三']);

const handleClose = (event, value) => {
	tags.value = tags.value.filter(item => item !== value);
};
</script>

<style scoped>
.m-tag-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 32);
	padding-inline: calc(var(--vc-rem) * 32);
}

.m-tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: calc(var(--vc-rem) * 16);
}
</style>
```
:::

尺寸如下（括号内为 375 宽下的 px）：

| 项 | mini | small | medium | large |
| --- | --- | --- | --- | --- |
| 高度、行高 | 32（16） | 36（18） | 40（20） | 48（24） |
| 字号 | 20（10） | 20（10） | 24（12） | 28（14） |
| 左右内边距 | 8（4） | 8（4） | 12（6） | 16（8） |
| 圆角 | 6（3） | 6（3） | 8（4） | 8（4） |

边框保持 1px，不随 `--vc-rem` 缩放。

两端的尺寸都写成局部变量，桌面端的默认值为 px，移动端在 `.vcm-tag` 上覆盖，与样式的加载顺序无关，见 [局部](#局部)。

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-tag-<参数>` 覆盖。

每种颜色只对应一个色值，其余由它派生：浅底为 14% 透明度，文字为 70% 混入 foreground-color（亮色下加深、暗色下提亮），描边为 45% 透明度。

浅底（`type="default"`）的预设颜色例外，色值单独指定，不随 color-success 等全局默认值变化；设置了 `--vc-tag-color-<颜色>` 或 `--vc-theme-<颜色>`（`primary`、`success`、`warning`、`error`）时仍按上面的规则派生：

| 颜色 | 亮色：文字 / 背景 | 暗色：文字 / 背景 |
| --- | --- | --- |
| `default` | `#080F20` / `rgb(142 161 174 / 16%)` | `#E5E6EB` / `rgb(255 255 255 / 5.3%)` |
| `primary`、`blue` | `#456CF6` / `rgb(72 97 247 / 12%)` | `#8FA7FF` / `rgb(109 140 255 / 18%)` |
| `success` | `#1DB88C` / `rgb(29 184 140 / 16%)` | `#3CCB9F` / `rgb(60 203 159 / 16%)` |
| `warning` | `#A55205` / `rgb(224 142 30 / 16%)` | `#F0A24B` / `rgb(240 162 75 / 16%)` |
| `error` | `#F53F3F` / `rgb(245 63 63 / 12%)` | `#FF6B6B` / `rgb(255 107 107 / 16%)` |
| `green` | `#54B675` / `rgb(84 182 117 / 13%)` | `#6FD392` / `rgb(84 182 117 / 18%)` |
| `orange` | `#F3833A` / `rgb(247 130 47 / 12%)` | `#FF9F5E` / `rgb(243 131 58 / 18%)` |
| `red` | `#F53F3F` / `rgb(238 55 55 / 12%)` | `#FF6B6B` / `rgb(255 107 107 / 16%)` |
| `purple` | `#8E51FF` / `rgb(138 72 255 / 12%)` | `#B48CFF` / `rgb(142 81 255 / 20%)` |
| `cyan` | `#0B97A8` / `rgb(11 151 168 / 12%)` | `#43C8DB` / `rgb(11 151 168 / 18%)` |
| `lime` | `#6A9A10` / `rgb(106 154 16 / 12%)` | `#96CB48` / `rgb(106 154 16 / 18%)` |
| `yellow` | `#B38600` / `rgb(179 134 0 / 12%)` | `#E4B23F` / `rgb(179 134 0 / 18%)` |
| `pink` | `#E0479E` / `rgb(224 71 158 / 12%)` | `#F779BB` / `rgb(224 71 158 / 18%)` |

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| border-color | 默认颜色的描边、圆点样式与未选中标签的描边 | 亮色：`#D5D9E1`；暗色：`#4C566B` |
| color-contrast-light | 实心标签文字、`white` | `#FFFFFF`（亮暗主题相同） |
| color-error | `error`（浅底除外） | `#F53F3F` |
| color-neutral-deep | 默认颜色的实心背景与圆点，也用于未选中标签悬停 | `#86909C` |
| color-primary | `primary`（浅底除外） | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-primary-lighter | 键盘聚焦时的轮廓 | `rgba(45, 140, 240, 0.2)` |
| color-success | `success`（浅底除外） | `#1EA662` |
| color-warning | `warning`（浅底除外） | `#E77412` |
| foreground-color | 默认、圆点样式与未选中标签的文字，其他文字的混入色 | 亮色：`#080F20`；暗色：`#F8F8F8` |

### 局部

以下写作 `--vc-tag-<键>`，设在标签或其祖先上。`<size>` 为 `mini`、`small`、`medium`、`large`，括号内依次为桌面端的默认值：

| 键 | 说明 |
| --- | --- |
| `<size>-height` | 高度与行高（20px / 22px / 24px / 28px） |
| `<size>-font-size` | 字号（12px / 12px / 12px / 14px） |
| `<size>-radius` | 圆角（4px / 4px / 6px / 6px） |
| `<size>-padding` | 内边距（0 6px / 0 8px / 0 8px / 0 10px） |
| icon-gap | 图标与文字的间距（4px） |
| dot-size / dot-gap | 圆点尺寸（6px）、与文字的间距（6px） |
| close-size / close-box | 关闭图标尺寸（12px）、悬停底色的边长（14px） |
| close-gap / close-offset | 关闭图标与文字的间距（4px）、右侧外边距（-4px） |
| close-radius | 关闭图标悬停底色的圆角（4px） |
| color-blue 等 | 扩展颜色的色值，如 `--vc-tag-color-blue` |
| background / text-color | 直接指定背景与文字颜色，未选中时不生效 |

## API

### 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| type | 标签样式：浅底、实心、描边、圆点 | `string` | `default`、`fill`、`border`、`dot` | `default` |
| size | 尺寸 | `string` | `mini`、`small`、`medium`、`large` | `medium` |
| color | 预设名、`auto`、CSS 颜色、`[背景, 文字, 图标?]`，或 `{ 名称: 以上任一种 }` | `string \| string[] \| object` | 预设名见下 | `default` |
| value | 标签标识，随事件带回；也用于匹配 `options` 与 `auto` 取色 | `string \| number \| boolean` | - | - |
| options | 由 `value` 得到颜色名称：`{ 名称: 值[] }`，或 `value => 名称`；`color` 直接指定名称时不生效 | `object \| Function` | - | - |
| trend | 涨跌方向：数值按正负判断，或直接指定；默认绿涨红跌，用 `color` 或 `Tag.colors` 的 `up`、`down`、`flat` 修改 | `number \| string` | 数值、`up`、`down`、`flat` | - |
| label | 文本，或 `{ 名称: 文本 }`；默认插槽优先 | `string \| number \| object` | - | - |
| icon | 图标名，或 `{ 名称: 图标名 }`；为 `true` 时使用 `color` 中的图标；有 `trend` 时缺省为箭头，`false` 不显示 | `boolean \| string \| object` | - | - |
| closable | 显示关闭图标 | `boolean` | - | `false` |
| checkable | 是否允许点击切换选中状态 | `boolean` | - | `false` |
| checked | 选中状态；属性变化时同步内部状态 | `boolean` | - | `true` |

预设颜色：`default`、`primary`、`success`、`warning`、`error`、`white`，以及 `blue`、`cyan`、`green`、`lime`、`yellow`、`orange`、`red`、`pink`、`purple`。`white` 用于深色背景上的 `default`、`border`、`dot`。

### 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| close | 点击关闭图标时触发，不自动移除标签 | `(event: MouseEvent, value: string \| number \| boolean \| undefined)` | `event` 为点击事件，`value` 为标签标识 |
| change | 开启 `checkable` 后点击切换时触发 | `(checked: boolean, value: string \| number \| boolean \| undefined)` | `checked` 为切换后的状态，`value` 为标签标识 |

### 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 标签内容 | - |

### 行为说明

- 匹配 `options` 时数字与字符串视为相同（`1` 等于 `'1'`）；`undefined`、`null`、空字符串不参与匹配，显示为 `default`。
- 颜色名称的优先级：直接指定的 `color` > `options` 匹配到的名称 > `trend` > `default`；颜色被覆盖时箭头方向不变。
- `trend` 为 `undefined`、`null`、空字符串或无法转成数字的值（如 `'3%'`）时没有方向，显示为普通标签。
- 无效的颜色退回中性灰。
- 点击关闭图标会阻止事件冒泡：同时开启 `checkable` 时不会触发选择切换，也不会冒泡到父节点。
- 开启 `checkable` 时，点击标签会阻止点击事件向父节点冒泡；未开启时不阻止。

### 从 StatusTag 迁移

`Tag` 覆盖 `@deot/vcc` 中 `StatusTag` 的用法，`options`、`label`、`icon`、`color` 的写法不变：

| 原写法 | 现写法 |
| --- | --- |
| `<StatusTag type="auto" :value="code">` | `<Tag color="auto" :value="code">` |
| `<StatusTag type="success">` | `<Tag color="success">` |
| `<StatusTag type="pending">` | `<Tag color="warning">`，或在 `Tag.colors` 注册 `pending` |
| `StatusTag.colors` | `Tag.colors` |
| `ellipsis` | 去掉，始终省略 |
