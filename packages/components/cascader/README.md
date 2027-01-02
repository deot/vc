## 级联选择器（Cascader）

逐级查看树形数据，并选择一条层级路径。移动端使用独立的 `MCascader`，见[移动端](#移动端)。

### 何时使用

适合省市区、组织层级或分类等具有明确父子关系的数据。每个节点使用 `value`、`label`，子节点放在 `children` 中。

### 基础用法

`trigger` 控制浮层的打开方式，默认点击打开；子列始终在鼠标移入选项时展开，点击叶子节点才提交完整路径。只展开父节点后关闭，不会提交临时路径。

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
	<div class="cascader-demo">
		<div v-for="trigger in ['click', 'hover']" :key="trigger" class="cascader-demo__item">
			<p class="cascader-demo__result">{{ trigger === 'click' ? '点击打开浮层' : '悬停打开浮层' }}</p>
			<Cascader v-model="values[trigger]" :data="data" :trigger="trigger" />
			<p class="cascader-demo__result">已提交路径：{{ values[trigger] }}</p>
		</div>
	</div>
</template>

<script setup>
import { reactive } from 'vue';
import { Cascader } from '@deot/vc';

const data = [
	{ value: 'group-a', label: '分组 A', children: [
		{ value: 'item-a-1', label: '条目 A-1' },
		{ value: 'item-a-2', label: '条目 A-2' }
	] },
	{ value: 'group-b', label: '分组 B', children: [
		{ value: 'item-b-1', label: '条目 B-1' },
		{ value: 'item-b-2', label: '条目 B-2' }
	] }
];
const values = reactive({ click: [], hover: [] });
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-wrap: wrap;
	gap: 16px;
}

.cascader-demo__item {
	display: flex;
	flex-direction: column;
	gap: 8px;
	width: 280px;
	max-width: 100%;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 默认值、清空与禁用

用数组保存完整路径。`clearable` 默认关闭，启用后鼠标移入输入框显示清除按钮；点击清除按钮先触发 `clear`，清空也触发 `change`。`disabled` 阻止打开和清空。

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
	<div class="cascader-demo">
		<Cascader v-model="value" :data="data" :disabled="isDisabled" clearable @clear="handleClear" />
		<Checkbox v-model="isDisabled">禁用选择器</Checkbox>
		<p class="cascader-demo__result">当前路径：{{ value }}；{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader, Checkbox } from '@deot/vc';

const data = [
	{ value: 'group-a', label: '分组 A', children: [
		{ value: 'item-a-1', label: '条目 A-1' },
		{ value: 'item-a-2', label: '条目 A-2' }
	] },
	{ value: 'group-b', label: '分组 B', children: [
		{ value: 'item-b-1', label: '条目 B-1' },
		{ value: 'item-b-2', label: '条目 B-2' }
	] }
];
const value = ref(['group-a', 'item-a-1']);
const isDisabled = ref(false);
const status = ref('等待操作');

const handleClear = () => {
	status.value = '触发 clear';
};
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 320px;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 自定义显示

`formatter` 接收路径上的文本数组，默认使用 ` / ` 连接。返回空值时显示 `extra`；`extra` 是输入框内容，`placeholder` 是内容为空时的占位提示。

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
	<div class="cascader-demo">
		<Cascader v-model="value" :data="data" :formatter="formatter" placeholder="选择条目" clearable />
		<p class="cascader-demo__result">只显示最后一级文本，提交值仍是完整路径：{{ value }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader } from '@deot/vc';

const data = [
	{ value: 'group-a', label: '分组 A', children: [
		{ value: 'item-a-1', label: '条目 A-1' },
		{ value: 'item-a-2', label: '条目 A-2' }
	] },
	{ value: 'group-b', label: '分组 B', children: [
		{ value: 'item-b-1', label: '条目 B-1' },
		{ value: 'item-b-2', label: '条目 B-2' }
	] }
];
const value = ref(['group-b', 'item-b-2']);
const formatter = labels => labels[labels.length - 1];
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 320px;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 展开方向

`expandDirection` 控制下一级出现在哪一侧：

- 默认 `right`：向右展开。右侧放不下时浮层整体左移，贴住视口右边；指针在浮层内时，收起列不会让浮层平移，空出的部分由浮层底色占满，指针移出后浮层收回。
- `left`：向左展开。第一列贴着触发区，下一级出现在左侧，浮层与触发区右对齐（`placement` 的左右对齐互换）。此时 ← 进入下一级，→ 回到上一级。
- `auto`：每次打开时判断。右侧放得下（第一列宽度 × 数据层级）就向右；放不下时朝空间更大的一侧展开。有 `loadData` 时层级未知，直接朝空间更大的一侧。

适合放在页面右侧的触发区：向左展开时，增删列都发生在远离触发区的一端，已有的列不移动。下例三个触发区靠右排列，可对比三种取值。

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
	<div class="cascader-demo">
		<div v-for="direction in ['right', 'left', 'auto']" :key="direction" class="cascader-demo__item">
			<span>{{ direction }}</span>
			<Cascader v-model="values[direction]" :data="data" :expand-direction="direction" class="cascader-demo__trigger" />
		</div>
	</div>
</template>

<script setup>
import { reactive } from 'vue';
import { Cascader } from '@deot/vc';

const make = (prefix, level) => Array.from({ length: 4 }, (_, index) => {
	const value = `${prefix}-${index + 1}`;
	const label = `第 ${level} 级 ${index + 1}`;
	return level === 3 ? { value, label } : { value, label, children: make(value, level + 1) };
});
const data = make('node', 1);
const values = reactive({ right: [], left: [], auto: [] });
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	gap: 16px;
}

.cascader-demo__item {
	display: flex;
	align-items: center;
	gap: 8px;
	width: 220px;
}

.cascader-demo__trigger {
	flex: 1;
}
</style>
```
:::

### 选择任意一级

开启 `changeOnSelect` 后，点击任意一级都会提交当前路径并关闭浮层。鼠标移入仍只展开或高亮，不会触发 `change`。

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
	<div class="cascader-demo">
		<Cascader v-model="value" :data="data" change-on-select @change="handleChange" />
		<p class="cascader-demo__result">已提交路径：{{ value }}</p>
		<p class="cascader-demo__result">已提交文本：{{ labels.join(' / ') || '尚未选择' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader } from '@deot/vc';

const data = [
	{ value: 'group-a', label: '分组 A', children: [
		{ value: 'item-a-1', label: '条目 A-1' },
		{ value: 'item-a-2', label: '条目 A-2' }
	] },
	{ value: 'group-b', label: '分组 B', children: [
		{ value: 'item-b-1', label: '条目 B-1' },
		{ value: 'item-b-2', label: '条目 B-2' }
	] }
];
const value = ref([]);
const labels = ref([]);

const handleChange = (nextValue, nextLabels) => {
	labels.value = nextLabels;
};
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 320px;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 只提交最后一级

`checkStrategy` 决定 `v-model` 回填路径上的哪些节点，与 TreeSelect 的 [checkStrategy](../tree/README.md#勾选筛选与自定义标签) 同义（把选中的路径看成一串选中的节点）：

- 默认 `all`：回填全部选中节点，即完整路径。
- `child`：只回填最深的选中节点。开启 `changeOnSelect` 时回填所点的那一级，不一定是叶子。

`child` 时，输入的值按 `value ===` 在 `data` 中深度优先查找，找到第一个匹配的节点后还原路径并回显；值在不同分支重复时，保留当前选中的分支。传数组时取最后一项，字符串不按 `separator` 拆分；`data` 的 value 是数字、输入却是字符串（如来自 URL）时开启 `numeric`。输出的形状跟随当前 `v-model`：是数组时输出 `[最后一级]`、清空为 `[]`；否则输出最后一级的值、清空为 `nullValue`。`change` 的第二个参数和 `formatter` 收到的仍是完整路径的文本。`data` 晚于值到达时会重新查找；配合 `loadData` 时，尚未加载的节点找不到，回显为空。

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
	<div class="cascader-demo">
		<Cascader v-model="value" :data="data" check-strategy="child" clearable @change="handleChange" />
		<p class="cascader-demo__result">已提交值：{{ value }}</p>
		<p class="cascader-demo__result">已提交文本：{{ labels.join(' / ') || '尚未选择' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader } from '@deot/vc';

const data = [
	{ value: 'group-a', label: '分组 A', children: [
		{ value: 'item-a-1', label: '条目 A-1' },
		{ value: 'item-a-2', label: '条目 A-2' }
	] },
	{ value: 'group-b', label: '分组 B', children: [
		{ value: 'item-b-1', label: '条目 B-1' },
		{ value: 'item-b-2', label: '条目 B-2' }
	] }
];
const value = ref('item-b-1');
const labels = ref([]);

const handleChange = (nextValue, nextLabels) => {
	labels.value = nextLabels;
};
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 320px;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 字符串路径

非数组的 `v-model` 按 `separator` 拆成路径，提交时再用它连接。`data` 的 value 是数字、路径却是字符串时开启 `numeric`。`nullValue` 指定清空后返回的值（数组值清空仍为 `[]`）。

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
	<div class="cascader-demo">
		<Cascader v-model="textValue" :data="data" separator="/" :null-value="null" clearable />
		<Cascader v-model="numberValue" :data="numberData" numeric clearable />
		<p class="cascader-demo__result">separator：{{ JSON.stringify(textValue) }}；numeric：{{ JSON.stringify(numberValue) }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader } from '@deot/vc';

const data = [
	{ value: 'group-a', label: '分组 A', children: [
		{ value: 'item-a-1', label: '条目 A-1' },
		{ value: 'item-a-2', label: '条目 A-2' }
	] },
	{ value: 'group-b', label: '分组 B', children: [
		{ value: 'item-b-1', label: '条目 B-1' }
	] }
];
const numberData = [
	{ value: 1, label: '分组一', children: [{ value: 11, label: '条目 1-1' }, { value: 12, label: '条目 1-2' }] },
	{ value: 2, label: '分组二', children: [{ value: 21, label: '条目 2-1' }] }
];
const textValue = ref('group-a/item-a-2');
const numberValue = ref('1,12');
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 320px;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 搜索

`searchable` 开启搜索，取值与 [Select](../select/README.md#搜索方式与键盘) 相同：默认在输入框内直接输入，已选路径以占位文字的形式保留；`searchable="popover"` 改为在浮层顶部显示搜索栏；只写 `searchable` 时的方式可用全局的 [`searchMode`](../vc/README.md#搜索全局配置) 修改。使用默认插槽替换输入框后没有内联的输入位置，这时两种取值都使用浮层搜索栏。

输入关键词后，浮层从级联列换成扁平的路径列表：路径上任意一级的文字命中即列出，关键词可以分别落在不同层级；关键词的分隔规则由 `searchMatch` 设置，见 [Select 搜索规则](../select/README.md#搜索规则)，未传时读全局配置（`Cascader.searchMatch` → `searchMatch`，MCascader 相同）。默认只列出末级节点，`changeOnSelect` 时任意一级都可选。点击结果会写入整条路径、提交并关闭；没有匹配时显示 `vc.Cascader.noMatch`；`data` 为空时显示 `vc.Cascader.emptyText`（MCascader 相同）；两处内容都可用 `emptyText`、`empty` 插槽替换。关闭浮层会清空搜索词。

搜索只在已有的 `data` 内进行，不发起请求：`loadData` 仍然只用于加载子节点，尚未加载的节点搜不到，待加载子节点的节点也不会作为结果。

输入框聚焦时按 Enter 打开浮层，Esc 关闭，Tab 关闭并移到下一个可聚焦元素。浮层打开后：

| 浮层内容 | 按键 |
| --- | --- |
| 级联列 | ↑ / ↓ 在当前列内移动，← / → 回到父级或进入子级（搜索词为空时），Enter 等同点击当前项 |
| 搜索结果 | ↑ / ↓ 移动高亮，Enter 选中高亮的路径 |

下例第二个使用 `searchable="popover"`，并让空格也表示任一命中。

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
	<div class="cascader-demo">
		<Cascader v-model="path" :data="options" searchable clearable search-placeholder="输入分组或条目名称" />
		<Cascader
			v-model="orPath"
			:data="options"
			:search-match="{ or: [' ', ',', '，'] }"
			searchable="popover"
			search-placeholder="空格也是任一命中"
		/>
		<p class="cascader-demo__result">已提交路径：{{ path.length ? path.join(' / ') : '无' }}；{{ orPath.join(' / ') || '无' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader } from '@deot/vc';

const path = ref([]);
const orPath = ref([]);
const options = ['A', 'B'].map(group => ({
	value: `group-${group}`,
	label: `分组 ${group}`,
	children: [1, 2].map(index => ({
		value: `group-${group}-${index}`,
		label: `子分组 ${group}${index}`,
		children: [1, 2, 3].map(item => ({
			value: `item-${group}-${index}-${item}`,
			label: `条目 ${group}${index}-${item}`
		}))
	}))
}));
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 360px);
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 异步加载子节点

给待加载节点设置 `children: []`，并传入 `loadData`。鼠标移入该节点时显示加载状态，回调收到 `{ row, values, labels }`：`row` 为该节点（`data` 中的原对象），`values`、`labels` 为从根到它的各级值与文字；返回子节点数组（或解析为数组的 Promise）。组件会将返回结果插入原节点的 `children`，所以数据源需允许修改；已加载的非空子节点不会重复请求。

示例只设置一个待加载父节点，使用本地延时模拟加载。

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
	<div class="cascader-demo">
		<Cascader v-model="value" :data="data" :load-data="loadData" />
		<p class="cascader-demo__result">加载次数：{{ loadCount }}；当前路径：{{ value }}</p>
		<p class="cascader-demo__result">打开后将鼠标移到“分组 A”，等待子节点出现再选择。</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader } from '@deot/vc';

const value = ref([]);
const data = ref([{ value: 'group-a', label: '分组 A', children: [] }]);
const loadCount = ref(0);

// row 为待加载的节点，values / labels 为从根到它的路径
const loadData = ({ row }) => {
	loadCount.value++;
	return new Promise(resolve => setTimeout(() => resolve([
		{ value: `${row.value}-1`, label: `${row.label} 的条目 1` },
		{ value: `${row.value}-2`, label: `${row.label} 的条目 2` }
	]), 600));
};
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 320px;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 自定义触发区

默认插槽替换整个输入框，可读取 `label`、`value`、`active`。默认模式下，`value` 包含正在浏览的临时路径，`label` 对应已提交路径；以外部 `v-model` 判断提交结果。替换输入框后，内置清除按钮也随之移除。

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
	<div class="cascader-demo">
		<Cascader v-model="value" :data="data">
			<template #default="{ label, active }">
				<Button>{{ label.join(' / ') || '选择条目' }}{{ active ? '（展开中）' : '' }}</Button>
			</template>
		</Cascader>
		<p class="cascader-demo__result">已提交路径：{{ value }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Cascader } from '@deot/vc';

const data = [
	{ value: 'group-a', label: '分组 A', children: [
		{ value: 'item-a-1', label: '条目 A-1' },
		{ value: 'item-a-2', label: '条目 A-2' }
	] },
	{ value: 'group-b', label: '分组 B', children: [
		{ value: 'item-b-1', label: '条目 B-1' },
		{ value: 'item-b-2', label: '条目 B-2' }
	] }
];
const value = ref([]);
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
	max-width: 320px;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 浮层位置与挂载

`placement` 设置浮层位置，`arrow` 显示箭头，`autoWidth` 为 `false` 时浮层与触发区同宽；`tag` 设置触发区根元素，`id` 传给默认输入框的根节点。浮层初始化完成时触发 `ready`，关闭动画完成后触发 `close`。

`portal` 默认将浮层挂到 `body`；`false` 将其挂到组件根节点内，会受祖先 `overflow` 裁剪。取消勾选后可观察局部滚动容器中的裁剪效果。更多滚动场景见 [完整示例](./examples/portal.vue)。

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
	<div class="cascader-demo">
		<Cascader
			id="cascader-demo-target"
			v-model="topValue"
			:data="data"
			:auto-width="false"
			placement="top-left"
			tag="section"
			arrow
			@ready="handleReady"
			@close="handleClose"
		/>
		<Checkbox v-model="isPortal">挂载到 body（切换前关闭浮层）</Checkbox>
		<div class="cascader-demo__scroll">
			<div class="cascader-demo__content">
				<Cascader v-model="value" :data="data" :portal="isPortal" />
			</div>
		</div>
		<p class="cascader-demo__result">当前路径：{{ topValue }} {{ value }}；{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader, Checkbox } from '@deot/vc';

const data = [
	{ value: 'group-a', label: '分组 A', children: [
		{ value: 'item-a-1', label: '条目 A-1' },
		{ value: 'item-a-2', label: '条目 A-2' }
	] },
	{ value: 'group-b', label: '分组 B', children: [
		{ value: 'item-b-1', label: '条目 B-1' },
		{ value: 'item-b-2', label: '条目 B-2' }
	] }
];
const topValue = ref([]);
const value = ref([]);
const isPortal = ref(true);
const status = ref('等待操作');

const handleReady = () => {
	status.value = '触发 ready';
};

const handleClose = () => {
	status.value = '触发 close';
};
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 16px;
	max-width: 320px;
}

.cascader-demo__scroll {
	height: 160px;
	overflow: auto;
	border: 1px solid var(--vc-color-light-deeper);
}

.cascader-demo__content {
	height: 400px;
	padding: 24px 12px;
}

.cascader-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 大量数据

`virtualized` 开启后每一列与搜索结果都只渲染可视范围附近的项（基于 [RecycleList](../recycle-list/README.md)），列中项数很多时打开、展开下一级与搜索不再随数量变慢。由于只渲染了部分项，列宽无法随文字撑开，改为固定宽度（`--vc-cascader-column-width`，默认 `160px`），超出的文字显示省略号，悬停显示完整文字。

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
	<div class="cascader-demo">
		<Cascader v-model="value" :data="options" virtualized searchable clearable />
		<p class="cascader-demo__result">当前值：{{ value }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Cascader } from '@deot/vc';

const options = Array.from({ length: 5000 }, (_, index) => ({
	value: `${index + 1}`,
	label: `分组 ${index + 1}`,
	children: Array.from({ length: 10 }, (__, child) => ({
		value: `${index + 1}-${child + 1}`,
		label: `条目 ${index + 1}-${child + 1}`
	}))
}));
const value = ref(['2500', '2500-3']);
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: min(100%, 320px);
}

.cascader-demo__result {
	margin: 0;
}
</style>
```
:::

### 只读文字

`plaintext` 时只按 `value` 在 `data` 中查出路径文字并显示，不渲染输入框与浮层：输出一个没有样式的 `<span class="vc-cascader-plaintext">`，不能交互，`class`、`style` 等 attribute 落在它上面。优先于 `disabled`。

- 文字经 `formatter(labels)` 生成，默认以 ` / ` 连接，可返回 VNode；`checkStrategy: 'child'` 的单值同样显示完整路径。
- 没有值或查不到时显示 `extra`，未传时为空，不显示占位文字。
- 不会调用 `loadData`：按需加载的子节点需要已在 `data` 中。
- `MCascader` 同样支持，输出 `<span class="vcm-cascader-plaintext">`。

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
	<div class="cascader-demo">
		<div>完整路径：<Cascader :model-value="['a', 'a-1', 'a-1-2']" :data="options" plaintext /></div>
		<div>最后一级：<Cascader model-value="b-1" :data="options" check-strategy="child" plaintext /></div>
		<div>空值：<Cascader :data="options" extra="-" plaintext /></div>
	</div>
</template>

<script setup>
import { Cascader } from '@deot/vc';

const options = [
	{
		value: 'a',
		label: '分组 A',
		children: [
			{ value: 'a-1', label: '条目 A-1', children: [{ value: 'a-1-2', label: '细项 A-1-2' }] }
		]
	},
	{ value: 'b', label: '分组 B', children: [{ value: 'b-1', label: '条目 B-1' }] }
];
</script>

<style scoped>
.cascader-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}
</style>
```
:::

## 移动端

`MCascader` 是独立的移动端组件，`MCascaderView` 是它弹层里的内容，也可以直接放在页面中。`v-model` 的形状与转换规则（`checkStrategy`、`separator`、`numeric`、`nullValue`）、`loadData`、搜索规则与桌面端相同；尺寸按 750 稿设计，写为 `calc(var(--vc-rem) * n)`，随 `--vc-rem` 缩放，底栏切换 `rem` 可查看不同屏宽下的效果。

### 移动端选择

`MCascader` 默认渲染 MListItem（`label`、`labelWidth`、`arrow` 传给它），点击后从底部弹出。弹层上方的标签切换层级，待选的一级显示「请选择」，下方是选项列表，选中项为主色并打勾。默认插槽替换整个触发区，参数为 `{ label, value }`。

- 默认选到最后一级即提交并关闭，标题栏右侧有关闭按钮。
- `confirm`：选到最后一级不自动关闭，由「确定」提交；路径还没到最后一级时「确定」置灰。`true` / `'top'` 为顶部的「取消 / 确定」工具栏（文案由 `cancelText`、`okText` 设置），`'bottom'` 为底部的「确定」大按钮。提交时触发 `ok`，点「取消」触发 `cancel`。
- `changeOnSelect`：可以停在任意一级，同样显示工具栏，点「确定」提交当前路径；选到最后一级时，没开 `confirm` 仍自动提交并关闭。
- `clearable`：有选中路径时，层级标签栏右端显示「清空」（触发 `clear`）。没开 `confirm` 时清空即提交空值并关闭；开了 `confirm` 时只清空弹层内的路径，由「确定」提交空值。
- `searchable`：列表上方显示搜索框，规则同桌面端：按整条路径匹配，只列出最后一级，开启 `changeOnSelect` 时任意一级都可选。
- 节点的 `disabled: true` 置灰且不可点。
- 切换层级时该级的选中项滚到列表中间；搜索词变化后结果列表回到顶部。
- `virtualized`：每一级与搜索结果只渲染可视范围附近的项（基于 [MRecycleList](../recycle-list/README.md)），列宽不受影响。默认不开启。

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
	<div class="m-cascader-demo">
		<MCascader
			v-model="value"
			:data="data"
			label="选择条目"
			label-width="160"
			title="选择条目"
			@visible-change="handleVisibleChange"
		/>
		<MCascader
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
		<MCascader
			v-model="anyLevel"
			:data="data"
			label="任意一级"
			label-width="160"
			confirm="bottom"
			change-on-select
			searchable
			clearable
			@clear="handleClear"
		/>
		<MCascader v-model="custom" :data="data" title="选择条目">
			<template #default="{ label }">
				<div class="m-cascader-demo__trigger">{{ label.length ? label.join(' / ') : '自定义触发区，点击选择' }}</div>
			</template>
		</MCascader>
		<p class="m-cascader-demo__result">value：{{ value }}；confirmed：{{ confirmed }}；anyLevel：{{ anyLevel }}</p>
		<p class="m-cascader-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MCascader } from '@deot/vc';

const data = [
	{ value: 'a', label: '分组 A', children: [
		{ value: 'a-1', label: '条目 A-1', children: [
			{ value: 'a-1-1', label: '细项 A-1-1' },
			{ value: 'a-1-2', label: '细项 A-1-2', disabled: true }
		] },
		{ value: 'a-2', label: '条目 A-2' }
	] },
	{ value: 'b', label: '分组 B', children: [
		{ value: 'b-1', label: '条目 B-1' },
		{ value: 'b-2', label: '条目 B-2' }
	] }
];
const value = ref([]);
const confirmed = ref([]);
const anyLevel = ref([]);
const custom = ref([]);
const status = ref('等待操作');

const handleVisibleChange = (visible) => {
	status.value = `visible-change：${visible}`;
};

const handleOk = (nextValue, labels) => {
	status.value = `ok：${labels.join(' / ')}`;
};

const handleCancel = () => {
	status.value = '触发 cancel';
};

const handleClear = () => {
	status.value = '触发 clear';
};
</script>

<style scoped>
.m-cascader-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 16);
}

.m-cascader-demo__trigger {
	padding: calc(var(--vc-rem) * 24) calc(var(--vc-rem) * 32);
	color: var(--vc-color-primary);
}

.m-cascader-demo__result {
	margin: 0;
	padding-inline: calc(var(--vc-rem) * 32);
	overflow-wrap: anywhere;
}
</style>
```
:::

### 移动端内嵌视图与直接调用

`MCascaderView` 是弹层里的内容，也可以直接放在页面中，提交规则同上：选到最后一级（或开启 `changeOnSelect` 时任意一级）才更新 `v-model`，每次点选都触发 `select`，点「清空」触发 `clear`。`loadData` 与桌面端相同，点击待加载的节点时该行显示加载图标。`renderLabel`（或 `label` 插槽）自定义选项内容；下例的值是按 `separator` 连接的字符串，清空返回 `nullValue`。

`MCascader.open(options)` 直接打开弹层，通过 `onOk(value, labels)` 接收结果；返回的 Portal 实例可以 `await`：确定后（关闭动画结束时）得到 `onOk` 的参数组成的对象 `{ value, labels }`，取消、点遮罩等没有确定就关闭时拒绝（只用回调时不会产生未处理的拒绝）；也可调用 `destroy()`。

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
	<div class="m-cascader-demo">
		<MCascaderView
			v-model="value"
			:data="data"
			:load-data="loadData"
			:render-label="renderLabel"
			:null-value="null"
			separator="/"
			clearable
			@select="handleSelect"
			@clear="handleClear"
		/>
		<p class="m-cascader-demo__result">{{ JSON.stringify(value) }} {{ selected }}</p>
		<div class="m-cascader-demo__actions">
			<MButton type="primary" @click="handleOpen">MCascader.open 直接调用</MButton>
		</div>
		<p class="m-cascader-demo__result">open：{{ opened }}</p>
	</div>
</template>

<script setup>
import { h, ref } from 'vue';
import { MButton, MCascader, MCascaderView } from '@deot/vc';

const data = ref([
	{ value: 'x', label: '分组 X', children: [] },
	{ value: 'y', label: '分组 Y', children: [] }
]);
const numberData = [
	{ value: 1, label: '分组一', children: [{ value: 11, label: '条目 1-1' }, { value: 12, label: '条目 1-2' }] },
	{ value: 2, label: '分组二', children: [{ value: 21, label: '条目 2-1' }] }
];
const value = ref('');
const selected = ref('');
const opened = ref('1,11');

// row 为待加载的节点，values / labels 为从根到它的路径
const loadData = ({ row }) => new Promise(resolve => setTimeout(() => resolve([
	{ value: `${row.value}-1`, label: `${row.label}-1` },
	{ value: `${row.value}-2`, label: `${row.label}-2` }
]), 600));

const renderLabel = ({ label, selected: isSelected }) => h('span', isSelected ? `${label}（当前）` : label);

const handleSelect = ({ labels, leaf }) => {
	selected.value = `${labels.join(' / ')}${leaf ? '' : '…'}`;
};

const handleClear = () => {
	selected.value = '已清空';
};

const handleOpen = async () => {
	try {
		const result = await MCascader.open({
			value: opened.value,
			data: numberData,
			title: '直接调用',
			numeric: true,
			searchable: true,
			searchMatch: { or: [' ', ',', '，'] }
		});
		opened.value = result.value;
	} catch {
		selected.value = '已取消';
	}
};
</script>

<style scoped>
.m-cascader-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 32);
}

.m-cascader-demo__actions {
	display: flex;
	padding-inline: calc(var(--vc-rem) * 32);
}

.m-cascader-demo__result {
	margin: 0;
	padding-inline: calc(var(--vc-rem) * 32);
	overflow-wrap: anywhere;
}
</style>
```
:::

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，组件级覆盖使用 `--vc-cascader-column-<参数>`、`--vc-cascader-<参数>`，移动端视图使用 `--vc-cascader-view-<参数>`；搜索结果、搜索命中的文字与空状态使用 `--vc-select-paths-<参数>`、`--vc-select-highlight-<参数>`、`--vc-select-empty-<参数>`。局部参数仅提供组件级入口；表中括号标明对应命名空间。

内嵌或复用的 [spin](../spin/README.md#主题与局部覆盖)、[input](../input/README.md#主题与局部覆盖)、[popover](../popover/README.md#主题与局部覆盖)，以及移动端的 [tabs](../tabs/README.md#主题与局部覆盖)、[popup](../popup/README.md#主题与局部覆盖)、[picker](../picker/README.md#主题与局部覆盖)（工具栏） 使用各自的主题入口。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-dark-lighter | 级联选项文字（cascader-column）；搜索结果文字（select-paths）；移动端选项与已选层级的标签（cascader-view） | 亮色：`#515151`；暗色：`#D9D9D9` |
| color-dark-extralight | 输入区附加图标（cascader）；`disabled` 选项文字（cascader-column）；搜索结果的禁用文字（select-paths）；无数据与无搜索结果的提示（select-empty） | 亮色：`#909399`；暗色：`#B9B9B9` |
| color-neutral-light | 级联列分隔线（cascader-column） | 亮色：`#EDEFF1`；暗色：`#3B4354` |
| color-primary | 选中选项文字（cascader-column）；搜索结果中当前路径的文字（cascader）；搜索命中的文字（select-highlight） | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-neutral-deep | 选项悬停（10%）及当前浏览选项（16%）的底色（cascader-column）；搜索结果高亮的底色（10%，select-paths） | `#86909C` |
| color-dark-extralight | 移动端待选一级的标签、「清空」、无数据与无搜索结果的提示（cascader-view） | 亮色：`#909399`；暗色：`#B9B9B9` |
| color-primary | 移动端选中项、标签下划线、搜索命中的文字（cascader-view） | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| foreground-color-inactive | 移动端禁用项（cascader-view） | 亮色：`#C0C4CC`；暗色：`#737D8C` |
| background-color-light | 移动端选项按下时的背景（cascader-view） | 亮色：`#F7F8FA`；暗色：`#2D3444` |
| background-color-lightest | 移动端视图背景（cascader-view） | 亮色：`#FFFFFF`；暗色：`#252B3A` |

### 局部

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| width | `virtualized` 时的列宽（cascader-column） | `160px` |
| height | 移动端选项列表的高度（cascader-view）；搜索结果铺满标签栏与列表的区域，键入搜索时视图高度不变 | 750 稿 768（375 宽下 384px） |

## API

### 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| data | 树形数据；节点包含 `value`、`label`、可选 `children` | `CascaderOption[]` | - | `[]` |
| modelValue | 选择路径，推荐用数组；也接收标量或由 `separator` 分隔的字符串。`checkStrategy: 'child'` 时为最后一级的值，或只含它的数组 | `string \| number \| (string \| number)[]` | - | `undefined` |
| formatter | 根据路径文本生成输入框内容（需返回字符串）与 `plaintext` 的文字（可返回 VNode） | `(labels: string[]) => any` | - | `labels => labels.join(' / ')` |
| changeOnSelect | 点击任意一级即提交并关闭；否则只提交叶子节点 | `boolean` | - | `false` |
| checkStrategy | `v-model` 回填完整路径还是只回填最后一级；见[只提交最后一级](#只提交最后一级) | `string` | `all`、`child` | `'all'` |
| searchable | 开启搜索：`'inline'` 在输入框内直接输入，`'popover'` 在浮层顶部显示搜索栏，`true` 按全局的 [`searchMode`](../vc/README.md#搜索全局配置)，未配置时为 `'inline'`；见[搜索](#搜索) | `boolean \| 'inline' \| 'popover'` | - | `false` |
| searchPlaceholder | 搜索时的占位文字：内联搜索为浮层打开且未选中时输入框的占位，`popover` 为搜索栏的占位 | `string` | - | `''` |
| searchMatch | 搜索关键词的分隔符：`and` 分开的词都要命中，`or` 分开的组命中任一即可；未传时读全局配置，见[搜索](#搜索) | `{ and?: string \| string[]; or?: string \| string[] }` | - | `{ and: ' ', or: [',', '，'] }` |
| emptyText | 没有内容（无数据、搜不到）时浮层中的内容，`empty` 插槽优先，未设置时取全局 [`renderEmpty`](../vc/README.md#空状态全局配置) | `string \| number \| Function \| { type: string; value: any }` | - | 当前语言的“暂无数据” / “暂无匹配数据” |
| disabled | 禁止打开和清空 | `boolean` | - | `false` |
| plaintext | 只显示路径文字，不渲染输入框与浮层，没有样式、不能交互；见[只读文字](#只读文字) | `boolean` | - | `false` |
| clearable | 移入输入框时显示清除按钮 | `boolean` | - | `false` |
| placeholder | 透传给默认输入框的占位文本，支持显式空字符串覆盖 | `string` | - | 当前语言的 `vc.Cascader.placeholder`，中文为 `请选择` |
| extra | `formatter` 返回空值时展示的输入框内容 | `string` | - | `''` |
| id | 默认 Input 根节点的 id，替换触发区后不使用 | `string` | - | - |
| virtualized | 每一列与搜索结果只渲染可视范围附近的项，列宽固定；见[大量数据](#大量数据) | `boolean` | - | `false` |
| loadData | 为 `children: []` 的节点加载子节点；`row` 为该节点，`values` / `labels` 为从根到它的各级值与文字；会修改原数据，不参与搜索 | `({ row, values, labels }) => CascaderOption[] \| Promise<CascaderOption[]>` | - | - |
| trigger | 浮层打开方式；子列始终由鼠标移入展开 | `string` | `click`、`hover`、`strictHover`、`focus`、`custom` | `click` |
| tag | 触发区根元素类型；`focus` 时需让根元素可聚焦 | `string` | - | `div` |
| placement | 浮层位置 | `string` | `top`、`top-left`、`top-right`、`bottom`、`bottom-left`、`bottom-right`、`left`、`left-top`、`left-bottom`、`right`、`right-top`、`right-bottom` | `bottom-left` |
| arrow | 显示浮层箭头 | `boolean` | - | `false` |
| autoWidth | 浮层根据内容宽度布局；`false` 时使用触发区宽度 | `boolean` | - | `true` |
| expandDirection | 展开方向；见[展开方向](#展开方向) | `string` | `right`、`left`、`auto` | `right` |
| portal | 将浮层挂到 body；`false` 时挂到组件根节点内 | `boolean` | - | `true` |
| portalClass | 浮层附加 class | `string \| object \| unknown[]` | - | - |
| separator | 字符串路径解析与输出的分隔符 | `string` | - | `','` |
| nullValue | 清空时返回的值：值不是数组时生效（数组值清空仍为 `[]`）；不设置时字符串值为 `''`，`checkStrategy: 'child'` 的标量值为 `undefined` | `number \| string \| object` | - | `undefined` |
| numeric | 把输入中的字符串转为数字（字符串路径、数组各项、`child` 的单值）；value 按 `===` 比较，数字 `data` 配字符串输入时需开启；`all` 时字符串路径的输出仍为字符串，`child` 输出匹配到的数字 | `boolean` | - | `false` |

### 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | 提交选择或清空，用于 `v-model` | `(value, labels)` | 数组输入返回路径数组；非数组输入按值转换规则返回标量或字符串。`labels` 为路径文本数组 |
| change | 与 `update:modelValue` 同时触发，包括清空 | `(value, labels)` | 同上；清空数组路径时为 `([], [])`；`checkStrategy: 'child'` 时 `value` 为最后一级的值（数组值时为 `[最后一级]`），清空为 `nullValue`（数组值时为 `[]`） |
| clear | 点击清空按钮时触发，先于模型更新 | - | - |
| visible-change | 通过浮层触发器、外部点击、输入或按 Enter 改变可见状态时触发 | `(isVisible: boolean)` | 当前可见状态；选择、清空、Esc 或 Tab 引起的内部关闭不触发此事件 |
| ready | 浮层初始化完成 | `()` | 不等于打开动画完成 |
| close | 关闭动画完成后触发，未提交的临时路径恢复为 modelValue | `()` | 选择、清空或外部点击关闭均可触发 |

### 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 替换整个默认输入框和清除按钮；开启搜索时改用浮层搜索栏 | `{ label: string[], value: (string \| number)[], active: boolean }`；`value` 为当前浏览路径，`active` 为展开状态 |
| empty | 没有内容（无数据、搜不到）时的内容，优先于 `emptyText` | - |

### 数据格式与值转换

以下类型用于说明节点结构，无需导入。桌面端节点级的 `disabled` 只置灰（仍可点击），自定义 `loading` 或 `hasChildren` 不控制当前列行为（移动端的 `disabled` 置灰且不可点）；展开和加载状态由 `children` 与 `loadData` 推导。

```ts
interface CascaderOption {
	value: string | number;
	label: string;
	children?: CascaderOption[];
}
```

数组形式的 `modelValue` 会保存完整路径，并在清空时返回 `[]`。字符串输入先按 `separator` 解析，输出也是按 `separator` 连接的完整路径（`numeric` 时同样如此），清空时返回 `nullValue`，没有设置时为 `''`。以上规则只用于默认的 `checkStrategy: 'all'`，`child` 见[只提交最后一级](#只提交最后一级)。

组件虽然继承了 Select 的一些声明，但没有多选、远程搜索、`renderOption` 等对应渲染能力；没有公开实例方法或 `readonly` 开关，默认输入框只在开启内联搜索时可输入。

### MCascader 属性

`MCascader` 是独立的移动端组件，见[移动端选择](#移动端选择)。支持下方 MCascaderView 的全部属性（`allowDispatch` 除外），另有：

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| disabled | 禁用，点击不打开 | `boolean` | - | `false` |
| label | 条目标签 | `string \| number \| Function \| { type: string; value: any }` | - | - |
| labelWidth | 条目标签宽度，750 稿长度，传给 MListItem | `string \| number` | - | `''` |
| arrow | 条目箭头 | `boolean \| string` | - | `right` |
| plaintext | 只显示路径文字，不渲染 MListItem 与弹层，没有样式、不能交互；见[只读文字](#只读文字) | `boolean` | - | `false` |
| extra | `formatter` 返回空值时显示的文字，允许空字符串 | `string` | - | 当前语言的 `vc.Cascader.placeholder`；`plaintext` 时为 `''` |
| formatter | 根据路径文字生成显示内容，同桌面端 | `(labels: string[]) => any` | - | `labels => labels.join(' / ')` |
| title | 弹层标题。字符串按文本渲染，也可传渲染函数或 `{ type, value }`，见 [Customer](../customer/README.md) | `string \| number \| Function \| { type: string; value: any }` | - | `''` |
| confirm | 选到最后一级（或清空）不自动提交，由「确定」提交：`true` / `'top'` 为顶部的「取消 / 确定」工具栏，`'bottom'` 为底部的「确定」大按钮；为 `false` 且开启 `changeOnSelect` 时按 `'top'` | `boolean \| string` | `true`、`false`、`top`、`bottom` | `false` |
| cancelText | 工具栏的取消文案，允许空字符串 | `string` | - | 当前语言的 `vc.Picker.cancelText` |
| okText | 工具栏的确定文案，允许空字符串 | `string` | - | 当前语言的 `vc.Picker.okText` |

### MCascader 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | 提交后更新绑定值 | `(value, labels)` | 形状同桌面端；`labels` 为路径文字 |
| change | 提交时触发 | `(value, labels)` | 同上 |
| ok | 提交时触发（选到最后一级自动提交，或点「确定」） | `(value, labels)` | 同上 |
| cancel | 点「取消」，不提交 | - | - |
| select | 弹层内每次点选一项 | `{ row, values, labels, leaf }` | 见 MCascaderView 事件 |
| clear | 弹层内点击「清空」 | - | - |
| visible-change | 弹层显示状态变化 | `(visible: boolean)` | - |
| close | 弹层关闭动画完成 | - | - |

### MCascader 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 自定义可点击的触发内容，替代 MListItem | `{ label: string[], value }`，路径文字与当前绑定值 |
| empty | 没有内容（无数据、搜不到）时的内容，优先于 `emptyText` | - |

### MCascader 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| open | 直接打开弹层 | MCascaderView 的属性、`title`、`confirm`、`cancelText`、`okText`，以及 `onOk(value, labels)`、`onCancel()`、`onSelect(payload)`、`onClear()`、`onVisibleChange(visible)`、`onClose()` | Portal 实例，可 `await` 得到 `{ value, labels }`（同 `onOk`，取消时拒绝），可调用 `destroy()` |

兼容 `value` 作为初始值的别名，同时传入时以 `modelValue` 为准。`MCascader.View` 与 `MCascaderView` 为同一组件。

### MCascaderView 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| data | 树形数据；节点的 `disabled: true` 置灰且不可点 | `CascaderOption[]` | - | `[]` |
| modelValue | 同桌面端 | `string \| number \| (string \| number)[]` | - | `undefined` |
| changeOnSelect | 任意一级都提交；否则只在选到最后一级时提交 | `boolean` | - | `false` |
| checkStrategy | 同桌面端 | `string` | `all`、`child` | `'all'` |
| loadData | 为 `children: []` 的节点加载子节点，同桌面端 | `({ row, values, labels }) => CascaderOption[] \| Promise<CascaderOption[]>` | - | - |
| clearable | 有选中路径时在层级标签栏右端显示「清空」，点击后回到第一级并提交空值（`nullValue`，数组值为 `[]`） | `boolean` | - | `false` |
| searchable | 列表上方显示搜索框 | `boolean` | - | `false` |
| searchPlaceholder | 搜索框的占位文字 | `string` | - | `''` |
| searchMatch | 搜索关键词的分隔符，同 Cascader，未传时读全局配置 | `{ and?: string \| string[]; or?: string \| string[] }` | - | `{ and: ' ', or: [',', '，'] }` |
| emptyText | 没有内容（无数据、搜不到）时列表的内容，`empty` 插槽优先，未设置时取全局 [`renderEmpty`](../vc/README.md#空状态全局配置) | `string \| number \| Function \| { type: string; value: any }` | - | 当前语言的“暂无数据” / “暂无匹配数据” |
| placeholder | 待选那一级的标签文字 | `string` | - | 当前语言的 `vc.Cascader.placeholder` |
| renderLabel | 自定义选项内容；`label` 插槽优先 | `(options: { label, row, index: number, selected: boolean }) => VNodeChild` | - | - |
| virtualized | 每一级与搜索结果只渲染可视范围附近的项，用于大量数据 | `boolean` | - | `false` |
| separator | 同桌面端 | `string` | - | `','` |
| numeric | 同桌面端 | `boolean` | - | `false` |
| nullValue | 同桌面端 | `number \| string \| object` | - | `undefined` |
| allowDispatch | 提交时通知所属表单项；MCascader 的弹层内为 `false` | `boolean` | - | `true` |

### MCascaderView 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | 选到最后一级（或 `changeOnSelect` 时任意一级）时更新 | `(value, labels)` | 同桌面端 |
| change | 同 `update:modelValue` | `(value, labels)` | 同上 |
| select | 每次点选一项或一条搜索结果，在提交之后触发 | `{ row, values, labels, leaf }` | `row` 为所点的节点，`values` / `labels` 为从根到它的路径，`leaf` 为是否已到最后一级 |
| clear | 点击「清空」，先于提交空值 | - | - |

### MCascaderView 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| label | 自定义选项内容 | `{ label, row, index, selected }` |
| empty | 没有内容（无数据、搜不到）时的内容，优先于 `emptyText` | - |

### 主题

输入框和浮层分别使用 Input、Popover 的主题。Cascader 的箭头/清除图标可通过 `--vc-cascader-color-dark-extralight` 覆盖，搜索结果中当前路径的文字可通过 `--vc-cascader-color-primary` 覆盖；列样式支持以下组件变量，并回退到同名全局变量：

| 变量 | 用途 |
| --- | --- |
| `--vc-cascader-column-color-dark-lighter` | 选项文本 |
| `--vc-cascader-column-color-dark-extralight` | `disabled` 选项的文本 |
| `--vc-cascader-column-color-neutral-light` | 列分隔线 |
| `--vc-cascader-column-color-primary` | 当前浏览选项的文本 |
| `--vc-cascader-column-hover-background` | 选项悬停的底色，默认为 `color-neutral-deep` 的 10% |
| `--vc-cascader-column-active-background` | 当前浏览选项的底色，默认为 `color-neutral-deep` 的 16% |
| `--vc-cascader-column-inset` / `--vc-cascader-column-gap` | 选项底色左右 / 上下的留白，默认 `6px` / `1px`；为 0 时要带单位 |
| `--vc-cascader-column-radius` | 选项底色的圆角，默认 `6px` |

列滚动期间不显示选项的悬停背景：滚动的列表带 `.vc-select-list.is-scrolling`，停止约 150ms 后移除，选项从静止的鼠标下经过时不逐项闪；自定义选项内容的悬停样式也可以用它限定。

`portal: true` 时浮层位于 body 下，列变量需设置在浮层祖先（例如 body）或通过 `portalClass` 对浮层设置。
