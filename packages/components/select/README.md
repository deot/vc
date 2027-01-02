## 选择器（Select）

从数据列表中单选或多选，支持分组、搜索和自定义选项。移动端使用独立的 `MSelect`，见[移动端](#移动端)。

### 何时使用

需要从较多选项中选择一个或多个值时使用。选项较少时，可考虑使用 Radio 或 Checkbox 平铺展示。

### 基础用法

通过 `data` 提供选项，`v-model` 绑定选项的 `value`，而不是 `label`。设置 `clearable` 后，鼠标悬停时显示清空按钮；`disabled` 禁用整个选择器，数据项的 `disabled` 禁用单个选项。用户选择或清空时触发 `change(value, labels)`，点击清空按钮另外先触发 `clear`。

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
	<div class="select-demo">
		<Select
			v-model="selectedValue"
			:data="options"
			clearable
			placeholder="选择条目"
			@change="handleChange"
			@clear="handleClear"
		/>
		<p class="select-demo__result">当前值：{{ selectedValue ?? '未选择' }}；{{ status }}</p>
		<Select model-value="option-b" :data="options" disabled />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Select } from '@deot/vc';

const selectedValue = ref('option-a');
const status = ref('等待操作');
const options = [
	{ value: 'option-a', label: '选项 A' },
	{ value: 'option-b', label: '选项 B' },
	{ value: 'option-c', label: '选项 C', disabled: true }
];

const handleChange = (value, labels) => {
	status.value = `change：${labels.join('、') || '空'}`;
};

const handleClear = () => {
	status.value = '触发 clear';
};
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 320px);
}

.select-demo__result {
	margin: 0;
}
</style>
```
:::

### 多选与搜索全选

`max` 为 `1` 时单选；大于 `1` 时多选，最多选 `max` 项，选满后其余未选中的选项置灰、不可点击，键盘导航也会跳过；设为 `0` 时多选且不限数量。`maxTags` 是显示标签数量的上限，与可选数量无关。

标签默认只占一行（`maxTagLines = 1`）：按输入框的可用宽度决定实际显示几个，放不下的折叠为 `+N`；连 1 个都放不下时，第 1 个标签以省略号截断。`maxTagLines` 设为 `n` 时最多占 `n` 行；设为 `0` 时不限行，标签自由换行，只按 `maxTags` 截断。

悬停 `+N` 时弹出被折叠的标签列表，可在列表中移除（禁用时只读）；悬停被截断的标签时显示完整内容。

开启 `searchable` 后，按选项文字进行不区分大小写的匹配，命中的部分高亮；默认空格分隔的关键词需同时命中，逗号（`,` 或 `，`）分隔的各组任一命中即可（如 `a b,c`：同时含 a 和 b，或含 c），可用 `searchMatch` 调整，见[搜索规则](#搜索规则)。输入非空关键词时，可全选或取消选择当前匹配且未禁用的选项，其他已选项保留。全选按列表顺序补到 `max` 为止，选满后按钮变为「取消全选」；全选逐项触发值更新事件。

`tagOptions` 设置标签的样式，值为 [Tag](../tag/README.md) 的属性（`color`、`type`、`icon`、`options` 等），也可以是函数，按标签返回，见[标签样式](#标签样式)。

下例第一个限制最多显示 2 个标签，第二个 `maxTagLines` 为 `2`，标签最多占两行。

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
	<div class="select-demo">
		<Select
			v-model="selectedValues"
			:data="options"
			:max="0"
			:max-tags="2"
			searchable
			clearable
			search-placeholder="输入 Example，试试全选"
		/>
		<Select v-model="lineValues" :data="options" :max="0" :max-tag-lines="2" clearable />
		<p class="select-demo__result">已选：{{ selectedValues.length ? selectedValues.join('、') : '无' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Select } from '@deot/vc';

const selectedValues = ref([]);
const lineValues = ref(['option-a', 'option-b', 'option-d', 'option-e', 'option-f']);
const options = [
	{ value: 'option-a', label: 'Example A' },
	{ value: 'option-b', label: 'Example B' },
	{ value: 'option-c', label: 'Example C', disabled: true },
	{ value: 'option-d', label: 'Option D' },
	{ value: 'option-e', label: 'Option E' },
	{ value: 'option-f', label: 'Option F' }
];
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 360px);
}

.select-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 标签样式

`tagOptions` 为对象时用于所有标签，为函数时按标签返回：`value` 为选项的值，`label` 为标签文字，`row` 为 `data` 中对应的数据（不在 `data` 中时为 `undefined`）；返回空值时使用默认样式。

- 颜色的写法与 Tag 的 `color` 相同：预设名、`auto`（按 `value` 取色）、任意 CSS 颜色，或 `[背景, 文字]`。
- 未指定 `value` 时为选项的值，可直接配合 Tag 的 `options` 按值匹配颜色。
- 折叠列表中的标签使用同样的样式，`+N` 保持默认样式。
- 尺寸、文字与关闭按钮由 Select 控制，不能设置。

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
	<div class="select-demo">
		<Select v-model="values" :data="options" :max="0" :tag-options="{ color: 'primary' }" />
		<Select v-model="values" :data="options" :max="0" :tag-options="{ color: 'auto', type: 'dot' }" />
		<Select v-model="values" :data="options" :max="0" :tag-options="getTagOptions" />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Select } from '@deot/vc';

const values = ref(['option-a', 'option-b', 'option-c', 'option-d']);
const options = [
	{ value: 'option-a', label: '选项 A', color: 'success' },
	{ value: 'option-b', label: '选项 B', color: 'error' },
	{ value: 'option-c', label: '选项 C', color: ['#e8f3ff', '#165dff'] },
	{ value: 'option-d', label: '选项 D' }
];
const getTagOptions = ({ row }) => ({ color: row?.color });
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 360px);
}
</style>
```
:::

### 搜索方式与键盘

`searchable` 有两种方式：

- `searchable="inline"`：点击后直接在输入框里输入。单选时已选文字以占位文字的形式保留，输入后显示搜索词；多选时输入框跟在标签之后，下拉打开期间为它留出位置，放不下的标签折叠进 `+N`，输入为空时按 Backspace 移除最后一个已选值。
- `searchable="popover"`：输入框保持只读，搜索栏显示在下拉顶部，打开后自动聚焦。触发器较窄、不希望输入框占用标签位置时使用。

只写 `searchable` 时按全局的 [`searchMode`](../vc/README.md#搜索全局配置)，未配置时为 `inline`。

两种方式下，关闭下拉都会清空搜索词；多选时选中或取消一项（含全选）后也会清空，便于接着搜下一项，需要在同一批结果里连续选择时设置 `:clear-search-on-select="false"`（下例第二个）。下拉关闭但输入框聚焦时，直接输入也会打开下拉。

| 按键 | 行为 |
| --- | --- |
| Enter | 下拉关闭且输入框聚焦时打开；打开时选中高亮项，多选为切换选中且不关闭 |
| ↑ / ↓ | 在可选的选项间移动高亮，跳过禁用和被过滤的选项，首尾循环 |
| Esc | 关闭下拉，焦点留在输入框 |
| Tab | 关闭下拉并移到下一个可聚焦元素 |
| Backspace | 多选内联搜索且输入为空时，移除最后一个已选值 |

打开时默认高亮已选项（没有则为第一项），搜索词变化后高亮第一个匹配项；鼠标移入与键盘共用同一个高亮。背景色只表示当前高亮，已选项用主色文字和勾表示。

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
	<div class="select-demo">
		<Select v-model="inlineValue" :data="options" searchable clearable placeholder="点击后直接输入" />
		<Select
			v-model="popoverValues"
			:data="options"
			:max="99"
			:clear-search-on-select="false"
			searchable="popover"
			clearable
			search-placeholder="在下拉里搜索"
		/>
		<p class="select-demo__result">inline：{{ inlineValue || '未选择' }}；popover：{{ popoverValues.join('、') || '无' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Select } from '@deot/vc';

const inlineValue = ref('option-b');
const popoverValues = ref(['option-a']);
const options = [
	{ value: 'option-a', label: '选项 A' },
	{ value: 'option-b', label: '选项 B' },
	{ value: 'option-c', label: '选项 C', disabled: true },
	{ value: 'option-d', label: '条目 D' }
];
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 360px);
}

.select-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 搜索规则

`searchMatch` 指定关键词的分隔符：`and` 分开的词都要命中，`or` 分开的组命中任一即可。默认 `{ and: ' ', or: [',', '，'] }`。

- 先按 `or` 拆组，再在组内按 `and` 拆词；同一个分隔符两边都写时按 `or` 处理。
- 只由空白组成的分隔符（如 `' '`）匹配任意一段连续空白，含全角空格与 Tab；其它分隔符按字面匹配，可以是多个字符。分隔符两侧的空白不算进关键词。
- 整个对象替换默认值，不按键合并：`{ or: [' ', ',', '，'] }` 让空格也表示任一命中；`{}` 不拆分，整句作为一个关键词。
- 未传时读取全局配置：先取只作用于 Select 的 `Select.searchMatch`，再取多个组件共用的 `searchMatch`；MSelect、MSelectView 相同，见[搜索全局配置](../vc/README.md#搜索全局配置)。
- 远程搜索（`loadData`）收到的是原始输入，按什么规则匹配由服务端决定，组件只按规则高亮。
- 数据项设置 `filterable: false` 时不参与本地过滤，任何关键词下都显示（下例的「其他」）。

| 写法 | `A B` | `A,B` / `A，B` | `A#B` |
| --- | --- | --- | --- |
| 默认 `{ and: ' ', or: [',', '，'] }` | 同时含 A 和 B | 含 A 或 B | 含 `A#B` |
| `{ or: [' ', ',', '，'] }` | 含 A 或 B | 含 A 或 B | 含 `A#B` |
| `{ and: ' ', or: '#' }` | 同时含 A 和 B | 含 `A,B` 或 `A，B` | 含 A 或 B |
| `{}` | 含 `A B` | 含 `A,B` 或 `A，B` | 含 `A#B` |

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
	<div class="select-demo">
		<Select v-model="andValues" :data="options" :max="99" searchable placeholder="默认：输入 A B 无结果，A,B 有" />
		<Select
			v-model="orValues"
			:data="options"
			:max="99"
			:search-match="{ or: [' ', ',', '，'] }"
			searchable
			placeholder="空格也是任一命中：输入 A B"
		/>
		<p class="select-demo__result">默认：{{ andValues.join('、') || '无' }}；空格任一命中：{{ orValues.join('、') || '无' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Select } from '@deot/vc';

const andValues = ref([]);
const orValues = ref([]);
const options = [
	{ value: 'option-a', label: '选项 A' },
	{ value: 'option-b', label: '选项 B' },
	{ value: 'option-c', label: '选项 C' },
	{ value: 'other', label: '其他', filterable: false }
];
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 360px);
}

.select-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 值的形状

以数组初始化时返回数组；以字符串初始化多选时，使用 `separator` 连接选中值。数字选项搭配字符串模型或字符串数组时，开启 `numeric`，同样按 `separator` 拆分与连接。`nullValue` 指定非数组值清空后返回的值，例如清空单选时返回 `''` 而不是 `undefined`。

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
	<div class="select-demo">
		<Select v-model="textValues" :data="options" :max="2" separator=";" clearable />
		<Select v-model="numberValues" :data="numberOptions" :max="0" numeric clearable />
		<Select v-model="singleValue" :data="options" null-value="" clearable />
		<p class="select-demo__result">
			separator：{{ JSON.stringify(textValues) }}；numeric：{{ JSON.stringify(numberValues) }}；nullValue：{{ JSON.stringify(singleValue) }}
		</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Select } from '@deot/vc';

const textValues = ref('option-a;option-b');
const numberValues = ref('1,3');
const singleValue = ref('option-c');
const options = [
	{ value: 'option-a', label: '选项 A' },
	{ value: 'option-b', label: '选项 B' },
	{ value: 'option-c', label: '选项 C' }
];
const numberOptions = [
	{ value: 1, label: '条目一' },
	{ value: 2, label: '条目二' },
	{ value: 3, label: '条目三' }
];
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 360px);
}

.select-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 分组与自定义文字

`children` 提供一层分组选项。`label` 插槽定制下拉列表中的选项文字和分组标题，`store.group` 标识分组；也可用 `renderLabel` 渲染函数（下例第二个）。输入框与已选标签仍使用数据中的 `label`。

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
	<div class="select-demo">
		<Select v-model="selectedValue" :data="groups" label="条目" searchable>
			<template #label="{ row, store }">
				<strong v-if="store.group">{{ row.label }}</strong>
				<span v-else>{{ row.label }} · {{ row.description }}</span>
			</template>
		</Select>
		<Select v-model="renderValue" :data="groups" :render-label="renderLabel" label="渲染函数" />
		<p class="select-demo__result">当前值：{{ selectedValue || '未选择' }}；{{ renderValue || '未选择' }}</p>
	</div>
</template>

<script setup>
import { h, ref } from 'vue';
import { Select } from '@deot/vc';

const selectedValue = ref('');
const renderValue = ref('');
const groups = [
	{
		value: 'group-a', label: '分组 A',
		children: [
			{ value: 'option-a', label: '选项 A', description: '描述 A' },
			{ value: 'option-b', label: '选项 B', description: '描述 B' }
		]
	},
	{
		value: 'group-b', label: '分组 B',
		children: [{ value: 'option-c', label: '选项 C', description: '描述 C' }]
	}
];

const renderLabel = ({ row, store }) => {
	return store.group ? h('strong', row.label) : h('span', `${row.label}（${row.description}）`);
};
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 320px);
}

.select-demo__result {
	margin: 0;
}
</style>
```
:::

### 自定义选项与前置内容

`prepend` 插槽替换输入框前的 `label`。`option` 插槽（或 `renderOption`）自定义整个选项，需要自行绑定 `store.click` 完成选择，`store.checked` 表示是否选中；`optionGroup` 插槽（或 `renderOptionGroup`）自定义分组标题。自定义整个选项时不参与方向键高亮。

自定义整个选项时，内容占满弹层的宽度，列表上下也不留白，由内容自己决定边距；首、末项的对应角设置 `inherit`（如 `border-top-left-radius: inherit`）时与弹层的圆角贴合，开启 `virtualized` 时不适用。内容仍使用 `vc-select-option` 类时按默认选项留白。只替换文字时用 `renderLabel`，保留默认的留白、高亮与勾选。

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
	<div class="select-demo">
		<Select v-model="slotValue" :data="groups">
			<template #prepend>
				<span class="select-demo__prepend">插槽</span>
			</template>
			<template #option="{ row, store }">
				<div class="select-demo__option" :class="{ 'is-checked': store.checked }" @click="store.click">
					<span>{{ row.label }}</span>
					<span class="select-demo__mark">{{ store.checked ? '已选' : '' }}</span>
				</div>
			</template>
			<template #optionGroup="{ row }">
				<div class="select-demo__group">— {{ row.label }} —</div>
			</template>
		</Select>
		<Select
			v-model="renderValue"
			:data="groups"
			:render-option="renderOption"
			:render-option-group="renderOptionGroup"
			label="渲染函数"
		/>
		<p class="select-demo__result">插槽：{{ slotValue || '未选择' }}；渲染函数：{{ renderValue || '未选择' }}</p>
	</div>
</template>

<script setup>
import { h, ref } from 'vue';
import { Select } from '@deot/vc';

const slotValue = ref('');
const renderValue = ref('option-b');
const groups = [
	{
		value: 'group-a', label: '分组 A',
		children: [
			{ value: 'option-a', label: '选项 A' },
			{ value: 'option-b', label: '选项 B' }
		]
	},
	{
		value: 'group-b', label: '分组 B',
		children: [{ value: 'option-c', label: '选项 C' }]
	}
];

const renderOption = ({ row, store }) => {
	return h(
		'div',
		{ class: ['select-demo__option', { 'is-checked': store.checked }], onClick: store.click },
		[h('span', row.label), h('span', { class: 'select-demo__mark' }, store.checked ? '✓' : '')]
	);
};

const renderOptionGroup = ({ row }) => h('div', { class: 'select-demo__group' }, row.label);
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 320px);
}

.select-demo__prepend {
	color: var(--vc-color-primary);
}

.select-demo__option {
	display: flex;
	justify-content: space-between;
	gap: 8px;
	padding: 6px 12px;
	cursor: pointer;
}

.select-demo__option.is-checked {
	color: var(--vc-color-primary);
}

.select-demo__group {
	padding: 6px 12px;
	font-size: 12px;
	color: var(--vc-color-dark-extralight);
}

.select-demo__result {
	margin: 0;
}
</style>
```
:::

### 弹层与方法

`trigger` 设置弹层的触发方式，`placement` 设置方向，`arrow` 显示箭头，`autoWidth` 让弹层按内容宽度展开（默认与触发器同宽）。`portal` 为 `false` 时弹层挂在组件根节点内；`tag` 设置触发容器的标签，`id` 传给内部输入框的根节点。

通过 ref 调用 `add`、`remove`、`toggle`、`close` 操作选中值与弹层：`add` 不去重、`remove` 要求值已选中，调用前自行判断。`visible-change` 只在用户操作改变弹层可见状态时触发，`ready` 在弹层创建完成时触发，`close` 在弹层关闭时触发。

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
	<div class="select-demo">
		<Select
			v-model="hoverValue"
			:data="options"
			trigger="hover"
			placement="top-left"
			arrow
			auto-width
			placeholder="悬停打开，弹层在上方"
		/>
		<div class="select-demo__row">
			<Button @click="handleToggle">切换弹层</Button>
			<Button @click="handleClose">关闭弹层</Button>
			<Button @click="handleAdd">添加选项 C</Button>
			<Button @click="handleRemove">移除选项 A</Button>
		</div>
		<Select
			id="select-demo-target"
			ref="selectRef"
			v-model="values"
			:data="options"
			:max="0"
			:portal="false"
			tag="section"
			@visible-change="handleVisibleChange"
			@ready="handleReady"
			@close="handleCloseEvent"
		/>
		<p class="select-demo__result">已选：{{ values.join('、') || '无' }}；{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Select } from '@deot/vc';

const selectRef = ref();
const hoverValue = ref('');
const values = ref(['option-a']);
const status = ref('等待操作');
const options = [
	{ value: 'option-a', label: '选项 A' },
	{ value: 'option-b', label: '选项 B' },
	{ value: 'option-c', label: '选项 C，文字较长时弹层按内容展开' }
];

const handleToggle = () => {
	selectRef.value.toggle();
};

const handleClose = () => {
	selectRef.value.close();
};

const handleAdd = () => {
	!values.value.includes('option-c') && selectRef.value.add('option-c');
};

const handleRemove = () => {
	values.value.includes('option-a') && selectRef.value.remove('option-a');
};

const handleVisibleChange = (visible) => {
	status.value = `visible-change：${visible}`;
};

const handleReady = () => {
	status.value = '触发 ready';
};

const handleCloseEvent = () => {
	status.value = '触发 close';
};
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 360px);
}

.select-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.select-demo__result {
	margin: 0;
}
</style>
```
:::

### 远程搜索

`loadData(query, instance)` 必须返回 Promise，搜索输入经过 250ms 防抖后调用；未开启 `searchable` 时不会调用。调用方更新 `data`；Promise 的返回值不会自动成为选项。加载期间输入框后缀显示加载图标；从输入到结果返回之间（含防抖）没有可显示的选项时，下拉里显示加载图标，不提示无数据；连续搜索时以最后一次请求返回为准。本地文字过滤仍然生效，需要跳过本地过滤的结果可设置 `filterable: false`。打开下拉时，如果还没有数据，或当前数据是按某个关键词加载的，会立即以空关键词调用一次，用于加载默认数据；关闭下拉时只重置搜索词，不调用它；多选时选中后清空搜索词，会立即以空关键词调用一次。搜索结果里没有已选项时，输入框与标签沿用上次查到的文字。

下面用本地延迟模拟请求，不依赖在线接口。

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
	<div class="select-demo">
		<Select
			v-model="selectedValue"
			:data="options"
			:load-data="loadOptions"
			searchable
			search-placeholder="输入条目名称"
		/>
		<p class="select-demo__result">当前值：{{ selectedValue || '未选择' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Select } from '@deot/vc';

const selectedValue = ref('');
const source = [
	{ value: 'option-a', label: '选项 A' },
	{ value: 'option-b', label: '选项 B' },
	{ value: 'option-c', label: '选项 C' }
];
const options = ref(source);
const loadOptions = async (query) => {
	await new Promise(resolve => setTimeout(resolve, 400));
	options.value = source.filter(item => item.label.toLowerCase().includes(query.toLowerCase()));
};
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 320px);
}

.select-demo__result {
	margin: 0;
}
</style>
```
:::

### 大量数据

`virtualized` 开启后只渲染下拉可视范围附近的选项（基于 [RecycleList](../recycle-list/README.md)），搜索结果同样如此，打开、搜索和方向键的耗时不随选项数量增长；分组、全选、键盘与打开时定位到已选项的行为不变。选项少（几百个以内）时不必开启。

未开启时，搜索只渲染命中的选项，清空搜索词会重新渲染全部选项，耗时与打开下拉相当；选项上万时建议开启。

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
	<div class="select-demo">
		<Select v-model="selectedValue" :data="options" virtualized searchable clearable />
		<p class="select-demo__result">当前值：{{ selectedValue }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Select } from '@deot/vc';

const options = Array.from({ length: 10000 }, (_, index) => ({ value: index + 1, label: `条目 ${index + 1}` }));
const selectedValue = ref(5000);
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 320px);
}

.select-demo__result {
	margin: 0;
}
</style>
```
:::

- 行高按渲染出来的选项估计，各项等高时滚动条长度与定位从一开始就准确；自定义渲染（`renderOption` 等）的选项高度不一致时，未渲染的部分按已渲染的估计，滚动到时校正。
- 弹层宽度不随选项文字撑开：默认与触发器同宽；`autoWidth` 时只能按当前渲染出的选项计算，滚动时可能变化，建议给定宽度。
- 浏览器的页内查找只能找到已渲染的选项。

### 只读文字

`plaintext` 时只按 `value` 在 `data` 中查出选项文字并显示，不渲染输入框与下拉：输出一个没有样式的 `<span class="vc-select-plaintext">`，不能交互，`class`、`style` 等 attribute 落在它上面，适合详情页、表格单元格等只展示的场景。优先于 `disabled`。

- 文字经 `formatter(labels, value)` 生成，默认以 `, ` 连接，跳过 `data` 中查不到的值；可返回 VNode。
- 没有值或都查不到时显示 `extra`，未传时为空，不显示占位文字。
- 不会调用 `loadData`：远程搜索的场景需要让 `data` 包含已选项。
- `MSelect` 同样支持，输出 `<span class="vcm-select-plaintext">`。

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
	<div class="select-demo">
		<div>单选：<Select :model-value="2" :data="options" plaintext /></div>
		<div>多选：<Select :model-value="[1, 3]" :data="options" :max="0" plaintext /></div>
		<div>formatter：<Select model-value="1,2" :data="options" :max="0" :formatter="labels => labels.join(' / ')" plaintext /></div>
		<div>空值：<Select :data="options" extra="-" plaintext /></div>
	</div>
</template>

<script setup>
import { Select } from '@deot/vc';

const options = [
	{ value: 1, label: '条目一' },
	{ value: 2, label: '条目二' },
	{ value: 3, label: '条目三' }
];
</script>

<style scoped>
.select-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}
</style>
```
:::

## 移动端

`MSelect` 是独立的移动端组件，`MSelectView` 是它弹层里的列表，也可以直接放在页面中。`v-model` 的形状与转换规则、`data`、搜索规则与桌面端相同；尺寸按 750 稿设计，写为 `calc(var(--vc-rem) * n)`，随 `--vc-rem` 缩放，底栏切换 `rem` 可查看不同屏宽下的效果。

### 移动端选择

`MSelect` 默认渲染 MListItem（`label`、`labelWidth`、`arrow` 传给它），点击后从底部弹出列表，选中项为主色并打勾。`data` 中带 `children` 的项显示为分组，分组标题滚动时吸顶，下一个分组的标题到达时把它顶出。

- 单选默认点一项即提交并关闭，标题栏右侧有关闭按钮；点已选中的项直接关闭。
- `confirm`：由「确定」提交。`true` 或 `'top'` 为顶部的「取消 / 确定」工具栏，文案由 `cancelText`、`okText` 设置；`'bottom'` 为底部的大按钮，标题栏保留关闭按钮。提交时触发 `ok`，点「取消」触发 `cancel`，关闭动画结束后触发 `close`。
- 多选（`max` 不为 `1`）总是由「确定」提交，`confirm` 为 `false` 时按 `'top'`。列表上方显示「已选 N/max」，选满后其余选项置灰；`max` 为 `0` 时不限数量。
- `clearable`：有已选项时，列表上方显示「清空」（触发 `clear`）；`confirm` 为 `'bottom'` 时改为底部的「清空」按钮。不需要确认时清空即提交并关闭，否则只清空弹层内的值，由「确定」提交。没开 `clearable` 时，一项都没选不能确定。
- `searchable`：列表上方显示搜索框，规则同桌面端，没有命中项的分组连同标题一起隐藏。
- 远程搜索（`searchable` + `loadData`）：契约与时机同桌面端的[远程搜索](#远程搜索)——搜索词经 250ms 防抖调用 `loadData(keyword, instance)`，由调用方更新 `data`，加载期间搜索框右侧显示加载图标，结果返回前不提示无数据；打开时还没有数据、或数据是按某个关键词加载的，立即按空关键词加载一次。弹层打开期间 `data` 的变化同步到弹层。`MSelect.open` 没有触发区同步 `data`，`loadData` 的 Promise 解析为数组时直接作为这次的结果。结果里没有已选项时，文字沿用上次查到的。
- 选项的 `description` 显示在文字下方；`renderLabel` 或 `#label` 插槽自定义选项文字，如加上标签。默认插槽替换整个触发区，参数为 `{ label, value }`。
- 打开时第一个已选项滚到列表中间；搜索词变化后列表回到顶部。
- `virtualized`：只渲染列表可视范围附近的选项（基于 [MRecycleList](../recycle-list/README.md)），选项上千时打开与搜索不再随数量变慢；分组吸顶、定位到已选项等行为不变。默认不开启。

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
	<div class="m-select-demo">
		<MSelect
			v-model="single"
			:data="data"
			label="单选"
			label-width="160"
			title="选择条目"
			clearable
			@visible-change="handleVisibleChange"
		/>
		<MSelect
			v-model="confirmed"
			:data="data"
			label="顶部确定"
			label-width="160"
			title="选择条目"
			cancel-text="返回"
			ok-text="完成"
			:arrow="false"
			confirm
			@ok="handleOk"
			@cancel="handleCancel"
		/>
		<MSelect
			v-model="multiple"
			:data="data"
			:max="3"
			label="最多 3 项"
			label-width="160"
			title="选择条目"
			searchable
			clearable
			@change="handleChange"
		/>
		<MSelect
			v-model="bottom"
			:data="grouped"
			:max="0"
			label="底部按钮"
			label-width="160"
			title="选择条目"
			confirm="bottom"
			clearable
			@clear="handleClear"
			@close="handleClose"
		>
			<template #label="{ label, selected }">
				<span class="m-select-demo__tag" :class="{ 'is-selected': selected }">标签</span>
				{{ label }}
			</template>
		</MSelect>
		<MSelect v-model="custom" :data="data" title="选择条目">
			<template #default="{ label }">
				<div class="m-select-demo__trigger">{{ label.length ? label.join(' / ') : '自定义触发区，点击选择' }}</div>
			</template>
		</MSelect>
		<p class="m-select-demo__result">single：{{ single }}；confirmed：{{ confirmed }}；multiple：{{ multiple }}；bottom：{{ bottom }}</p>
		<p class="m-select-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MSelect } from '@deot/vc';

const data = [
	{ value: 1, label: '条目一', description: '说明文字' },
	{ value: 2, label: '条目二' },
	{ value: 3, label: '条目三', disabled: true },
	{ value: 4, label: '条目四' },
	{ value: 5, label: '条目五' }
];
const grouped = [
	{ value: 'a', label: '分组 A', children: [{ value: 'a-1', label: '条目 A-1' }, { value: 'a-2', label: '条目 A-2' }] },
	{ value: 'b', label: '分组 B', children: [{ value: 'b-1', label: '条目 B-1' }, { value: 'b-2', label: '条目 B-2' }] }
];
const single = ref();
const confirmed = ref();
const multiple = ref([]);
const bottom = ref([]);
const custom = ref();
const status = ref('等待操作');

const handleVisibleChange = (visible) => {
	status.value = `visible-change：${visible}`;
};

const handleOk = (value, labels) => {
	status.value = `ok：${labels.join('、')}`;
};

const handleCancel = () => {
	status.value = '触发 cancel';
};

const handleChange = (value, labels) => {
	status.value = `change：${labels.join('、') || '空'}`;
};

const handleClear = () => {
	status.value = '触发 clear';
};

const handleClose = () => {
	status.value = '触发 close';
};
</script>

<style scoped>
.m-select-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 16);
}

.m-select-demo__tag {
	padding: 0 calc(var(--vc-rem) * 8);
	border: 1px solid currentcolor;
	border-radius: calc(var(--vc-rem) * 4);
	font-size: calc(var(--vc-rem) * 20);
}

.m-select-demo__tag.is-selected {
	color: var(--vc-color-primary);
}

.m-select-demo__trigger {
	padding: calc(var(--vc-rem) * 24) calc(var(--vc-rem) * 32);
	color: var(--vc-color-primary);
}

.m-select-demo__result {
	margin: 0;
	padding-inline: calc(var(--vc-rem) * 32);
	overflow-wrap: anywhere;
}
</style>
```
:::

### 移动端内嵌视图与直接调用

`MSelectView` 是弹层里的内容，也可以直接放在页面中：每次点选都更新 `v-model` 并触发 `select`，点「清空」触发 `clear`。`numeric`、`nullValue`、`renderLabel` 与桌面端同义。

`MSelect.open(options)` 直接打开弹层，通过 `onOk(value, labels)` 接收结果；返回的 Portal 实例可以 `await`：确定后（关闭动画结束时）得到 `onOk` 的参数组成的对象 `{ value, labels }`，取消、点遮罩等没有确定就关闭时拒绝（只用回调时不会产生未处理的拒绝）；也可调用 `destroy()`。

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
	<div class="m-select-demo">
		<MSelectView
			v-model="value"
			:data="data"
			:max="2"
			:render-label="renderLabel"
			numeric
			clearable
			@select="handleSelect"
			@clear="handleClear"
		/>
		<p class="m-select-demo__result">{{ JSON.stringify(value) }} {{ selected }}</p>
		<div class="m-select-demo__actions">
			<MButton type="primary" @click="handleOpen">MSelect.open 直接调用</MButton>
		</div>
		<p class="m-select-demo__result">open：{{ JSON.stringify(opened) }}</p>
	</div>
</template>

<script setup>
import { h, ref } from 'vue';
import { MButton, MSelect, MSelectView } from '@deot/vc';

const data = Array.from({ length: 6 }, (_, i) => ({ value: i + 1, label: `条目 ${i + 1}` }));
const value = ref('1');
const selected = ref('');
const opened = ref('');

const renderLabel = ({ label, index }) => h('span', `${index + 1}. ${label}`);

const handleSelect = ({ value: v, selected: isSelected }) => {
	selected.value = `${v} ${isSelected ? '选中' : '取消'}`;
};

const handleClear = () => {
	selected.value = '已清空';
};

const handleOpen = async () => {
	try {
		const result = await MSelect.open({
			value: opened.value,
			data,
			title: '直接调用',
			searchable: true,
			clearable: true,
			nullValue: ''
		});
		opened.value = result.value;
	} catch {
		selected.value = '已取消';
	}
};
</script>

<style scoped>
.m-select-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 32);
}

.m-select-demo__actions {
	display: flex;
	padding-inline: calc(var(--vc-rem) * 32);
}

.m-select-demo__result {
	margin: 0;
	padding-inline: calc(var(--vc-rem) * 32);
	overflow-wrap: anywhere;
}
</style>
```
:::

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-select-option-<参数>`、`--vc-select-all-<参数>`、`--vc-select-<参数>`、`--vc-select-option-group-<参数>`、`--vc-select-trigger-<参数>`、`--vc-select-highlight-<参数>`、`--vc-select-empty-<参数>` 覆盖；移动端视图使用 `--vc-select-view-<参数>`，见 [MSelectView 主题](#mselectview-主题)。同一参数可能作用于多个状态；多命名空间时在使用位置中标明。

`portal: true` 时，选项变量需设置在浮层祖先（例如 body）或通过 `portalClass` 为浮层配置，触发器上的局部变量不会自动传入浮层。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-dark-light | 内联搜索时，下拉未打开状态下的已选文字（select-trigger） | 亮色：`#080F20`；暗色：`#E8E8E8` |
| color-dark-lighter | 前置内容及选项文字（select / select-option） | 亮色：`#515151`；暗色：`#D9D9D9` |
| color-dark-extralight | 附加图标、分组标题、禁用选项及无数据提示（select / select-option-group / select-option / select-empty） | 亮色：`#909399`；暗色：`#B9B9B9` |
| color-primary | 选中选项、全选文字及搜索命中的文字（select-option / select-all / select-highlight） | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-primary-light | 已全选状态文字（select-all） | `#4A96FF` |
| background-color-light | 禁用输入区背景（select） | 亮色：`#F7F8FA`；暗色：`#2D3444` |
| background-color-lightest | 输入区背景（select） | 亮色：`#FFFFFF`；暗色：`#252B3A` |
| color-neutral-deep | 选项高亮的底色（10%），键盘或鼠标所在的一项（select-option） | `#86909C` |

### 局部

选项使用 `--vc-select-option-<参数>`，选项列表使用 `--vc-select-list-<参数>`。选项占满整行，留白由选项自己让出，点击范围与虚拟化的测量不受影响；`inset`、`gap`、`radius` 为 0 时要带单位（`0px`）。

| 参数 | 使用位置 | 默认值 |
| --- | --- | --- |
| inset | 选项底色与列表左右边缘的留白 | `6px` |
| gap | 选项底色上下的留白，相邻两项之间为两倍 | `1px` |
| radius | 选项底色的圆角 | `6px` |
| hover-background | 悬停、键盘高亮的底色 | `color-neutral-deep` 的 10% |
| padding | 选项的内边距（select-option） | `7px 10px` |
| font-size / line-height | 选项的字号 / 行高（select-option） | `12px` / `16px` |
| padding | 列表上下的留白（select-list）；自定义整个选项时没有 | `5px 0` |

## API

### 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue | 选中值；数组模型保持数组输出，非数组多选输出字符串 | `string \| number \| boolean \| any[]` | - | `undefined` |
| data | 选项或一层分组数据，见下文 | `object[]` | - | `[]` |
| max | `1` 单选；大于 `1` 多选，最多选 `max` 项，选满后未选中的项禁用；`0` 多选且不限数量 | `number` | `>= 0` | `1` |
| maxTags | 多选最多显示的标签数（上限），其余折叠；`0` 或不传表示不限 | `number` | `>= 0` | `undefined`（不限） |
| maxTagLines | 多选标签最多占用的行数，按可用宽度自适应折叠；`0` 表示不限行 | `number` | `>= 0` | `1` |
| tagOptions | 多选标签的 [Tag 属性](../tag/README.md)，或按标签返回的函数，见[标签样式](#标签样式) | `SelectTagProps \| ((payload: { value: any; label: string; row?: object }) => SelectTagProps \| null \| undefined)` | - | - |
| disabled | 禁用选择器 | `boolean` | - | `false` |
| clearable | 悬停时显示清空按钮 | `boolean` | - | `false` |
| searchable | 开启搜索：`'inline'` 在输入框内直接输入，`'popover'` 在下拉顶部显示搜索栏；`true` 按全局的 [`searchMode`](../vc/README.md#搜索全局配置)，未配置时为 `'inline'` | `boolean \| 'inline' \| 'popover'` | - | `false` |
| virtualized | 只渲染下拉可视范围附近的选项，用于大量数据；见[大量数据](#大量数据) | `boolean` | - | `false` |
| searchPlaceholder | 搜索时的占位文字：内联搜索为下拉打开且未选中时输入框的占位，`popover` 为搜索栏的占位 | `string` | - | `''` |
| searchMatch | 搜索关键词的分隔符：`and` 分开的词都要命中，`or` 分开的组命中任一即可；未传时读全局配置，见[搜索规则](#搜索规则) | `{ and?: string \| string[]; or?: string \| string[] }` | - | `{ and: ' ', or: [',', '，'] }` |
| clearSearchOnSelect | 多选时选中或取消一项（含全选）后清空搜索词；`false` 时保留，可在同一批结果里继续选 | `boolean` | - | `true` |
| placeholder | 输入框占位文字，通过 attribute 传入；支持空字符串覆盖 | `string` | - | 当前语言的“请选择” |
| loadData | 搜索回调，须返回 Promise，由调用方更新 data；调用时机见[远程搜索](#远程搜索) | `(query: string, instance: ComponentInternalInstance) => Promise<unknown>` | - | - |
| label | 输入框前置文字；prepend 插槽优先。字符串按文本渲染，也可传渲染函数或 `{ type, value }`，见 [Customer](../customer/README.md) | `string \| number \| Function \| { type: string; value: any }` | - | - |
| emptyText | 没有选项（无数据、搜不到）时下拉里的内容，`empty` 插槽优先，未设置时取全局 [`renderEmpty`](../vc/README.md#空状态全局配置)；显式空字符串有效。字符串按文本渲染，也可传渲染函数或 `{ type, value }`，见 [Customer](../customer/README.md) | `string \| number \| Function \| { type: string; value: any }` | - | 无数据时为当前语言的“暂无数据”，搜不到时为“暂无匹配数据” |
| extra | 单选 label 为空或无法匹配时显示的文字 | `string` | - | `''` |
| plaintext | 只显示已选项的文字，不渲染输入框与下拉，没有样式、不能交互；见[只读文字](#只读文字) | `boolean` | - | `false` |
| formatter | 根据已选项的文字生成显示内容：单选输入框的文字（需返回字符串）与 `plaintext` 的文字（可返回 VNode） | `(labels: string[], value) => any` | - | 以 `, ` 连接，跳过空文字 |
| separator | 字符串模型拆分和多选连接的分隔符 | `string` | - | `','` |
| numeric | 把模型中的字符串转为数字（字符串模型、数组各项、单值）；字符串模型的输出仍为字符串 | `boolean` | - | `false` |
| nullValue | 清空时返回的值：值不是数组且为空时生效（数组值清空仍为 `[]`）；不设置时单选为 `undefined`，字符串多选为 `''` | `number \| string \| object` | - | `undefined` |
| id | 传给内部 Input 根节点的 id | `string` | - | - |
| trigger | 弹层触发方式 | `string` | `hover / strictHover / click / focus / custom` | `'click'` |
| tag | 触发容器标签 | `string` | - | `'div'` |
| placement | 弹层方向 | `string` | `top / top-left / top-right / bottom / bottom-left / bottom-right / left / left-top / left-bottom / right / right-top / right-bottom` | `'bottom-left'` |
| arrow | 显示弹层箭头 | `boolean` | - | `false` |
| autoWidth | true 按内容宽度；false 跟随触发器宽度 | `boolean` | - | `false` |
| portal | 下拉是否挂载到 body；`false` 时挂到组件根节点内，随所在容器滚动，超出容器的部分会被其 `overflow` 裁剪 | `boolean` | - | `true` |
| portalClass | 弹层附加 class | `string \| object \| unknown[]` | - | - |
| renderOption | 自定义整个选项，需自行绑定 store.click；`option` 插槽优先 | `(options: { row: any; store: any }) => VNodeChild` | - | - |
| renderOptionGroup | 自定义分组标题；`optionGroup` 插槽优先 | `(options: { row: any; store: { group: true } }) => VNodeChild` | - | - |
| renderLabel | 自定义下拉选项文字，不影响输入框与标签文字；`label` 插槽优先 | `(options: { row: any; store: any }) => VNodeChild` | - | - |

### 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | 用户选择、移除、清空或调用 add/remove 时更新模型 | `(value, labels)` | value 遵循模型类型；labels 始终为选中文字数组 |
| change | 与模型更新同时触发；外部修改 modelValue 不触发 | `(value, labels)` | 同上；单选 labels 也是数组 |
| clear | 点击可见的清空按钮时触发，先于模型更新 | - | - |
| visible-change | 点击触发器、点击外部、输入或按 Enter 改变弹层可见状态时触发；选中、清空、Esc、Tab 或调用方法引起的关闭不触发 | `(visible: boolean)` | 当前可见状态 |
| ready | 弹层创建完成 | - | - |
| close | 弹层关闭回调 | - | - |

### 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| prepend | 输入框前置内容，优先于 label 属性 | - |
| option | 整个选项，优先于 renderOption；自定义内容需绑定 store.click | `{ row, store: { checked, last, click } }` |
| optionGroup | 分组标题，优先于 renderOptionGroup | `{ row, store: { group: true } }` |
| label | 选项文字或分组标题，优先于 renderLabel | 选项：`{ row, store: { checked, last, click } }`；分组：`{ row, store: { group: true } }` |
| empty | 没有选项（无数据、搜不到）时的内容，优先于 emptyText；等待远程搜索的结果时不显示 | - |

插槽名为 `optionGroup`，在模板中使用 `#optionGroup`。默认插槽只在 data 为假值时执行，正常使用通过 data 提供选项；Option、OptionGroup 和 SelectAll 未从组件库公开入口导出。

### 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| add | 添加选项；单选替换并关闭，多选追加，不去重或校验 disabled | `value: string \| number` | `void` |
| remove | 移除已存在的选项；调用前确保值已选中 | `value: string \| number` | `void` |
| close | 关闭弹层 | - | `void` |
| toggle | 指定或切换弹层状态 | `visible?: boolean` | `void` |

### data 数据项

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| value | 唯一选项值或分组标识，必填；避免字符串和数字混用同一值 | `string \| number \| boolean` | - | - |
| label | 选项或分组文字；列表中缺省时显示 value，已选文字需提供 label | `string \| number` | - | - |
| disabled | 禁用选项；分组项不支持整体禁用 | `boolean` | - | `false` |
| filterable | 是否参与本地搜索过滤；false 时始终显示 | `boolean` | - | `true` |
| children | 非空时显示为分组，只渲染一层子选项；搜索时没有命中项的分组连同标题一起隐藏 | `object[]` | - | - |

### 当前行为说明

- 清空数组模型返回 `[]`；其它模型设置了 `nullValue` 时返回它，否则普通单选返回 `undefined`，字符串多选返回 `''`。`numeric` 配合字符串单选时输出字符串，清空返回 `''`。
- 当前不提供 `size`、`not-found`、`element-id` 属性；无匹配选项时列表为空。
- 内联搜索时输入框的值是搜索词，已选文字以占位文字的形式显示，不能被选中复制；需要可复制时使用 `searchable="popover"`。下拉关闭后焦点仍在输入框，但不显示光标。
- 内联搜索且下拉打开时，点击输入框只移动光标，不关闭下拉，这次点击照常冒泡到祖先节点；点击标签区（多选）、后缀图标、外部，按 Esc 或选中（单选）关闭。点击选项、标签与图标时焦点留在输入框。
- 输入框聚焦时按 Enter 会打开下拉并阻止默认行为，放在原生 `<form>` 里不会触发隐式提交。
- 方向键高亮只作用于默认渲染的选项；用 `option` 插槽或 `renderOption` 自定义整个选项时不参与。
- 默认占位符和全选按钮跟随 locale；searchPlaceholder、label、extra 和 data 文案由调用方提供。

### MSelect 属性

`MSelect` 是独立的移动端组件，见[移动端选择](#移动端选择)。支持下方 MSelectView 的全部属性（`allowDispatch` 除外），另有：

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| label | 条目标签 | `string \| number \| Function \| { type: string; value: any }` | - | - |
| labelWidth | 条目标签宽度，750 稿长度，传给 MListItem | `string \| number` | - | `''` |
| arrow | 条目箭头；禁用时不显示 | `boolean \| string` | - | `right` |
| disabled | 禁用，点击不打开 | `boolean` | - | `false` |
| plaintext | 只显示已选项的文字，不渲染 MListItem 与弹层，没有样式、不能交互；见[只读文字](#只读文字) | `boolean` | - | `false` |
| extra | `formatter` 返回空值时显示的文字，允许空字符串 | `string` | - | 当前语言的 `vc.Select.placeholder`；`plaintext` 时为 `''` |
| formatter | 根据选中项的文字生成显示内容 | `(labels: string[], value) => any` | - | 以 `, ` 连接，跳过空文字 |
| title | 弹层标题。字符串按文本渲染，也可传渲染函数或 `{ type, value }`，见 [Customer](../customer/README.md) | `string \| number \| Function \| { type: string; value: any }` | - | `''` |
| confirm | 由「确定」提交：`true` / `'top'` 为顶部的「取消 / 确定」，`'bottom'` 为底部的「清空 / 确定」按钮；多选为 `false` 时按 `'top'` | `boolean \| string` | `true`、`false`、`top`、`bottom` | `false` |
| cancelText | 顶部工具栏的取消文案，允许空字符串 | `string` | - | 当前语言的 `vc.Picker.cancelText` |
| okText | 确定按钮的文案，允许空字符串 | `string` | - | 当前语言的 `vc.Picker.okText` |

### MSelect 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | 提交后更新绑定值 | `(value, labels)` | 形状同桌面端；`labels` 为选中项的文字 |
| change | 提交时触发 | `(value, labels)` | 同上 |
| ok | 提交时触发（单选点选自动提交，或点「确定」） | `(value, labels)` | 同上 |
| cancel | 点「取消」，不提交 | - | - |
| select | 弹层内每次点选一项 | `{ row, value, selected }` | 见 MSelectView 事件 |
| clear | 弹层内点击「清空」 | - | - |
| visible-change | 弹层显示状态变化 | `(visible: boolean)` | - |
| close | 弹层关闭动画完成 | - | - |

### MSelect 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 自定义可点击的触发内容，替代 MListItem | `{ label: string[], value }`，选中项的文字与当前绑定值 |
| label | 自定义弹层中的选项文字，优先于 `renderLabel` | `{ label, row, index, selected }` |
| empty | 弹层中没有选项时的内容，优先于 `emptyText` | - |

### MSelect 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| open | 直接打开弹层 | MSelectView 的属性、`title`、`confirm`、`cancelText`、`okText`，以及 `onOk(value, labels)`、`onCancel()`、`onSelect(payload)`、`onClear()`、`onVisibleChange(visible)`、`onClose()` | Portal 实例，可 `await` 得到 `{ value, labels }`（同 `onOk`，取消时拒绝），可调用 `destroy()` |

兼容 `value` 作为初始值的别名，同时传入时以 `modelValue` 为准。`MSelect.View` 与 `MSelectView` 为同一组件。

### MSelectView 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| data | 选项，带 `children` 的项为分组；数据项另支持 `description`（文字下方的说明） | `SelectOption[]` | - | `[]` |
| modelValue | 同桌面端 | `string \| number \| boolean \| (string \| number \| boolean)[]` | - | `undefined` |
| max | `1` 单选；大于 `1` 多选，最多选 `max` 项，选满后未选中的项禁用；`0` 多选且不限数量 | `number` | `>= 0` | `1` |
| clearable | 有已选项时在列表上方显示「清空」，点击后提交空值（`nullValue`，数组值为 `[]`，字符串多选为 `''`） | `boolean` | - | `false` |
| searchable | 列表上方显示搜索框 | `boolean` | - | `false` |
| searchPlaceholder | 搜索框的占位文字 | `string` | - | `''` |
| searchMatch | 搜索关键词的分隔符，同 Select，未传时读全局配置 | `{ and?: string \| string[]; or?: string \| string[] }` | - | `{ and: ' ', or: [',', '，'] }` |
| loadData | 远程搜索回调，开启 `searchable` 时生效；由调用方更新 `data`，Promise 解析为数组时直接作为结果；时机见[移动端选择](#移动端选择) | `(keyword: string, instance: ComponentInternalInstance) => Promise<unknown>` | - | - |
| renderLabel | 自定义选项文字；`label` 插槽优先 | `(options: { label, row, index: number, selected: boolean }) => VNodeChild` | - | - |
| emptyText | 没有选项（无数据、搜不到）时的内容，同桌面端；`empty` 插槽优先 | `string \| number \| Function \| { type: string; value: any }` | - | 同桌面端 |
| virtualized | 只渲染列表可视范围附近的选项，用于大量数据；见[移动端选择](#移动端选择) | `boolean` | - | `false` |
| separator | 同桌面端 | `string` | - | `','` |
| numeric | 同桌面端 | `boolean` | - | `false` |
| nullValue | 同桌面端 | `number \| string \| object` | - | `undefined` |
| allowDispatch | 提交时通知所属表单项；MSelect 的弹层内为 `false` | `boolean` | - | `true` |

`renderLabel` 的 `index` 为选项在当前列表中的位置，不计分组标题。

### MSelectView 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | 每次点选后更新 | `(value, labels)` | 同桌面端 |
| change | 同 `update:modelValue` | `(value, labels)` | 同上 |
| select | 每次点选一项，在更新之后触发；单选点已选中的项也触发 | `{ row, value, selected }` | `selected` 为点选后该项是否选中 |
| clear | 点击「清空」，先于提交空值 | - | - |

### MSelectView 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| label | 自定义选项文字 | `{ label, row, index, selected }` |
| empty | 没有选项时的内容，优先于 `emptyText` | - |

### MSelectView 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| clear | 清空，同点击「清空」 | - | `void` |
| scrollIntoSelected | 把第一个已选项滚到列表中间 | - | `void` |
| getLabels | 当前选中项的文字，与选中值一一对应 | - | `string[]` |

### MSelectView 主题

列表高度可通过 `--vc-select-view-height` 覆盖（默认 768，750 稿）。颜色使用以下组件变量，并回退到同名全局变量：

| 变量 | 用途 |
| --- | --- |
| `--vc-select-view-color-dark-lighter` | 选项文字 |
| `--vc-select-view-color-dark-extralight` | 分组标题、说明文字、无结果提示 |
| `--vc-select-summary-color-dark-extralight` | 多选汇总栏的已选数量与「清空」 |
| `--vc-select-view-color-primary` | 选中项与搜索命中的文字 |
| `--vc-select-view-foreground-color-inactive` | 禁用及选满后不可选的选项 |
| `--vc-select-view-background-color-light` | 选项按下时的背景 |
| `--vc-select-view-background-color-lightest` | 视图与分组标题的背景 |
