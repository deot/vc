## 表格（Table）

展示行列数据。移动端入口导出的 `MTable`、`MTableColumn` 与 `Table`、`TableColumn` 的属性、事件、插槽和方法相同，尺寸按 750 稿随 `--vc-rem` 缩放，见 [移动端](#移动端)。

### 何时使用

- 当有大量结构化的数据需要展现时。
- 当需要对数据进行排序、筛选、分页、自定义操作等复杂行为时。

### 基础用法

通过 `Table` 的 `data` 传入对象数组，在 `TableColumn` 中用 `prop` 对应对象中的字段，用 `label` 定义列名。使用 `width` 定义固定列宽，或使用 `min-width` 分配剩余宽度。点击行时触发 `row-click`。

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
	<div class="table-demo">
		<Table :data="tableData" @row-click="handleClick">
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="desc" label="说明" min-width="200" />
		</Table>
		<p class="table-demo__result">当前点击：{{ selectedName }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const tableData = ref([
	{ date: '2011-11-02', name: '条目 1', desc: '这是条目 1 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-04', name: '条目 2', desc: '这是条目 2 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-01', name: '条目 3', desc: '这是条目 3 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-03', name: '条目 4', desc: '这是条目 4 的说明文字，用于展示较长内容的换行与截断。' }
]);
const selectedName = ref('尚未点击');

// row：点击的行；rowIndex：行号；column：点击的列
const handleClick = ({ row }) => {
	selectedName.value = row.name;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

### 带斑马纹表格

设置属性 `stripe`，表格会间隔显示不同颜色，用于区分不同行数据。`show-header` 为 `false` 时隐藏表头。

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
	<div class="table-demo">
		<Checkbox v-model="isHeaderVisible">显示表头</Checkbox>
		<Table :data="tableData" stripe :show-header="isHeaderVisible">
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="desc" label="说明" />
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Checkbox, Table, TableColumn } from '@deot/vc';

const isHeaderVisible = ref(true);
const tableData = ref([
	{ date: '2011-11-02', name: '条目 1', desc: '这是条目 1 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-04', name: '条目 2', desc: '这是条目 2 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-01', name: '条目 3', desc: '这是条目 3 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-03', name: '条目 4', desc: '这是条目 4 的说明文字，用于展示较长内容的换行与截断。' }
]);
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.table-demo > .vc-table {
	align-self: stretch;
}
</style>
```
:::

### 带边框表格

默认情况下，`Table` 组件不具有竖直方向的边框，需要时使用 `border` 属性；`divider` 只显示横向分割线（`border` 也会启用分割线）。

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
	<div class="table-demo">
		<Table :data="tableData" border>
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="desc" label="说明" />
		</Table>
		<Table :data="tableData" divider>
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="desc" label="说明（divider）" />
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const tableData = ref([
	{ date: '2011-11-02', name: '条目 1', desc: '这是条目 1 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-04', name: '条目 2', desc: '这是条目 2 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-01', name: '条目 3', desc: '这是条目 3 的说明文字，用于展示较长内容的换行与截断。' }
]);
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}
</style>
```
:::

### 尺寸

通过 `size` 调整字号与单元格的上下内边距，可选 `large`、`medium`、`small`、`mini`，默认为 `medium`。首末列的左右内边距不受影响；`medium` 的合计行最小高度为 44px，其余尺寸的合计行高度由内边距决定。嵌套在展开行等位置的表格只按自身的 `size`、`border` 等显示，不受外层表格影响。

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
	<div class="table-demo">
		<RadioGroup v-model="size">
			<Radio v-for="item in SIZES" :key="item" :value="item">{{ item }}</Radio>
		</RadioGroup>
		<Table :data="tableData" :size="size" border show-summary>
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="value" label="数值" />
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Radio, RadioGroup, Table, TableColumn } from '@deot/vc';

const SIZES = ['large', 'medium', 'small', 'mini'];
const size = ref('small');
const tableData = ref([
	{ date: '2011-11-02', name: '条目 1', value: 100 },
	{ date: '2011-11-04', name: '条目 2', value: 200 },
	{ date: '2011-11-01', name: '条目 3', value: 300 }
]);
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}
</style>
```
:::

完整示例（切换各尺寸对比）：[尺寸](./examples/size.vue)

### 带状态表格

通过 `rowClass` 给普通行添加状态类，并在示例的局部样式中定义视觉效果；`rowStyle`、`cellClass`、`cellStyle` 分别设置行样式、单元格类名与样式，`headerRowClass`、`headerRowStyle`、`headerCellClass`、`headerCellStyle` 作用于表头。`highlight` 用于当前行高亮，与状态配色无关。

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
	<Table
		class="table-demo"
		:data="tableData"
		:row-class="rowClass"
		:row-style="rowStyle"
		:cell-class="cellClass"
		:cell-style="cellStyle"
		header-row-class="table-demo__header-row"
		:header-row-style="{ letterSpacing: '1px' }"
		:header-cell-class="headerCellClass"
		:header-cell-style="headerCellStyle"
	>
		<TableColumn prop="date" label="日期" width="180" />
		<TableColumn prop="name" label="名称" />
		<TableColumn prop="desc" label="说明" />
	</Table>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const tableData = ref([
	{ date: '2011-11-02', name: '条目 1', desc: '这是条目 1 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-04', name: '条目 2', desc: '这是条目 2 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-01', name: '条目 3', desc: '这是条目 3 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-03', name: '条目 4', desc: '这是条目 4 的说明文字，用于展示较长内容的换行与截断。' }
]);

const rowClass = ({ rowIndex }) => {
	if (rowIndex === 1) return 'is-warning';
	if (rowIndex === 3) return 'is-success';
};
const rowStyle = ({ rowIndex }) => (rowIndex === 0 ? { fontWeight: 500 } : {});
const cellClass = ({ columnIndex }) => (columnIndex === 0 ? 'table-demo__muted' : '');
const cellStyle = ({ columnIndex }) => (columnIndex === 1 ? { color: 'var(--vc-color-primary)' } : {});
const headerCellClass = ({ columnIndex }) => (columnIndex === 2 ? 'table-demo__header-cell' : '');
const headerCellStyle = ({ columnIndex }) => (columnIndex === 1 ? { color: 'var(--vc-color-primary)' } : {});
</script>

<style scoped>
.table-demo :deep(.is-warning) {
	background: oldlace !important;
}

.table-demo :deep(.is-success) {
	background: #f0f9eb !important;
}

.table-demo :deep(.table-demo__muted) {
	color: var(--vc-color-dark-extralight);
}

.table-demo :deep(.table-demo__header-cell) {
	font-style: italic;
}
</style>
```
:::

### 固定表头

纵向内容过多时，可选择固定表头。只要在 `Table` 元素中定义了 `height` 属性，即可实现固定表头的表格，而不需要额外的代码；`max-height` 时表格随内容撑高，超过最大高度后固定表头滚动。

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
	<div class="table-demo">
		<RadioGroup v-model="mode">
			<Radio value="height">height 250</Radio>
			<Radio value="max">max-height 250</Radio>
		</RadioGroup>
		<Table
			:key="mode"
			:data="tableData"
			:height="mode === 'height' ? 250 : undefined"
			:max-height="mode === 'max' ? 250 : undefined"
			border
			stripe
		>
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" width="180" />
			<TableColumn prop="desc" label="说明" />
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Radio, RadioGroup, Table, TableColumn } from '@deot/vc';

const mode = ref('height');
const tableData = ref(Array.from({ length: 7 }, (_, index) => ({
	date: `2011-11-0${index + 1}`,
	name: `条目 ${index + 1}`,
	desc: `这是条目 ${index + 1} 的说明文字，用于展示较长内容的换行与截断。`
})));
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}
</style>
```
:::

### 固定列

横向内容过多时，可选择固定列。固定列需要使用 `fixed` 属性，它接受 `boolean` 值或者 `left`、`right`，表示左边固定还是右边固定。`align`、`header-align` 设置单元格与表头的对齐方式，`class`、`label-class` 设置列与列标题的类名。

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
	<Table :data="tableData" border stripe height="250" class="table-demo">
		<TableColumn prop="date" label="日期" width="180" fixed />
		<TableColumn prop="name" label="名称" width="180" />
		<TableColumn prop="group" label="分组" width="180" />
		<TableColumn prop="subgroup" label="子分组" width="180" />
		<TableColumn prop="desc" label="说明" width="180" />
		<TableColumn
			prop="code"
			label="编码"
			width="180"
			align="right"
			header-align="center"
			class="table-demo__code"
			label-class="table-demo__code-label"
		/>
		<TableColumn label="操作" width="180" fixed="right">
			<template #default>
				<Button type="text">编辑</Button>
				<Button type="text">查看</Button>
			</template>
		</TableColumn>
	</Table>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Table, TableColumn } from '@deot/vc';

const tableData = ref(Array.from({ length: 4 }, (_, index) => ({
	date: `2011-11-0${index + 1}`,
	name: `条目 ${index + 1}`,
	group: '分组 A',
	subgroup: '子分组 A-1',
	desc: `这是条目 ${index + 1} 的说明文字，用于展示较长内容的换行与截断。`,
	code: `NO10000${index + 1}`
})));
</script>

<style scoped>
.table-demo :deep(.table-demo__code) {
	font-family: monospace;
}

.table-demo :deep(.table-demo__code-label) {
	color: var(--vc-color-primary);
}
</style>
```
:::

### 多选

选择多行数据时，添加一个 `type="selection"` 的 `TableColumn` 即可；`type="index"` 显示行号，`index` 可自定义起始值或计算方式。`selectable` 决定某行能否勾选，`reserve-selection`（需 `primary-key`）在数据更新后保留选中项；`indeterminate` 设置部分选中时点击表头复选框是全选（`true`）还是取消全选（`false`）。`select`、`select-all`、`selection-change` 在勾选时触发；实例方法 `toggleRowSelection`、`toggleAllSelection`、`clearSelection` 从外部控制选中。勾选的行铺浅灰底，颜色由 `--vc-table-selected-background` 控制，设为 `transparent` 即不铺；`cell-style` 给出的底色优先。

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
	<div class="table-demo">
		<div class="table-demo__row">
			<Button size="small" @click="handleToggleSecond">切换第 2 行</Button>
			<Button size="small" @click="handleToggleAll">toggleAllSelection</Button>
			<Button size="small" @click="handleClear">clearSelection</Button>
			<Checkbox v-model="isIndeterminate">indeterminate</Checkbox>
		</div>
		<Table
			ref="table"
			:data="tableData"
			:indeterminate="isIndeterminate"
			primary-key="id"
			border
			stripe
			@select="handleSelect"
			@select-all="handleSelectAll"
			@selection-change="handleSelectionChange"
		>
			<TableColumn type="selection" width="65" :selectable="selectable" reserve-selection />
			<TableColumn type="index" label="序号" width="70" :index="index => index + 1" />
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="desc" label="说明" />
		</Table>
		<p class="table-demo__result">{{ log }}；已选：{{ selected.join('、') || '无' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Checkbox, Table, TableColumn } from '@deot/vc';

const table = ref();
const isIndeterminate = ref(true);
const log = ref('等待操作');
const selected = ref([]);
const tableData = ref(Array.from({ length: 4 }, (_, index) => ({
	id: index + 1,
	date: `2011-11-0${index + 1}`,
	name: index === 3 ? '条目 4（不可选）' : `条目 ${index + 1}`,
	desc: `这是条目 ${index + 1} 的说明文字，用于展示较长内容的换行与截断。`
})));

const selectable = row => row.id !== 4;

const handleSelect = ({ row, selected: isSelected }) => {
	log.value = `select：${row.name} → ${isSelected}`;
};

const handleSelectAll = ({ selected: isSelected }) => {
	log.value = `select-all：${isSelected}`;
};

const handleSelectionChange = ({ selection }) => {
	selected.value = selection.map(row => row.name);
};

const handleToggleSecond = () => {
	table.value.toggleRowSelection(tableData.value[1]);
};

const handleToggleAll = () => {
	table.value.toggleAllSelection();
};

const handleClear = () => {
	table.value.clearSelection();
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

#### 跨页勾选

换页或刷新后数据会换成新的，默认清空选中项。绑定 `v-model:selected-values`（需 `primary-key`）后按 key 保存：不在当前数据中的 key 保留，翻回来时自动勾上；编辑时也可以只用 id 回填。

- 表头全选只增减当前数据的行；`clearSelection` 清空全部，包括其它页的。
- 换数据、外部写入 `selected-values` 都不触发 `select`、`select-all`、`selection-change`。
- `selection-change` 的 `values` 是全部已选的 key；`selection` 是行对象，包含其它页勾选过的行，不包含只给了 key、从未加载过的行。
- key 严格比较，`1` 与 `'1'` 不同。表格分不清一行是被删除还是在别的页，删除数据后请自行移除它的 key。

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
	<div class="table-demo">
		<Table
			v-model:selected-values="selectedValues"
			:data="rows"
			primary-key="id"
			border
			@selection-change="handleSelectionChange"
		>
			<TableColumn type="selection" :width="60" />
			<TableColumn prop="name" label="名称" :width="160" />
			<TableColumn prop="description" label="说明" />
		</Table>
		<Pagination v-model:current="page" :count="12" :page-size="4" />
		<p class="table-demo__result">selected-values：{{ selectedValues }}；selection：{{ names }}</p>
	</div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Pagination, Table, TableColumn } from '@deot/vc';

const page = ref(1);
// 12 在第 3 页，还没加载过：翻到那一页时自动勾上
const selectedValues = ref([2, 12]);
const names = ref('等待操作');

const rows = computed(() => Array.from({ length: 4 }, (_, index) => {
	const id = (page.value - 1) * 4 + index + 1;
	return { id, name: `条目 ${id}`, description: '翻页后勾选仍然保留' };
}));

const handleSelectionChange = ({ selection }) => {
	names.value = selection.map(row => row.name).join('、') || '无';
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

#### 异步分页的全选

分页数据由后端返回时，前端没有全部 id，「选择全部」要用「筛选条件 + 排除的 id」表达，由后端查出全部数据。选中范围由业务保存，再用 `computed` 接到 `selected-values`；表头的下拉菜单用选择列的 `header` 插槽组合。

- 全选时翻到的新页自动勾上，取消的行记入 `excludeIds`。
- 全选的含义依赖筛选条件，条件变化时应清空；翻页、排序、改每页条数时保留。
- 全选时清空已选应重置选中范围，不要调用 `clearSelection`：此时 `selected-values` 只有当前页的 key。
- 设置了 `selectable` 时，后端也要按同样的规则排除不可选的行，总数同理。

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
	<div class="table-demo">
		<Table
			ref="table"
			v-model:selected-values="selectedValues"
			:data="rows"
			primary-key="id"
			border
		>
			<TableColumn type="selection" :width="72">
				<template #header>
					<div class="table-demo__header">
						<Checkbox
							:model-value="isPageSelected"
							:indeterminate="!isPageSelected && selectedInPage > 0"
							@click.stop="table.toggleAllSelection()"
						/>
						<Dropdown trigger="click" placement="bottom-left" caret @click="handleMenu">
							<template #content>
								<DropdownMenu>
									<DropdownItem value="page">选择当前页 {{ rows.length }} 条</DropdownItem>
									<DropdownItem value="all">选择全部 {{ total }} 条</DropdownItem>
									<DropdownItem value="clear" :disabled="!count" divider>清空已选</DropdownItem>
								</DropdownMenu>
							</template>
						</Dropdown>
					</div>
				</template>
			</TableColumn>
			<TableColumn prop="name" label="名称" :width="160" />
			<TableColumn prop="description" label="说明" />
		</Table>
		<Pagination v-model:current="page" :count="total" :page-size="4" />
		<p class="table-demo__result">已选 {{ count }} 条，提交：{{ payload }}</p>
	</div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { Checkbox, Dropdown, DropdownItem, DropdownMenu, Pagination, Table, TableColumn } from '@deot/vc';

const table = ref();
const page = ref(1);
const total = ref(0);
const rows = ref([]);

// all 为 false 时 keys 是已选的 id，为 true 时 keys 是被排除的 id
const scope = reactive({ all: false, keys: [] });
const pageIds = computed(() => rows.value.map(row => row.id));
const count = computed(() => (scope.all ? total.value - scope.keys.length : scope.keys.length));

const setScope = (all, keys = []) => {
	// 全选后又逐条取消到 0 条：退回未选
	if (all && keys.length >= total.value) return setScope(false);
	Object.assign(scope, { all, keys });
};

const selectedValues = computed({
	get: () => (scope.all ? pageIds.value.filter(id => !scope.keys.includes(id)) : scope.keys),
	set: (values) => {
		if (!scope.all) return setScope(false, values);
		// 其它页的排除项不变，当前页的按勾选结果更新
		setScope(true, [
			...scope.keys.filter(id => !pageIds.value.includes(id)),
			...pageIds.value.filter(id => !values.includes(id))
		]);
	}
});
const selectedInPage = computed(() => pageIds.value.filter(id => selectedValues.value.includes(id)).length);
const isPageSelected = computed(() => rows.value.length > 0 && selectedInPage.value === rows.value.length);

const payload = computed(() => (scope.all ? { all: true, filter: {}, excludeIds: scope.keys } : { ids: scope.keys }));

const handleMenu = (value) => {
	if (value === 'all') return setScope(true);
	if (value === 'clear') return setScope(false);
	selectedValues.value = [...new Set([...selectedValues.value, ...pageIds.value])];
};

// 模拟后端：只返回当前页与总数
const query = async (current) => {
	await new Promise(resolve => setTimeout(resolve, 300));
	return {
		total: 40,
		data: Array.from({ length: 4 }, (_, index) => {
			const id = (current - 1) * 4 + index + 1;
			return { id, name: `条目 ${id}`, description: '全选后取消的行记入 excludeIds' };
		})
	};
};

watch(page, async (current) => {
	const result = await query(current);
	// 快速翻页时只采用当前页的结果
	if (current !== page.value) return;
	rows.value = result.data;
	total.value = result.total;
}, { immediate: true });
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__header {
	display: flex;
	align-items: center;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

### 当前行与单元格事件

`highlight` 高亮当前行，点击行或调用 `setCurrentRow(row)` 切换，不传参数时取消；`current-row-value` 按 `primary-key` 指定当前行（只写）。当前行变化时触发 `current-change`。单元格与行的鼠标事件（`cell-mouseenter`、`cell-mouseleave`、`cell-click`、`cell-dblclick`、`cell-contextmenu`、`row-dblclick`、`row-contextmenu`）以及表头的 `header-click`、`header-contextmenu` 都以单对象参数回调。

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
	<div class="table-demo">
		<div class="table-demo__row">
			<Button size="small" @click="handleSetCurrent">setCurrentRow(第 3 行)</Button>
			<Button size="small" @click="handleClearCurrent">取消当前行</Button>
		</div>
		<Table
			ref="table"
			:data="tableData"
			:current-row-value="2"
			primary-key="id"
			highlight
			@current-change="handleCurrentChange"
			@cell-mouseenter="handleEvent('cell-mouseenter', $event)"
			@cell-mouseleave="handleEvent('cell-mouseleave', $event)"
			@cell-click="handleEvent('cell-click', $event)"
			@cell-dblclick="handleEvent('cell-dblclick', $event)"
			@cell-contextmenu="handleContextmenu('cell-contextmenu', $event)"
			@row-dblclick="handleEvent('row-dblclick', $event)"
			@row-contextmenu="handleContextmenu('row-contextmenu', $event)"
			@header-click="handleHeader('header-click', $event)"
			@header-contextmenu="handleHeader('header-contextmenu', $event)"
		>
			<TableColumn prop="name" label="名称" width="180" />
			<TableColumn prop="desc" label="说明（右键单元格或表头试试）" />
		</Table>
		<p class="table-demo__result">当前行：{{ current }}；最近事件：{{ last }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Table, TableColumn } from '@deot/vc';

const table = ref();
const current = ref('-');
const last = ref('-');
const tableData = ref(Array.from({ length: 4 }, (_, index) => ({
	id: index + 1,
	name: `条目 ${index + 1}`,
	desc: `条目 ${index + 1} 的说明`
})));

const handleCurrentChange = ({ row }) => {
	current.value = row ? row.name : '无';
};

const handleEvent = (name, { row }) => {
	last.value = `${name}（${row.name}）`;
};

const handleContextmenu = (name, payload) => {
	payload.event?.preventDefault();
	handleEvent(name, payload);
};

const handleHeader = (name, { column, event }) => {
	name === 'header-contextmenu' && event.preventDefault();
	last.value = `${name}（${column.label}）`;
};

const handleSetCurrent = () => {
	table.value.setCurrentRow(tableData.value[2]);
};

const handleClearCurrent = () => {
	table.value.setCurrentRow();
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

### 排序

列的 `sortable` 决定由谁排序：

| 写法 | 谁来排序 |
| ---- | ---- |
| `sortable` | 外部：表格只发出 `sort-change`，适合后端排序、分页 |
| `sortable="local"` | 表格：按内置规则比较 `prop` 的值 |
| `:sortable="(a, b) => number"` | 表格：按给出的规则比较两行，只写升序，降序由表格反转 |

点表头单元格的任意位置按 升序 → 降序 → 取消 循环，点上、下三角直接指定方向；点筛选、说明图标，以及自定义表头里的按钮、输入框、链接或带 class `vc-drag-ignore` 的元素不排序。开启 `range-selectable` 时点表头是选列，只能点三角排序。排序条件用 `v-model:sort` 读写；不传 `sort` 时由表格自己记录，传了但不写回则不生效。`sort` 为对象时同一时间只按一列排序，需要同时按几列排时传数组，见[多列排序](#多列排序)。

#### 本地排序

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
	<div class="table-demo">
		<Table v-model:sort="sort" :data="rows" primary-key="id" @sort-change="handleSortChange">
			<TableColumn prop="name" label="名称" min-width="140" sortable="local" />
			<TableColumn prop="level" label="等级" width="140" :sortable="compareLevel" />
			<TableColumn prop="count" label="数量" width="140" sortable="local" />
			<TableColumn prop="date" label="日期" width="160" sortable="local" />
		</Table>
		<p class="table-demo__result">sort-change：{{ log }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const LEVELS = ['低', '中', '高'];
const sort = ref({ prop: 'date', order: 'descending' });
const log = ref('-');
const rows = ref([
	{ id: 1, name: '条目 1', level: '中', count: 9, date: '2011-11-02' },
	{ id: 2, name: '条目 10', level: '高', count: null, date: '2011-11-04' },
	{ id: 3, name: '条目 9', level: '低', count: 120, date: '2011-11-01' },
	{ id: 4, name: '条目 2', level: '中', count: 35, date: '2011-11-03' }
]);

const compareLevel = (a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level);

const handleSortChange = ({ prop, order }) => {
	log.value = `${prop || '-'} / ${order || '取消'}`;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

- 内置规则：数字、`Date` 按大小比较，写成文本的数字（如 `"12.50"`）也按数字；其余文本按当前语言比较，其中的数字按大小（`条目 9` 在 `条目 10` 前）；数字在文本前；`null`、`undefined`、`''`、`NaN` 升序、降序都在最后。
- 只改变显示的顺序，不修改 `data`，取消后恢复原顺序。勾选、合计、`selectable` 的行号都按原数据；`rowIndex`、`get-span`、导出按显示的顺序。
- 树形表格逐层排序，子行始终跟随父行。
- 行的增删、换成新的数组后重新排列；原地修改某个字段不会让行立即移动。
- 排序期间不能拖拽行（把手置灰），取消排序后恢复；列拖拽不受影响。排序的列被隐藏时继续生效。
- 只排已有的行：使用 `load-data` 或由后端分页时，用 `sortable` 加后端排序，否则新到的行会插到中间。

进阶示例（多列、树形、合并、受控与非受控、1 万行）：[本地排序](./examples/sort.vue)

#### 外部排序

`sortable` 不带值时，表头只切换状态，行的顺序以 `data` 为准。在 `sort-change` 里重新请求即可；配合 `load-data` 的写法见[触底加载](#触底加载)。

```vue
<template>
	<Table v-model:sort="sort" :data="rows" @sort-change="fetchRows">
		<TableColumn prop="date" label="日期" sortable />
	</Table>
</template>
```

#### 多列排序

`sort` 传数组（初始可为空数组）即可同时按几列排序，数组的顺序就是优先级：先按第一列，相等的行再按第二列。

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
	<div class="table-demo">
		<Table v-model:sort="sort" :data="rows" primary-key="id">
			<TableColumn prop="name" label="名称" min-width="140" />
			<TableColumn prop="type" label="类型" width="140" sortable="local" />
			<TableColumn prop="count" label="数量" width="140" sortable="local" />
			<TableColumn prop="date" label="日期" width="160" sortable="local" />
		</Table>
		<p class="table-demo__result">sort：{{ sort }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const sort = ref([
	{ prop: 'type', order: 'ascending' },
	{ prop: 'count', order: 'descending' }
]);
const rows = ref([
	{ id: 1, name: '条目 1', type: 'B', count: 20, date: '2011-11-02' },
	{ id: 2, name: '条目 2', type: 'A', count: 35, date: '2011-11-04' },
	{ id: 3, name: '条目 3', type: 'B', count: 50, date: '2011-11-01' },
	{ id: 4, name: '条目 4', type: 'A', count: 35, date: '2011-11-03' },
	{ id: 5, name: '条目 5', type: 'A', count: 10, date: '2011-11-05' }
]);
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

- 点没有排序的列，加到数组末尾；点已排序的列只改方向，优先级不变；取消的列从数组移除，后面的依次前移。
- 排序的列不少于两个时，三角右侧显示优先级。
- `update:sort`、`sort-change` 的参数是完整的新数组，不修改传入的数组。
- 参与排序的列都是 `'local'` 或比较函数时由表格排序；只要有一列是 `sortable`（`true`），行的顺序就整体以 `data` 为准，由外部按整个数组排序。

### 列布局

通过 `v-model:column-layout` 拿到全部列的显隐、固定、列宽与顺序，可用于"列设置"：切换 `hidden` 控制某列是否渲染（列仍被收集），调整数组顺序即调整列顺序。列布局是纯数据，可以直接保存，下次作为初始值传入即可恢复；写回空数组恢复默认。

- 每项为 `{ key, label, prop, type, hidden, fixed, width }`，只含叶子列。写回时按 `key` 匹配：`key` 取列的 `prop`，没有 `prop` 的 `selection`、`index`、`expand`、`drag` 列取 `type`；两者都没有或与前面的列重复时为运行时 id，无法持久化（绑定列布局时开发环境会提示）。这类列请设置唯一的 `prop`，如操作列 `prop="__action__"`。列上的 `key` 也写在事件参数的 `column` 中。
- `label`、`prop`、`type` 只读。`hidden`、`fixed`、`width` 对应 TableColumn 的同名属性：写回即覆盖当前值，之后属性本身再变化时以属性为准。`fixed` 为 `'left'`、`'right'` 或 `false`；`width` 只在拖动过或写回过列宽时出现（移动端为 750 稿单位），写回 `undefined` 回到 `width` 属性。
- 写回时省略的字段不改；顺序以写回的列表为准，列表中没有的列排在它在模板中的前一列之后。写回空数组时，顺序跟随模板，显隐、固定、列宽回到 TableColumn 的属性。
- 挂载前给出的列布局（如从存储读出）在挂载时生效，首次发出的就是恢复后的列布局；之后才出现的列（如异步加载）出现时按它恢复。
- TableColumn 的 `hidden` 声明默认隐藏的列：与 `v-if` 不同，列仍在列布局中，可以再显示出来。
- 列可以用 `v-if`、`v-for`（含多级表头的子列）动态增删与移动，列顺序跟随模板。
- 列写在自定义组件内部时，调整顺序请用新数组替换，并经由 Table 插槽中的 props 传入该组件（不要原地修改数组），或者直接把 `v-for` 写在 Table 的插槽里；否则 Table 感知不到列的移动。
- 通过列布局（或[列拖拽](#列拖拽)）调整过顺序后，以外部顺序为准，模板中的移动不再影响这些列；写回与模板一致的顺序后，恢复跟随模板。
- 多级表头下逐层重排：列表中是叶子列，分组按其子列中最靠前的一个排序，子列只在所属分组内调整。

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
	<div class="table-demo">
		<div class="table-demo__row">
			<Checkbox
				v-for="column in columns"
				:key="column.key"
				:model-value="!column.hidden"
				@change="handleToggle(column)"
			>
				{{ column.label || column.type }}
			</Checkbox>
			<Button @click="columns = []">恢复默认</Button>
		</div>
		<Table
			v-model:column-layout="columns"
			:data="tableData"
			:draggable="[false, true]"
			border
			resizable
		>
			<TableColumn type="selection" width="55" />
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="desc" label="说明" hidden />
		</Table>
	</div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { Button, Checkbox, Table, TableColumn } from '@deot/vc';

const STORAGE_KEY = 'vc-table-column-layout-docs';

// 每项为 { key, label, prop, type, hidden, fixed, width }：存下来，下次作为初始值传入即恢复
const columns = ref(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
watch(columns, (v) => {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
});
const tableData = ref([
	{ date: '2011-11-02', name: '条目 1', desc: '这是条目 1 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-04', name: '条目 2', desc: '这是条目 2 的说明文字，用于展示较长内容的换行与截断。' },
	{ date: '2011-11-01', name: '条目 3', desc: '这是条目 3 的说明文字，用于展示较长内容的换行与截断。' }
]);

const handleToggle = (column) => {
	columns.value = columns.value.map(item => (
		item.key === column.key ? { ...item, hidden: !item.hidden } : item
	));
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

完整示例：[列设置：显隐、顺序、固定、列宽，localStorage 持久化，模板与配置两种写法](./examples/column-layout.vue)

### 配置写法

`columns` 以数组声明列，与模板中的 `TableColumn` 等价：每项的字段与 TableColumn 的属性同名（camelCase，如 `minWidth`），`children` 为分组表头的子列，`class`、`style` 落在列上。列来自接口、或要按条件拼装时，用配置写法更直接。

- `renderCell`、`renderHeader`、`renderExpand` 对应默认插槽、`header` 插槽、展开列（`type: 'expand'`）的默认插槽，参数相同。这三个属性在模板写法中同样可用；同一列的插槽与 render 属性同时存在时插槽优先。
- `formatter` 返回的文字参与复制、导出；`renderCell` 与插槽一样只用于界面。
- 数组的增删、重排、原地修改字段都会生效。
- 与模板中的 `TableColumn` 同时使用时，配置的列在前。
- [列布局](#列布局)按 `prop`（结构列按 `type`）匹配，与写法无关：同一份列布局对两种写法都有效。
- 移动端 `MTable` 同样可用，数字列宽为 750 稿长度。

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
	<Table :columns="columns" :data="tableData" border />
</template>

<script setup>
import { h, ref } from 'vue';
import { Button, Table } from '@deot/vc';

const tableData = ref([
	{ name: '条目 1', group: '分组 A', value: 12, desc: '这是条目 1 的说明' },
	{ name: '条目 2', group: '分组 B', value: 37, desc: '这是条目 2 的说明' },
	{ name: '条目 3', group: '分组 A', value: 74, desc: '这是条目 3 的说明' }
]);

const columns = [
	{ type: 'index', label: '序号' },
	{ prop: 'name', label: '名称', width: 120, renderHeader: ({ column }) => h('b', column.label) },
	{
		label: '详情',
		children: [
			{ prop: 'group', label: '分组', width: 120 },
			{ prop: 'value', label: '数值', width: 100, align: 'right', formatter: ({ row }) => `${row.value} 件` }
		]
	},
	{ prop: 'desc', label: '说明', minWidth: 200 },
	{
		// 没有字段的列给一个唯一的 prop，作列布局的 key
		prop: '__action__',
		label: '操作',
		width: 100,
		fixed: 'right',
		renderCell: ({ row }) => h(Button, { type: 'text', onClick: () => row.value++ }, () => '数值 +1')
	}
];
</script>
```
:::

完整示例：[配置写法：render 属性、多级表头、展开列、与模板混用、动态增删](./examples/columns-config.vue)

### 自定义列类型

金额、数字、图片、链接等反复出现的列，在 `VcInstance` 的 `TableColumn.types` 中注册一次，列上写 `type` 即可使用。`Table` 与 `MTable` 共用同一份配置，模板与 `columns` 两种写法都支持。组件不内置这些类型：单位、小数位、图片地址与跳转方式由应用决定。

```js
import { h } from 'vue';
import { Image, VcInstance } from '@deot/vc';

VcInstance.configure({
	TableColumn: {
		types: {
			money: {
				align: 'right',
				minWidth: 120,
				formatter: ({ value, column }) => {
					if (value == null) return '';
					return `${Number(value).toFixed(column.options?.digits ?? 2)} 元`;
				}
			},
			image: {
				width: 80,
				renderCell: ({ value }) => value && h(Image, { src: value })
			},
			link: {
				renderCell: ({ row, value, column }) => value && h('a', { onClick: () => column.options?.onClick?.({ row }) }, value)
			}
		}
	}
});
```

```html
<TableColumn type="money" prop="price" label="金额" />
<TableColumn type="money" prop="rate" label="单价" :options="{ digits: 4 }" />
<!-- const linkOptions = { onClick: ({ row }) => handleView(row) } -->
<TableColumn type="link" prop="name" label="名称" :options="linkOptions" />
```

- 类型可以设置 `width`、`minWidth`、`align`、`headerAlign`、`line`、`class`、`formatter`、`renderCell`，作为列的缺省值：列上的同名属性优先，`class` 与列上的合并。
- `formatter` 返回的文字参与[复制](#区域选择)、[导出](#导出)；`renderCell` 只用于界面。返回图片、链接等 VNode 时用 `renderCell`，复制、导出取字段原值；需要别的文字时再加上 `formatter`。
- 单元格依次取：默认插槽 → 列的 `renderCell` → 列的 `formatter` → 类型的 `renderCell` → 类型的 `formatter` → 字段值。
- 回调的 `value` 是按 `prop` 取的字段值，字段为空时同样会调用，需自行处理；返回空值时显示 `placeholder`。`mobile` 为 `true` 时是 `MTable`。
- `options` 是列传给类型的参数，结构由类型自己约定，从 `column.options` 读取。含函数时在 `<script>` 中定义：模板里的内联函数每次渲染都是新的，会让读取它的行一起重新渲染。
- 数字的 `width`、`minWidth` 在 `MTable` 中为 750 稿长度，两端要用同一个 px 值时写成 `'120px'`。
- `default`、`selection`、`index`、`expand`、`drag` 是内置类型，不能覆盖。没有注册的类型按普通列显示，开发环境会提示。
- `getSheet` 返回的 `columns[].type` 为类型名，生成电子表格时可据此设置单元格格式。合计行不使用类型的 `formatter`，需要格式化时用 `get-summary`。
- `configure()` 按顶层键整体替换，`line`、`headerLine` 要与 `types` 一起传，见[全局配置](#全局配置)。

完整示例：[自定义列类型：number / money / image / link、options、复制与导出](./examples/column-type.vue)

### 筛选

在列上设置 `filter-options` 后，表头显示筛选图标。表格只负责交互，选中的值通过 `onChange` / `onUpdate:modelValue` 交给外部，数据过滤由外部完成。`filter-options` 会原样传给表头的筛选组件（`v-bind`），字段见下方 [filter-options](#filter-options)。

- `max` 为可选数量上限，默认 `1`：
  - `max` 为 `1` 时是单选：点选即生效，「全部」清空。
  - `max` 大于 `1` 时是多选：勾选后点「确认」生效，「重置」清空；选满 `max` 个后，其余选项置灰。
- `modelValue` 的形态与 `Select` 一致：数组，或者 `'a,b'` 字符串 / 单个值，输出保持原形态。
- 写了 `modelValue`（即使值为 `undefined`）即为受控：需在 `onUpdate:modelValue` 或 `onChange` 中写回才生效，不写回（如校验不通过）则保持原值。
- 不写 `modelValue` 时由组件自己记录确认结果，只用 `onChange` 即可；此时多选收到数组，单选收到单个值。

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
	<Table :data="filteredData">
		<TableColumn
			prop="type"
			label="类型"
			min-width="180"
			:filter-options="{
				data: types,
				max: 2,
				modelValue: typeFilter,
				'onUpdate:modelValue': handleFilter
			}"
		/>
		<TableColumn prop="name" label="名称" width="180" />
		<TableColumn prop="desc" label="说明" />
	</Table>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const types = [
	{ label: '类型 A', value: 1 },
	{ label: '类型 B', value: 2 },
	{ label: '类型 C', value: 3, disabled: true }
];
const typeFilter = ref([]);
const tableData = ref([
	{ type: 1, name: '条目 1', desc: '这是条目 1 的说明文字，用于展示较长内容的换行与截断。' },
	{ type: 2, name: '条目 2', desc: '这是条目 2 的说明文字，用于展示较长内容的换行与截断。' },
	{ type: 1, name: '条目 3', desc: '这是条目 3 的说明文字，用于展示较长内容的换行与截断。' },
	{ type: 2, name: '条目 4', desc: '这是条目 4 的说明文字，用于展示较长内容的换行与截断。' }
]);

const filteredData = computed(() => {
	if (!typeFilter.value.length) return tableData.value;
	return tableData.value.filter(row => typeFilter.value.includes(row.type));
});

const handleFilter = (value) => {
	typeFilter.value = value;
};
</script>
```
:::

#### 单选筛选

单选点击选项即生效，“全部”清空条件。此例只传 `onChange`，由筛选器保存当前选项，外部据此过滤数据。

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
	<Table :data="filteredRows">
		<TableColumn prop="name" label="名称" />
		<TableColumn prop="status" label="状态" :filter-options="{ data: options, onChange: handleFilter }" />
	</Table>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const status = ref();
const options = [
	{ label: '状态 A', value: 'A' },
	{ label: '状态 B', value: 'B' }
];
const rows = [
	{ name: '条目 1', status: 'A' },
	{ name: '条目 2', status: 'B' }
];
const filteredRows = computed(() => (status.value ? rows.filter(row => row.status === status.value) : rows));

const handleFilter = (value) => {
	status.value = value;
};
</script>
```
:::

进阶示例（单选受控 / 多选 `max: 2` / 只用 `onChange`）：[筛选](./examples/filter.vue)

### 树形数据与懒加载

支持树类型的数据的显示。当 `row` 中包含 `children` 字段时，被视为树形数据。渲染树形数据时，必须要指定 `primary-key`，且其值在整棵树（含懒加载得到的子行）中唯一；重复出现的值只有首次出现的行可展开。支持子节点数据异步加载：设置 `Table` 的 `lazy-tree` 属性为 `true` 与加载函数 `load-expand`，并通过 `row` 中的 `hasChildren` 字段标记可加载子节点的行（仅 `lazy-tree` 时生效）。`children` 与 `hasChildren` 都可以通过 `key-value` 配置。

- 展开的子行铺平后逐行渲染，普通表格、`height` 与 `virtualized` 虚拟化表格都适用；缩进与展开图标显示在第一个普通列（非 `selection` / `index` / `expand`）中，缩进宽度由 `indent` 控制；每个单元格带有 `vc-table__row--level-{level}` 类名，便于按层级定制样式。
- 行号（`rowIndex`、斑马纹、`get-span` 的 `rowIndex` 等）按当前可见行计算。
- 合计行（`show-summary` / `get-summary`）基于根行 `data` 计算，不含子行。
- 无障碍：树形表格以 `treegrid` 呈现，行带有 `aria-level` 与 `aria-expanded`。
- 展开状态按 `primary-key` 记录：数据更新后保留；`default-expand-all` 只作为未操作过的节点的默认值，已收起的节点不会被重新展开；`expanded-values` 设置当前展开的节点。
- `expand-change` 的参数为 `{ type: 'tree', row, expanded, maxLevel }`，`maxLevel` 为当前可见行的最大层级（根为 `0`），可用于调整树形列的宽度。
- `load-expand(row, treeNode)` 可以返回数组或 `Promise`，`treeNode.level` 为该节点的层级；加载失败时节点恢复为待加载。展开尚未加载的节点（点击或 `toggleRowExpansion`）会先触发加载。
- 嵌套的 `children` 可以原地增删（如 `row.children.splice(index, 1)`），表格会同步更新，被移除的行同时移出选中项；若之后还要增删懒加载得到的子行，`load-expand` 请返回响应式数组（如 `reactive([...])`）。
- `expand-selectable` 为 `false` 时子行的勾选框隐藏，全选只作用于根行。

下例用 `key-value` 把子行字段改为 `items`，`indent` 设为 24。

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
	<div class="table-demo">
		<Checkbox v-model="isChildSelectable">子行可选择（expand-selectable）</Checkbox>
		<Table
			:data="dataSource"
			:load-expand="loadExpand"
			:key-value="{ children: 'items', hasChildren: 'hasChildren' }"
			:indent="24"
			:expand-selectable="isChildSelectable"
			lazy-tree
			primary-key="id"
			@expand-change="handleExpandChange"
		>
			<TableColumn type="selection" width="55" />
			<TableColumn :width="treeWidth" prop="date" label="日期" />
			<TableColumn prop="name" label="名称" min-width="180" />
			<TableColumn prop="desc" label="说明" />
		</Table>
	</div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { Checkbox, Table, TableColumn } from '@deot/vc';

const createRow = (id, extra = {}) => ({
	id,
	date: '2011-11-02',
	name: `条目 ${id}`,
	desc: `条目 ${id} 的说明`,
	...extra
});

const isChildSelectable = ref(true);
const dataSource = ref([
	createRow(1, { hasChildren: true }),
	createRow(2, { hasChildren: true }),
	createRow(3, { items: [createRow(31), createRow(32)] }),
	createRow(4)
]);
const treeWidth = ref(180);

let seed = 100;
const loadExpand = (row, treeNode) => {
	return new Promise((resolve) => {
		setTimeout(() => {
			// 返回响应式数组，之后对它的增删会同步到表格
			resolve(reactive([
				createRow(++seed, { hasChildren: treeNode.level < 1 }),
				createRow(++seed)
			]));
		}, 1000);
	});
};

const handleExpandChange = ({ maxLevel }) => {
	treeWidth.value = 180 + maxLevel * 24;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.table-demo > .vc-table {
	align-self: stretch;
}
</style>
```
:::

#### 编辑和删除树节点

下面同时包含已有子节点与懒加载子节点。编辑直接更新响应式行对象；删除从该行所属数组移除。懒加载数组由调用方保存，便于后续增删。切换渲染模式后仍可继续操作。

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
	<div class="table-demo">
		<RadioGroup v-model="mode">
			<Radio value="normal">普通</Radio>
			<Radio value="height">固定高度虚拟化</Radio>
			<Radio value="virtualized">外部视口虚拟化</Radio>
		</RadioGroup>
		<p class="table-demo__result">展开“待加载的条目”后也可编辑、删除子节点。</p>
		<Table
			:data="rows"
			:height="mode === 'height' ? 280 : undefined"
			:virtualized="mode === 'virtualized'"
			:load-expand="loadExpand"
			primary-key="id"
			lazy-tree
			border
		>
			<TableColumn prop="name" label="名称" min-width="200" />
			<TableColumn label="编辑名称" min-width="180">
				<template #default="{ row }">
					<Input v-model="row.name" :aria-label="`编辑条目 ${row.id}`" />
				</template>
			</TableColumn>
			<TableColumn label="操作" width="100">
				<template #default="{ row }">
					<Button type="text" @click="handleDelete(row)">删除</Button>
				</template>
			</TableColumn>
		</Table>
	</div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { Button, Input, Radio, RadioGroup, Table, TableColumn } from '@deot/vc';

const mode = ref('normal');
const rows = ref([
	{ id: 'first', name: '已有条目', children: [{ id: 'child', name: '已有子条目' }] },
	{ id: 'lazy', name: '待加载的条目', hasChildren: true }
]);
const loaded = new Map();

const loadExpand = async (row) => {
	await new Promise(resolve => setTimeout(resolve, 400));
	const children = reactive([{ id: `${row.id}-child`, name: '异步加载的子条目' }]);
	loaded.set(row.id, children);
	return children;
};

const removeRow = (list, row) => {
	const index = list.findIndex(item => item.id === row.id);
	if (index >= 0) {
		list.splice(index, 1);
		return true;
	}
	return list.some(item => item.children && removeRow(item.children, row));
};

const handleDelete = (row) => {
	if (removeRow(rows.value, row)) return;
	for (const children of loaded.values()) {
		if (removeRow(children, row)) break;
	}
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

### 展开行

当行内容过多并且不想显示横向滚动条时，可以使用展开行功能。添加 `type="expand"` 的 `TableColumn`，其默认插槽即为展开行的内容，参数为 `{ row, rowIndex, store }`。

- 通过 `expanded-values`（需设置 `primary-key`）指定展开的行，或调用 `toggleRowExpansion(row, expanded)` 切换。
- 展开状态按 `primary-key` 记录（未设置时按行对象），数据更新后保留；`default-expand-all` 只作为未操作过的行的默认值，已收起的行不会被重新展开。
- `expand-change` 的参数为 `{ type: 'expand', row, expanded, expandedRows }`，`expanded` 为该行是否展开，`expandedRows` 为当前展开的行（按显示顺序）。
- 通过 `v-model:column-layout` 隐藏 expand 列时，展开内容一并隐藏。
- 展开内容的高度可以任意变化，虚拟化表格会自动重新测量。
- 展开行仅对单行渲染块生效：被 `get-span` 纵向合并在一起的行不渲染展开内容。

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
	<div class="table-demo">
		<Table :data="tableData" :expanded-values="[2]" primary-key="id" @expand-change="handleExpandChange">
			<TableColumn type="expand">
				<template #default="{ row }">
					<div class="table-demo__detail">
						<p class="table-demo__line">名称：{{ row.name }}</p>
						<p class="table-demo__line">说明：{{ row.desc }}</p>
					</div>
				</template>
			</TableColumn>
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="name" label="名称" />
		</Table>
		<p class="table-demo__result">已展开：{{ expanded }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const expanded = ref('条目 2');
const tableData = ref(Array.from({ length: 3 }, (_, index) => ({
	id: index + 1,
	date: `2011-11-0${index + 1}`,
	name: `条目 ${index + 1}`,
	desc: `这是条目 ${index + 1} 的说明文字，用于展示较长内容的换行与截断。`
})));

const handleExpandChange = ({ expandedRows }) => {
	expanded.value = expandedRows.map(row => row.name).join('、') || '无';
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__detail {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 12px 0;
}

.table-demo__line,
.table-demo__result {
	margin: 0;
}
</style>
```
:::

#### 编辑展开内容与切换渲染模式

展开区使用普通表单编辑行对象，表格名称同步更新。增加备注会改变展开区高度，可在三种模式下观察布局；删除行直接更新 `data`。`default-expand-all` 让未操作过的行默认展开。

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
	<div class="table-demo">
		<div class="table-demo__row">
			<RadioGroup v-model="mode">
				<Radio value="normal">普通</Radio>
				<Radio value="height">固定高度虚拟化</Radio>
				<Radio value="virtualized">外部视口虚拟化</Radio>
			</RadioGroup>
			<Button :disabled="!rows.length" @click="handleToggle">展开 / 收起首行</Button>
		</div>
		<Table
			ref="table"
			:data="rows"
			:height="mode === 'height' ? 300 : undefined"
			:virtualized="mode === 'virtualized'"
			default-expand-all
			primary-key="id"
			border
		>
			<TableColumn type="expand">
				<template #default="{ row }">
					<div class="table-demo__detail">
						<Input v-model="row.name" class="table-demo__input" />
						<p v-for="(remark, index) in row.remarks" :key="index" class="table-demo__line">{{ remark }}</p>
						<Button @click="handleAddRemark(row)">增加备注</Button>
					</div>
				</template>
			</TableColumn>
			<TableColumn prop="name" label="名称" min-width="180" />
			<TableColumn label="操作" width="100">
				<template #default="{ row }">
					<Button type="text" @click="handleDelete(row)">删除</Button>
				</template>
			</TableColumn>
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Input, Radio, RadioGroup, Table, TableColumn } from '@deot/vc';

const mode = ref('normal');
const table = ref();
const rows = ref([
	{ id: 1, name: '条目 1', remarks: ['展开内容可编辑，行高随内容变化。'] },
	{ id: 2, name: '条目 2', remarks: ['点击左侧箭头查看详情。'] }
]);

const handleToggle = () => {
	table.value.toggleRowExpansion(rows.value[0]);
};

const handleAddRemark = (row) => {
	row.remarks.push(`新增备注 ${row.remarks.length + 1}`);
};

const handleDelete = (row) => {
	rows.value = rows.value.filter(item => item.id !== row.id);
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.table-demo__detail {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 8px;
	padding: 12px 0;
}

.table-demo__input {
	max-width: 240px;
}

.table-demo__line {
	margin: 0;
}
</style>
```
:::

进阶示例：[树形数据](./examples/tree.vue)、[展开行](./examples/expand.vue)。

### 拖拽排序

`draggable` 可以是布尔值或数组 `[行, 列]`：`true` 等于 `[true, false]`，只开启整行拖拽；拖动表头调整列顺序见下方「列拖拽」。

行拖拽支持两种方式，可以同时开启：

- **整行拖拽**：设置 `draggable`（或数组的第一项）后，按住行内任意位置拖动，整行显示 `move` 光标。从输入框、按钮、链接、复选框、展开图标上按下时不会发起拖拽；单元格里自定义的其他交互元素加上 class `vc-drag-ignore`，从它（及其内部）按下也不会发起拖拽。
- **锚点拖拽**：添加 `type="drag"` 的 `TableColumn`，只能从这一列的把手（浅色的 `drag` 图标）拖动。自定义把手时，给元素加上 `vc-table__drag-handle` 类名即可。
- 两者同时开启时，整行不显示 `move` 光标，由把手提示可拖动；按住行内其它位置仍可拖动。
- 与展开列（`type="expand"`）、树形列同时使用时，把 `drag` 列放在它们之前。

`allow-drag` 决定能否拖动，`allow-drop` 决定能否放到落点；拖动开始、结束时分别触发 `block-dragstart`、`block-dragend`（`dropped` 表示是否按新顺序放下）。

拖拽以**块**为单位。普通表格一行一块；`get-span` 纵向合并在一起的几行是一块，会整体移动，落点只在块与块之间。

- 移动超过 4px 才开始拖拽，单纯的点击、勾选不受影响。按 Esc 取消。
- 拖动时被拖的块变暗，插入线标出落点，跟随行随指针上下移动。
- 指针靠近表体上下边缘时自动滚动：设置了 `height`/`max-height` 时滚动表体，流式高度时滚动外层的滚动容器或窗口。
- 触摸设备上，从把手按下可以直接拖动；整行拖拽需要长按约 300ms，长按前移动视为滚动。

非树形表格不会修改传入的数组（树形表格见下方「树形表格」）：

- 松手且顺序变化时，表格立即按新顺序显示，再依次发出 `update:data`（新数组，行对象的引用不变）与 `block-drop`。不绑定 `v-model:data` 也生效；需要拿到新顺序时绑定它。`get-span` 里读取了外部的数据（如比较上一行的分组）时也要绑定，写回后按新顺序重新合并。
- 不允许的落点用 `allow-drop` 拦截，松手后行回到原位。
- 需要先调用接口时，不用 `v-model`，在 `block-drop` 里处理：成功后写回 `rawData`；失败时把原来的顺序写回去（`rows.value = [...rows.value]`，要换成新的数组），行回到原位。
- 写回拖拽得到的新顺序或拖拽前的顺序（包括它们的副本）时，选中项、当前行、展开状态都会保留；其它情况下传入新数组，仍按原有规则清空选中项。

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
	<div class="table-demo">
		<p class="table-demo__result">{{ message }}</p>
		<Table
			v-model:data="tableData"
			primary-key="id"
			draggable
			:allow-drag="allowDrag"
			:allow-drop="allowDrop"
			@block-dragstart="handleDragstart"
			@block-drop="handleDrop"
			@block-dragend="handleDragend"
		>
			<TableColumn type="drag" />
			<TableColumn prop="name" label="名称" width="180" />
			<TableColumn prop="date" label="日期" width="180" />
			<TableColumn prop="desc" label="说明" />
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const message = ref('按住行内任意位置或左侧把手拖动；「锁定」的行不可拖动，也不能放到最前');
const tableData = ref([
	{ id: 1, name: '条目 1', date: '2011-11-01', desc: '条目 1 的说明' },
	{ id: 2, name: '条目 2', date: '2011-11-02', desc: '条目 2 的说明' },
	{ id: 3, name: '条目 3（锁定）', date: '2011-11-03', desc: '条目 3 的说明', locked: true },
	{ id: 4, name: '条目 4', date: '2011-11-04', desc: '条目 4 的说明' }
]);

const allowDrag = ({ rows }) => !rows[0].locked;
const allowDrop = ({ to }) => to.index !== 0;

const handleDragstart = ({ rows }) => {
	message.value = `开始拖动：${rows[0].name}`;
};

const handleDrop = ({ rows, from, to }) => {
	message.value = `${rows[0].name}：${from.index} → ${to.index}`;
};

const handleDragend = ({ dropped }) => {
	!dropped && (message.value = '已取消或顺序未变');
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

#### 树形表格

树形表格按行拖拽，被拖行连同子孙一起移动，可以跨层级：

- 行的上 / 下四分之一落在与相邻行之间的间隙；中间一半表示成为该行的子行（追加到末尾），此时框住目标行。
- 子树末尾的间隙可以接在多个层级，由指针在树形列上的横向位置决定，插入线缩进到对应层级。
- 不能拖进自身或自己的子孙；没有主键值的行、尚未加载的懒加载节点（`lazy-tree` 下带 `hasChildren`）不能作为子行的目标，中间区域按上下两半处理。
- 放进收起的节点或叶子行时，目标节点随之展开；叶子行会新建子行数组（字段名随 `key-value`）。
- 同时配置了 `get-span` 时不能拖拽；本地排序期间也不能拖拽。

树形表格先**原地修改**数据（与 Tree 组件一致），再发出事件：

- 被拖行从原兄弟数组中移除，插入到新父行的子行：根级为 `data`，子级为父行的 `children`，懒加载的子行为 `load-expand` 返回的数组。传入的数据不能是只读（`readonly`）的。`lazy-tree` 下由数据提供子行的节点被移空后，它的 `hasChildren` 会被置为 `false`，成为叶子行，不再按懒加载节点加载。
- 之后发出 `update:data` 与 `block-drop`。`update:data` 为根数组的副本（与非树形表格一致，总是新数组；嵌套的子行数组仍是原地修改的同一批对象），使用 `v-model:data` 时写回即可；不写回时数据也已经修改。
- `block-drop` 的 `from` / `to` 为移动前后的位置 `{ parent, index }`（`parent` 为 `null` 表示根级，`index` 为兄弟行中的下标），可据此调用接口保存。
- 行对象的引用不变，写回 `update:data` 发出的数组（包括异步写回）时选中项、当前行、展开状态都会保留。数据已原地修改，写回它的副本与普通的新数组无法区分，按新数据处理（清空选中项）；`expand-selectable` 为 `false` 时，被移成子行的已选中行会移出选中项。
- 需要限制落点时使用 `allow-drop`，例如只允许同级：`({ from, to }) => from.parent === to.parent`。[Tree](../tree) 的 `allow-drop` 同样带 `position` / `from` / `to`（`parent` 为 TreeNode），这类判断两个组件通用。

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
	<div class="table-demo">
		<p class="table-demo__result">{{ message }}</p>
		<Table
			v-model:data="tableData"
			primary-key="id"
			draggable
			default-expand-all
			@block-drop="handleDrop"
		>
			<TableColumn type="drag" />
			<TableColumn prop="name" label="名称" width="240" />
			<TableColumn prop="date" label="日期" />
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const message = ref('拖到行的中间成为子行；子树末尾按横向位置选择层级');
const tableData = ref([
	{
		id: 1,
		name: '分组 A',
		date: '2011-11-01',
		children: [
			{ id: 11, name: '条目 A-1', date: '2011-11-02' },
			{ id: 12, name: '条目 A-2', date: '2011-11-03' }
		]
	},
	{ id: 2, name: '分组 B', date: '2011-11-04', children: [{ id: 21, name: '条目 B-1', date: '2011-11-05' }] },
	{ id: 3, name: '分组 C', date: '2011-11-06' }
]);

// 数据已原地修改（v-model 写回根数组的副本），这里按 from / to 保存
const handleDrop = ({ rows, from, to }) => {
	const place = ({ parent, index }) => `${parent ? parent.name : '根级'}[${index}]`;
	message.value = `${rows[0].name}：${place(from)} → ${place(to)}`;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

#### 列拖拽

`:draggable="[false, true]"`（或 `[true, true]`，行、列同时开启）后，按住表头拖动可以调整列顺序：

- 移动超过 4px 才开始拖拽，按 Esc 取消；触摸设备上需要长按约 300ms。从排序、筛选、提示图标、复选框以及带 class `vc-drag-ignore` 的元素上按下，或在表头右缘的列宽拖拽区按下时，不会发起列拖拽。
- `selection`、`index`、`expand`、`drag` 等结构列不能拖动，也不作为落点。
- 只在同一父级内调整：多级表头下，分组表头连同子列一起移动，分组内的列只在所属分组内移动；左固定、右固定与不固定的列只在各自的分组内调整。
- 拖动时被拖的列变暗，竖向插入线标出落点，跟随块随指针横向移动；拖动不固定的列时，指针靠近表体左右边缘会横向自动滚动。
- 新顺序在表格内部生效，并经 `update:columnLayout` 发出新的列布局，之后依次发出 `column-drop`、`column-dragend`。不绑定 `v-model:column-layout` 也能拖动；绑定后可以保存、恢复列顺序（见[列布局](#列布局)）。
- `allow-drag` / `allow-drop` 与行拖拽共用，参数中的 `type` 区分行（`'block'`）与列（`'column'`）；行、列同时开启时请按 `type` 分别处理。
- 树形表格的缩进与展开图标显示在第一个普通列；把别的列拖到它之前后，缩进与展开图标会移到新的第一个普通列。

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
	<div class="table-demo">
		<p class="table-demo__result">顺序：{{ columns.map(item => item.label || item.type).join(' / ') }}</p>
		<Table
			v-model:column-layout="columns"
			:data="tableData"
			:draggable="[false, true]"
			:allow-drag="allowDrag"
			border
			@column-dragstart="handleDragstart"
			@column-drop="handleDrop"
			@column-dragend="handleDragend"
		>
			<TableColumn type="selection" />
			<TableColumn prop="name" label="名称（锁定）" width="140" />
			<TableColumn prop="date" label="日期" width="140" />
			<TableColumn prop="desc" label="说明" />
		</Table>
		<p class="table-demo__result">事件：{{ message }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

// v-model:column-layout 回填为 { key, label, prop, type, hidden, fixed, width } 的列表，可以保存下来恢复列顺序
const columns = ref([]);
const message = ref('-');
const tableData = ref([
	{ id: 1, name: '条目 1', date: '2011-11-01', desc: '条目 1 的说明' },
	{ id: 2, name: '条目 2', date: '2011-11-02', desc: '条目 2 的说明' }
]);

const allowDrag = ({ type, column }) => type !== 'column' || column.prop !== 'name';

const handleDragstart = ({ column }) => {
	message.value = `column-dragstart（${column.label}）`;
};

const handleDrop = ({ column, position, targetColumn }) => {
	message.value = `column-drop（${column.label} → ${targetColumn.label} ${position}）`;
};

const handleDragend = ({ dropped }) => {
	message.value += `，column-dragend（dropped: ${dropped}）`;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

完整示例：

- [拖拽排序：整行 / 把手 / 虚拟滚动 / 合并块 / 异步确认 / 展开行 / 滚动容器](./examples/drag.vue)
- [树形表格拖拽：嵌套 / 懒加载 / 只允许同级 / 虚拟滚动](./examples/drag-tree.vue)
- [列拖拽：v-model:column-layout / 固定列与横向滚动 / 多级表头 / allowDrag、allowDrop / 行列同时拖拽](./examples/drag-column.vue)

### 过渡动画

设置 `animated` 后，增删、排序、筛选、展开收起、拖拽落下时，行从原处滑到新的位置，移除的行原地淡出，新增的行淡入；列换位、显隐、固定变化时整列平移。连续操作从当时的位置继续，途中可以照常滚动、点击。默认关闭，可以通过[全局配置](../vc/README.md#过渡动画全局配置)统一开启。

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
	<div class="table-demo">
		<div class="table-demo__row">
			<Button @click="handleInsert">插入到第 2 行</Button>
			<Button @click="handleSort">按数量排序</Button>
			<Button @click="handleRefetch">重新请求</Button>
			<Button @click="isNoteFirst = !isNoteFirst">说明列换位</Button>
			<Switch v-model="isAnimated" />
			<span>animated</span>
		</div>
		<Table :data="rows" :columns="columns" :animated="isAnimated" primary-key="id" border />
	</div>
</template>

<script setup>
import { computed, h, ref } from 'vue';
import { Button, Switch, Table } from '@deot/vc';

let id = 0;
const createRow = () => {
	id++;
	return { id, name: `条目 ${id}`, count: (id * 37) % 100, note: `条目 ${id} 的说明` };
};
const rows = ref(Array.from({ length: 6 }, createRow));
const isAnimated = ref(true);
const isNoteFirst = ref(false);

const handleInsert = () => (rows.value = rows.value.toSpliced(1, 0, createRow()));
const handleSort = () => (rows.value = rows.value.toSorted((a, b) => a.count - b.count));
// 对象全是新的，按 primaryKey 认出同一行
const handleRefetch = () => (rows.value = rows.value.slice(1).map(row => ({ ...row })));
const handleDelete = row => (rows.value = rows.value.filter(item => item.id !== row.id));

const columns = computed(() => {
	const list = [
		{ prop: 'name', label: '名称', width: 140 },
		{ prop: 'count', label: '数量', width: 100 },
		{ prop: 'note', label: '说明', width: 200 }
	];
	isNoteFirst.value && list.unshift(list.pop());
	return [
		...list,
		{ label: '操作', width: 100, renderCell: ({ row }) => h(Button, { type: 'text', onClick: () => handleDelete(row) }, () => '删除') }
	];
});
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

- 行按 `primaryKey` 对应；没有设置时按数据对象本身对应，**每次都返回新对象（如重新请求）又没有 `primaryKey` 时没有过渡**。
- 没有 `primaryKey` 时，同一位置换成了新对象、原来的对象不在了，算作原地更新：行保持不动，其中的输入框不丢焦点。
- `primaryKey` 必须有值且不重复：未保存的行 `id` 都是空的，不能直接用它；改用临时生成的标识，或不设置。
- 只处理看得见的行，耗时不随数据量增长；从屏幕外移入、移出的行从表格边缘开始或结束。
- 以下情况直接显示结果：首次加载与翻页（前后没有共同的行）、`loadData` 追加、表格不可见、系统开启了“减少动态效果”。
- 拖拽途中与拖动调整列宽、行高时不播放，落下后才开始。

- [增删、排序、筛选、展开、列换位的过渡（高度模式、内容、行数可切换）](./examples/animated.vue)

### 外部视口虚拟化

当 Table 位于页面或已有 Scroller 的正常文档流中，又需要渲染大量数据时，可以在不设置 `height`/`max-height` 的前提下启用 `virtualized`；`recycle-list-options` 透传给内部虚拟列表，例如调大 `overscan`（见「快速滚动时的露白」）：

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
	<div class="table-demo">
		<p class="table-demo__result">已构建 {{ loadState.loaded }} / {{ tableData.length }} 行</p>
		<div class="table-demo__viewport">
			<p class="table-demo__result">外部容器的前置内容：向下滚动查看 300 行数据。</p>
			<Table
				virtualized
				lazy-tail
				primary-key="id"
				:data="tableData"
				:recycle-list-options="{ overscan: 300 }"
				@load-change="handleLoadChange"
			>
				<TableColumn prop="name" label="名称" width="150" />
				<TableColumn prop="description" label="说明" min-width="200" />
				<template #append>
					<p class="table-demo__result">所有行已构建。</p>
				</template>
			</Table>
			<p v-if="loadState.isEnd" class="table-demo__result">外部容器的后置内容</p>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const loadState = ref({ isEnd: false, loaded: 0 });
const tableData = Array.from({ length: 300 }, (_, index) => ({
	id: index + 1,
	name: `条目 ${index + 1}`,
	description: 'Table 未设置高度，滚动由外层容器承载。'
}));

const handleLoadChange = (state) => {
	loadState.value = state;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__viewport {
	display: flex;
	flex-direction: column;
	gap: 16px;
	height: 320px;
	overflow: auto;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

纵向主轴由最近的外部 VC Scroller/原生滚动祖先承载，找不到时使用 Window；Table 内部仍承载横向滚动，并继续同步表头、表体、合计行和固定列。

```text
Window / Scroller
├── 其他头部内容
├── TableHeader
├── 虚拟化 TableBody
├── TableFooter / Summary
└── 其他尾部内容
```

- 前置内容只改变 Table 在外部容器中的绝对位置，不进入虚拟行 position。
- TableBody 的虚拟占位高度参与正常文档流，后置内容会随数据增长自然后移。
- 可见范围和加载边界使用 Table 自身区域；外部尾部内容不计入 Table 边界。
- 动态行高、fixed columns、summary、append、empty、selection、expand、hover 等功能沿用固定高度虚拟表格的现有语义。
- 数据变化、行尺寸变化、表格宽度变化都会自动处理：虚拟行由内部 RecycleList 按需测量，吸底 dock（横向滚动条 + 合计行）随行尺寸变化自动刷新。只有外部前置内容发生无法自动观察的位置变化时，才需要调用 `refreshLayout()`。

渲染模式优先级如下（只看 `virtualized` 的行项，列项见「横向虚拟化」）：

| 配置 | 渲染路径 |
| --- | --- |
| 存在 `loadData` | 始终为 RecycleList，见「触底加载」 |
| 存在 `height` | 现有固定高度 RecycleList；`virtualized` 不改变行为 |
| 无 `height`、存在 `max-height` | 一次渲染全部行，表体在 `max-height` 内滚动；忽略 `virtualized` |
| 无 `height`/`max-height`、`virtualized` 的行项为 `true` | 外部 viewport RecycleList |
| 无高度且行项为 `false` | 一次渲染全部行，高度由内容撑开 |

同时传入 `height` 和 `max-height` 时继续由 `height` 优先。

#### 快速滚动时的露白

外部视口虚拟化的纵向滚动由页面或外层容器的原生滚动承载，scroll 事件晚于实际滚动，新行会晚一帧出现：极快地滚动时，表体边缘可能短暂露白，拖动滚动条通常不会。设置了 `height` 的表体由滚轮驱动，行与滚动位置在同一帧更新，不受影响。

视口外预渲染的距离 `overscan` 默认为 `50`，可以经 `recycle-list-options` 调大，代价是多渲染视口外的行，由业务按行的轻重与滚动习惯取舍。下面是一组实测参考（生产构建，500 行，行高 96px，单元格含多段文本截断）：

| `overscan` | 静止时渲染的行数 | 6000px/s 快速滚动 | 12000px/s 极快滚动 |
| --- | --- | --- | --- |
| `50`（默认） | 11 | 约一半的帧露白 | 大部分帧露白 |
| `300` | 17 | 不露白 | 少量帧露白 |
| `450` | 18 | 不露白 | 偶发一帧 |

- 建议：外部视口虚拟化时按需设为 `300`～`450`，设置了 `height` 时保持默认即可。
- 同样的距离，行越矮对应的行数越多；也可以改用按行数计的 `bufferCount`。
- 性能较弱的设备上主线程跟不上滚动，调大 `overscan` 只能减少、不能完全消除极快滚动时的露白。

```vue
<Table virtualized :recycle-list-options="{ overscan: 450 }" :data="rows" />
```

#### Affix 兼容性

下面在预览窗口内滚动页面，表头吸顶，合计行和横向滚动条吸底。Table 本身未设置 `height`，因此吸附与外部视口虚拟化可以同时生效。

:::playground
<!--
<config lang="json5">
{
	local: false,
	viewport: [800, 360],
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="table-demo">
		<p class="table-demo__result">向下滚动：表头与合计行保持可见。</p>
		<Table :data="rows" virtualized affix show-summary primary-key="id" border>
			<TableColumn prop="name" label="名称" width="180" fixed="left" />
			<TableColumn prop="description" label="说明" min-width="500" />
			<TableColumn prop="value" label="数值" width="140" />
		</Table>
		<p class="table-demo__result">表格结束，吸附范围也随之结束。</p>
	</div>
</template>

<script setup>
import { Table, TableColumn } from '@deot/vc';

const rows = Array.from({ length: 60 }, (_, index) => ({
	id: index + 1,
	name: `条目 ${index + 1}`,
	description: '滚动页面查看吸附；横向滚动时左侧名称列保持固定。',
	value: index + 1
}));
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

表头、底部 dock 的吸附直接复用 Affix 组件（不改用 CSS Sticky）：

- 底部 dock 由横向滚动条和合计行组成，`affix` 的 bottom 项作用于整个 dock。流式高度下横向滚动条挂在 dock 顶部（表体底部 / 合计行顶部），宽度与表体一致；没有合计行时，dock 里只有横向滚动条。
- Window 下继续使用当前默认的 `fixed: true` 行为。
- 外层为 VC Scroller 时，使用 `fixed` 模式，并通过 `offset` 指定 Scroller 视口到窗口边缘的距离（见下方示例）。`fixed: false` 要求 Affix 与 Scroller 之间没有定位元素，而 Table 根节点为 `position: relative`，因此不适用。
- `boolean`、`[top, bottom]`、`object` 的解释和 `refreshAffix()` 方法保持不变。
- 表格自成层叠上下文：`affix` 配置里的 `zIndex` 只在表格内部比较，不影响与页面其他元素的遮挡关系；需要整体抬高时给 Table 设置 `z-index`。
- 吸附范围默认限定为表体（`target` 为本表格的 `.vc-table__body-wrapper`）：表头不越过表体底部、底部 dock 不越过表体顶部，表格滚出后随之离开；可在配置对象中传入 `target` 覆盖。
- Table 设置了 `height`/`max-height` 时，`affix` 仍按原规则强制失效，横向滚动条仍位于表格底部。

流式高度下横向滚动条与合计行的吸底行为：

| showSummary | affix bottom | 结果 |
| --- | --- | --- |
| 否 | 开 | 只有横向滚动条吸底 |
| 否 | 关 | 横向滚动条在表体底部，不吸底 |
| 是 | 开 | 横向滚动条与合计行一起吸底，滚动条在合计行顶部 |
| 是 | 关 | 都不吸底 |

横向滚动条与表格其余部分一样，鼠标悬停在表格上（包括已吸底的 dock）时显示。

外层为 VC Scroller 时，Affix 按窗口定位，两端的 `offset` 需要按 Scroller 视口计算，并在窗口滚动、尺寸变化后重新计算：

```js
import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';

const scrollerRef = ref(); // <Scroller ref="scrollerRef">
const tableRef = ref(); // <Table ref="tableRef" :affix="[{ offset: offsets.top }, { offset: offsets.bottom }]" />
const offsets = reactive({ top: 0, bottom: 0 });

const updateOffsets = () => {
	const rect = scrollerRef.value.wrapper.getBoundingClientRect();
	offsets.top = Math.max(0, rect.top);
	offsets.bottom = Math.max(0, window.innerHeight - rect.bottom);
	nextTick(() => tableRef.value.refreshAffix());
};

onMounted(() => {
	updateOffsets();
	window.addEventListener('scroll', updateOffsets);
	window.addEventListener('resize', updateOffsets);
});

onBeforeUnmount(() => {
	window.removeEventListener('scroll', updateOffsets);
	window.removeEventListener('resize', updateOffsets);
});
```

已知限制：Affix 的活动范围按窗口边缘判断，表格滚出 Scroller 顶部或底部附近时，吸附中的表头 / dock 可能短暂画到 Scroller 之外；另外吸附后为 `position: fixed`，页面自身横向滚动时不会跟随。

#### 延迟展示尾部内容

表体的首批行（`batchCount` 行）先测量，其余的行随后按平均行高构建，`append` 与表格之后的页面内容会先靠上、再被推下去。`lazy-tail` 让 `append` 等数据全部进入虚拟列表后再出现；页面上的后置内容可以通过 `load-change` 跟上，`loaded` 可用来展示构建进度：

```vue
<Table virtualized lazy-tail :data="rows" @load-change="loadState = $event">
	<template #append>…</template>
</Table>

<section v-show="loadState.isEnd">页面后置内容</section>
<p>已构建 {{ loadState.loaded }} / {{ rows.length }} 行</p>
```

- `load-change` 只对外单向推送，没有对应属性。内部虚拟列表以 `disabled` 直接接收 `data`，此时 `isEnd` 表示数据已全部构建并完成布局。
- 挂载即推送一次，之后每批行构建并完成布局后推送一次：首批一次，其余的行一次。`loaded` 按行计：合并单元格的多行都计入，树形表格为展开后的可见行。
- 设置了 `row-height` 时行高已知，首批也不必测量，全部行一次构建完成，只推送一次，`loaded` 直接等于全部行数（`row-height` 为函数时，需对所有行都给出高度）。
- 普通表格（未设置 `height` 且未启用 `virtualized`）一次渲染完，挂载即推送 `isEnd: true`，`loaded` 为全部行数并随行数变化，同样的写法依然成立。
- 合计行不受 `lazy-tail` 影响。

完整示例：

- [外部视口：Window / VC Scroller，前置内容—虚拟 Table—后置内容](./examples/virtualized.vue)
- [富单元格的性能对照（最多 10 万行，固定行高、bufferCount、滚动容器、过渡动画）](./examples/virtualized-performance.vue)

### 触底加载

`load-data` 在表体滚到底部时请求下一页，返回的行追加在 `data` 之后；参数与返回值同 [RecycleList](../recycle-list/README.md#loaddata-契约)。下例共 60 行、每页 20 行，第 2 页首次请求失败，点提示重试；点「数值」表头换排序后调用 `reset()` 从第 1 页重新加载。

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
	<div class="table-demo">
		<p class="table-demo__result">已加载 {{ loadState.loaded }} 行{{ loadState.isEnd ? '，没有更多' : '' }}</p>
		<Table
			ref="tableRef"
			v-model:sort="sort"
			:load-data="loadData"
			:height="320"
			primary-key="id"
			@load-change="loadState = $event"
			@sort-change="tableRef.reset()"
		>
			<TableColumn prop="name" label="名称" width="150" />
			<TableColumn prop="value" label="数值" width="120" sortable />
			<TableColumn prop="description" label="说明" min-width="200" />
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const TOTAL = 60;
const tableRef = ref();
const sort = ref({});
const loadState = ref({ loaded: 0 });

// 模拟后端：按条件排好序再分页
const query = (start, size) => {
	const direction = sort.value.order === 'descending' ? -1 : 1;
	const all = Array.from({ length: TOTAL }, (_, index) => ({
		id: index + 1,
		name: `条目 ${index + 1}`,
		value: (index * 37) % 61,
		description: '滚到底部加载下一页'
	}));
	sort.value.order && all.sort((a, b) => (a.value - b.value) * direction);
	return all.slice(start, start + size);
};

let isFailed = false;
const loadData = async ({ page, loaded }) => {
	await new Promise(resolve => setTimeout(resolve, 600));
	if (page === 2 && !isFailed) {
		isFailed = true;
		throw new Error('加载失败');
	}
	const data = query(loaded, 20);
	return { data, finished: loaded + data.length >= TOTAL };
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

三种滚动方式都支持，传入 `load-data` 后表体始终是虚拟列表：

| 配置 | 滚动与触底 |
| --- | --- |
| `height` | 表体滚动 |
| `max-height` | 行少时随内容撑高，超过后表体滚动 |
| 都不设置 | 由外层 VC Scroller、原生滚动祖先或 Window 滚动，不需要再设 `virtualized` |

- `loadData({ page, loaded })`：`page` 从 1 开始；`loaded` 为已有的行数，树形表格为根行数。返回行数组或 `{ data, finished }`，不给 `finished` 时空页即结束。挂载时请求第 1 页，内容不足一屏时自动接着请求。
- 行由表格保存，不绑定 `data` 也能使用；需要读写已加载的行时绑定 `v-model:data`，每次追加后发出完整的新数组。`data` 的初始值视为已加载的行。
- 追加时选中项、当前行、展开状态、选中区域都保留。业务自己换成别的数组时，与不使用 `load-data` 时一样按新数据处理。
- 排序、筛选由后端完成：条件变化后调用 `reset()`，清空并从第 1 页重新加载；`reset(true)` 保留旧的行直到第 1 页返回。`reset` 之前发出、之后才返回的请求作废。
- 请求失败（`loadData` 抛出或返回被拒绝的 Promise）时，底部显示「加载失败，点击重试」，点击后重新请求同一页；错误照常向外抛出，可在 `loadData` 里自行提示或上报。
- 提示的内容、触发距离经 `recycle-list-options` 设置：`renderLoading`、`renderError`（参数 `{ retry, mobile }`）、`renderComplete`、`threshold`。不想显示「已全部加载」时用 `{ renderComplete: () => null }`，不占位。没有数据时显示表格自己的空状态。
- `load-change` 的 `isEnd` 表示远程没有更多，配合 `lazy-tail` 可让 `append` 等全部加载完再出现。`append` 在底部提示之后。
- 合计、表头全选、导出只包含已加载的行。没有高度时，表格后面的内容会被新加载的行往下推，建议等 `isEnd` 后再展示。
- `load-data` 加载的是下一页根行，某一行的子行用 `load-expand`，两者可同时使用。

完整示例：

- [触底加载：height / max-height / Window / 外层 Scroller，失败重试、不足一屏、合并、树形](./examples/load-data.vue)

### 横向虚拟化

列很多时，`virtualized` 传数组 `[行, 列]`，第二项为 `true` 时只渲染视区附近的列：横向滚动时视区左右各多渲染半个视区宽，滚出已渲染的范围才换一批列。固定列始终渲染。列项与纵向的三种模式（`height`、外部视口、普通流式）都可以叠加，`virtualized` 为 `true` 时等于 `[true, false]`，只作用于行。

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
	<div class="table-demo">
		<p class="table-demo__result">200 列 × 1000 行：横向、纵向都只渲染视区附近的格子。</p>
		<Table
			primary-key="id"
			border
			:fit="false"
			:height="320"
			:row-height="40"
			:virtualized="[false, true]"
			:data="rows"
			:columns="columns"
		/>
	</div>
</template>

<script setup>
import { Table } from '@deot/vc';

const STATUS = ['待处理', '进行中', '已完成', '已归档'];
const values = Array.from({ length: 200 }, (_, index) => ({ prop: `value${index}`, label: `数值 ${index + 1}`, width: 110 }));
// 配置写法：200 列不必在模板里 v-for
const columns = [
	{ prop: 'name', label: '名称', width: 120, fixed: 'left' },
	...values,
	{ prop: 'status', label: '状态', width: 90, fixed: 'right' }
];
const rows = Array.from({ length: 1000 }, (_, rowIndex) => {
	const row = { id: rowIndex + 1, name: `条目 ${rowIndex + 1}`, status: STATUS[rowIndex % 4] };
	values.forEach((column, index) => {
		row[column.prop] = (rowIndex * 31 + index * 17) % 1000;
	});
	return row;
});
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

- 列宽由 `width` / `min-width` 与 `fit` 的分配算出，不依赖内容，窗口按列偏移直接算出；表体由滚轮驱动，列与滚动位置在同一帧更新，不会露白。
- 表头、表体与合计行共用一个列窗口。多级表头的分组格、`get-span` 横向合并的格子只要与窗口相交就整格渲染。
- 普通流式表格（未设置 `height`，第一项为 `false`）换一批列要重渲染全部行，列和行都多时建议同时开启行虚拟化。
- 列拖拽与树形表格的行拖拽中，被拖动的列、树形列滚出窗口后仍然渲染，拖到边缘横向滚动时照常命中。
- 无障碍：开启后表格根节点带 `aria-colcount`，格子带 `aria-colindex`。
- 已知限制：未设置 `row-height` 时，行高由已渲染的列撑开，横向滚动到更高的单元格时行会随之变高（虚拟行按实测校正位置），建议固定行高；多行表头同理。页内查找、整表复制只覆盖已渲染的列，与纵向虚拟化相同。

完整示例：[列数、纵向模式、固定列、合并与分组表头的对照](./examples/virtualized-columns.vue)

### 合计与自定义统计

`show-summary` 默认显示一行合计：第一列为文案（随当前语言变化），其余各列对数字求和；树形表格只统计根行。`get-summary` 自定义合计，返回由行组成的数组，一项为一行，如 `[{ name: '本页', quantity: 5 }, { name: '全部', quantity: 86 }]`；只有一行时也是数组。

- 取值与表体相同：每一格按列的 `prop` 取行里的同名字段，支持 `info.value` 这样的路径，与字段的书写顺序、列的顺序无关。没有 `prop` 的特殊列用 `type`，如序号列为 `{ index: '合计' }`。
- 没有给出的列为空，多余的字段忽略，可以直接使用接口返回的合计。
- 值可以是字符串、数字或 VNode。
- 返回空数组时不显示合计行。
- `sum` 为各列默认求和的结果，结构与行相同，没有数字的列不在其中。只改文案或个别列时，在它的基础上覆盖：`[{ ...sum, name: '总计' }]`。

`get-summary-span` 合并合计行的单元格，规则与[合并单元格](#合并单元格)的 `get-span` 相同：返回 `[rowspan, colspan]` 或 `{ rowspan, colspan }`；`row` 为 `get-summary` 返回的那一行，`rowIndex` 为合计行自己的行号，从 0 起。`get-span` 只作用于表体。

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
	<div class="table-demo">
		<Checkbox v-model="isCustom">自定义多行合计</Checkbox>
		<Table
			:data="rows"
			:get-summary="isCustom ? getSummary : undefined"
			:get-summary-span="isCustom ? getSummarySpan : undefined"
			show-summary
			border
		>
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="group" label="分组" />
			<TableColumn prop="quantity" label="数量" />
			<TableColumn prop="value" label="数值" />
		</Table>
	</div>
</template>

<script setup>
import { h, ref } from 'vue';
import { Checkbox, Table, TableColumn } from '@deot/vc';

const isCustom = ref(false);
const rows = [
	{ name: '条目 A', group: '分组 1', quantity: 3, value: 36 },
	{ name: '条目 B', group: '分组 2', quantity: 2, value: 18 }
];
const getSummary = ({ data, sum }) => [
	// 沿用默认求和，只改部分列
	{ ...sum, name: `本页 ${data.length} 项`, value: sum.value.toFixed(2) },
	// 值可以是 VNode
	{ name: '全部 26 项', quantity: 86, value: h('b', '912.00') }
];
// 文案横跨前两列
const getSummarySpan = ({ columnIndex }) => (columnIndex === 0 ? [1, 2] : undefined);
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.table-demo > .vc-table {
	align-self: stretch;
}
</style>
```
:::

[合计行示例（行数、VNode、沿用求和、合并、固定列与各种高度模式可切换）](./examples/summary.vue)

### 合并单元格

`get-span` 返回 `[rowspan, colspan]` 或 `{ rowspan, colspan }`；参数 `rows` 为当前显示的行，合并内容相同的相邻行时用它比较，排序后仍然正确。此例将相邻两行的分组列合并；设置 `height` 后，合并块作为整体参与虚拟滚动。`row-height` 给出固定行高，虚拟化表格按行高直接算出尺寸，跳过测量。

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
	<Table :data="rows" :get-span="getSpan" :height="280" :row-height="44" primary-key="id" border>
		<TableColumn prop="group" label="分组" width="120" fixed="left" />
		<TableColumn prop="name" label="名称" min-width="180" />
		<TableColumn prop="status" label="状态" width="120" />
	</Table>
</template>

<script setup>
import { Table, TableColumn } from '@deot/vc';

const rows = Array.from({ length: 40 }, (_, index) => ({
	id: index + 1,
	group: `分组 ${Math.floor(index / 2) + 1}`,
	name: `条目 ${index + 1}`,
	status: index % 2 ? '状态 A' : '状态 B'
}));

const getSpan = ({ rowIndex, columnIndex }) => {
	if (columnIndex === 0) return rowIndex % 2 === 0 ? [2, 1] : [0, 0];
	return [1, 1];
};
</script>
```
:::

### 多级表头与文本截断

嵌套 `TableColumn` 形成分组表头。`header-line` 控制默认标题行数，`line` 控制默认单元格内容行数，截断后悬停可查看完整文本。`tooltip` 在表头显示帮助图标；`render-header` 与 `header` 插槽自定义表头，`formatter`、`render-cell` 与默认插槽自定义单元格内容（插槽优先；复制、导出只取 `formatter` 的文字），它们的排版由调用方负责。`resizable` 时拖动表头右缘调整列宽（边线左侧 8px、右侧 4px 内都可按下，悬停时边线高亮），松开且列宽有变化时生效并触发 `column-resize`；原地按下松开不算调整，也不触发 `header-click`。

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
	<div class="table-demo">
		<Table :data="rows" border resizable @column-resize="handleResize">
			<TableColumn prop="name" label="名称" width="100" fixed="left" />
			<TableColumn label="详细信息">
				<TableColumn prop="group" label="分组" width="120" tooltip="分组的说明" />
				<TableColumn prop="desc" label="详细说明（拖动列边缘调整宽度）" :header-line="2" :line="2" min-width="180" />
			</TableColumn>
			<TableColumn prop="value" width="120" :render-header="renderHeader" :formatter="formatter" />
			<TableColumn prop="name" width="120">
				<template #header="{ columnIndex }">插槽表头 {{ columnIndex }}</template>
			</TableColumn>
		</Table>
		<p class="table-demo__result">column-resize：{{ log }}</p>
	</div>
</template>

<script setup>
import { h, ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const log = ref('-');
const rows = [
	{ name: '条目 1', group: '分组 A', value: 12, desc: '这是一段较长的说明文字，用于展示两行截断与悬停提示；调整列宽后会重新判断是否需要提示。' },
	{ name: '条目 2', group: '分组 B', value: 3, desc: '较短的说明' }
];

const renderHeader = () => h('strong', 'renderHeader');
const formatter = ({ row }) => `${row.value} 项`;

const handleResize = ({ column, width, oldWidth }) => {
	log.value = `${column.label || column.prop}：${oldWidth} → ${width}`;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

### 调整行高

`resizable` 为 `[行高, 列宽]`：第一项开启后，拖动表体单元格的下缘调整这一行的行高，拖动时显示辅助线与当前行高，松开后生效并触发 `row-resize`。`get-span` 合并格的下缘调整它跨过的最后一行，显示的也是这一行的行高。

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
	<div class="table-demo">
		<Table
			:data="rows"
			:resizable="[true, true]"
			:row-height="getRowHeight"
			primary-key="id"
			border
			@row-resize="handleResize"
		>
			<TableColumn prop="name" label="名称" width="120" />
			<TableColumn prop="desc" label="说明（拖动单元格下缘调整行高）" :line="3" min-width="240" />
			<TableColumn prop="value" label="数值" width="100" align="right" />
		</Table>
		<p class="table-demo__result">row-resize：{{ log }}</p>
	</div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const log = ref('-');
// 保存调整过的行高，经 row-height 回填（如写入本地存储，下次打开时恢复）
const heights = reactive({});
const rows = Array.from({ length: 4 }, (_, i) => ({
	id: i + 1,
	name: `条目 ${i + 1}`,
	value: i * 7,
	desc: '这是一段较长的说明文字，拖高这一行后可以显示更多行内容，拖矮则按行数截断。'
}));

const getRowHeight = ({ row }) => heights[row.id] ?? 44;

const handleResize = ({ row, rowIndex, height, oldHeight }) => {
	heights[row.id] = height;
	log.value = `第 ${rowIndex + 1} 行：${oldHeight} → ${height}`;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

- `resizable` 为 boolean 时只作用于列宽，`resizable` 等于 `[false, true]`；缺省都不开启，不随 `border` 开启。
- 行高下限为 24px。调整后的行高按行记录：设置了 `primary-key` 时，数据刷新后同一行的行高仍保留；关闭第一项时清除。
- 需要持久化时，在 `row-resize` 中保存，再经 `row-height` 函数返回保存的值。
- 设置了 `row-height` 的虚拟化表格按调整后的行高算出尺寸；开启整行拖拽排序时，在下缘按下只调整行高，不发起拖拽排序；拖动结束后的 click 不触发 `row-click`。
- 触屏不支持调整行高与列宽。
- [行高拖拽示例（行高、纵向模式、合并、整行拖拽排序可切换）](./examples/row-resize.vue)

### 区域选择

开启 `range-selectable` 后，按下单元格即选中，拖动框选一个矩形区域，松开后触发 `range-change`。区域经 `v-model:ranges` 双向同步，每一项为 `{ start, end }`：`start` 是锚点（按下的格子），`end` 是对角，保留拖动方向。Ctrl / Cmd + C 把区域复制为制表符分隔的文本和 HTML 表格，可以直接粘贴进电子表格。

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
	<div class="table-demo">
		<Table
			v-model:ranges="ranges"
			:data="rows"
			:get-span="getSpan"
			primary-key="id"
			border
			range-selectable
			@range-copy="handleCopy"
		>
			<TableColumn type="index" label="序号" width="70" />
			<TableColumn prop="group" label="分组" width="100" />
			<TableColumn prop="name" label="名称" width="120" />
			<TableColumn prop="value" label="数值" width="100" align="right" />
			<TableColumn prop="status" label="状态" min-width="120" />
		</Table>
		<p class="table-demo__result">ranges：{{ JSON.stringify(ranges) }}</p>
		<p class="table-demo__result">range-copy：{{ copied }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Table, TableColumn } from '@deot/vc';

const ranges = ref([{ start: { rowIndex: 1, columnIndex: 2 }, end: { rowIndex: 3, columnIndex: 3 } }]);
const copied = ref('按 Ctrl / Cmd + C 复制');
const rows = Array.from({ length: 6 }, (_, i) => ({
	id: i + 1,
	group: `分组 ${Math.floor(i / 2) + 1}`,
	name: `条目 ${i + 1}`,
	value: i * 7,
	status: i % 2 ? '状态 A' : '状态 B'
}));

// 分组列两行合并：区域碰到合并格时扩展到包住整个合并块
const getSpan = ({ rowIndex, columnIndex }) => {
	if (columnIndex === 1) return rowIndex % 2 === 0 ? [2, 1] : [0, 0];
};

const handleCopy = ({ data }) => {
	copied.value = data.map(line => line.join(' | ')).join(' / ');
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.table-demo__result {
	margin: 0;
	word-break: break-all;
}
</style>
```
:::

- 指针：Shift + 按下从锚点扩展最后一个区域；Ctrl / Cmd + 按下追加一个区域（macOS 上按住 Ctrl 时不弹出右键菜单）。拖出表体边缘时自动滚动，区域终点随滚动继续变化；横向还能滚动时拖向固定列会先把列滚出来。
- 表头：按下叶子表头选整列，分组表头选其下全部叶子列，拖动扩展列；列可拖拽排序（`draggable` 第二项）时，移动超过阈值是列拖拽，原地点击是选列。`type="index"` 列：按下选整行、拖动扩展行，它的表头全选。
- 合并格：区域与 `get-span` 合并格相交时扩展到包住整个合并块，`ranges` 中的 `start` / `end` 即扩展后的两个对角。
- 起点：输入框、按钮等可交互元素和 `vc-drag-ignore` 上按下不发起；`selection`、`expand`、`drag` 列可以被区域经过，但不能作为起点。
- 键盘：最后一次按下在本表格内时生效，焦点在可编辑元素里时让出。方向键移动并收成单格，Shift + 方向键扩展，Ctrl / Cmd + 方向键跳到边缘；Tab / Shift + Tab 横向移动（行末换行，最后一格时交还给浏览器）；Ctrl / Cmd + A 全选；Esc 清空。移动后活动格滚进可视区。
- 复制：只复制普通列（`selection`、`index`、`expand`、`drag` 之外的列）；列 `formatter` 返回字符串或数字时取它的结果，否则取字段原值（`null`、`undefined` 记为空）。插槽内容不参与复制，需要时在 `range-copy` 中调用 `event.clipboardData.setData(...)` 覆盖。存在文字选区（如单元格里的输入框）时让给浏览器的原生复制。
- 数据：换成新的数组时清空区域；行数、列数变化时钳到边界，越界的区域丢弃；排序、展开收起保持行列位置（同电子表格）。
- 与整行拖拽（`draggable` 第一项）同时开启时，整行拖拽只能从 `type="drag"` 的把手列发起，按下其余单元格是区域选择。
- `rowIndex` 是渲染行（与 `cell-*` 事件的 `rowIndex` 相同，树形表格为展开后的可见行），`columnIndex` 是可见叶子列的下标。`MTable` 不支持。
- [区域选择示例（纵向模式、行列数、合并、固定列、整行拖拽可切换）](./examples/range-select.vue)

### 导出

`getSheet()` 按表格当前的列、表头和合并返回一份标准结构，不生成文件：表头、表体、合计行都是单元格文本（`string[][]`），`merges` 给出表头与表体的合并，`columns` 给出导出的列与实际列宽。CSV、Excel 由业务按需生成（如交给 SheetJS、exceljs），组件不内置。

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
	<div class="table-demo">
		<div class="table-demo__row">
			<Button @click="handleExport('visible')">导出可见行</Button>
			<Button @click="handleExport('selected')">导出勾选的行</Button>
		</div>
		<Table ref="table" :data="rows" :get-span="getSpan" primary-key="id" border show-summary>
			<TableColumn type="selection" width="48" />
			<TableColumn prop="group" label="分组" width="100" />
			<TableColumn label="详情">
				<TableColumn prop="name" label="名称" width="120" />
				<TableColumn prop="value" label="数值" width="100" align="right" />
			</TableColumn>
			<TableColumn label="操作" width="100">
				<template #default="{ row }">
					<Button size="small">查看 {{ row.id }}</Button>
				</template>
			</TableColumn>
		</Table>
		<pre class="table-demo__result">{{ csv }}</pre>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Table, TableColumn } from '@deot/vc';

const table = ref();
const csv = ref('点上方按钮导出为 CSV');
const rows = Array.from({ length: 4 }, (_, i) => ({
	id: i + 1,
	group: `分组 ${Math.floor(i / 2) + 1}`,
	name: `条目 ${i + 1}`,
	value: i * 7
}));

const getSpan = ({ rowIndex, columnIndex }) => {
	if (columnIndex === 1) return rowIndex % 2 === 0 ? [2, 1] : [0, 0];
};

const handleExport = (scope) => {
	const { header, body, footer } = table.value.getSheet({
		scope,
		// 「操作」列只有插槽，导出时补上文本
		formatter: ({ row, column }) => (column.label === '操作' ? `查看 ${row.id}` : undefined)
	});
	csv.value = [...header, ...body, ...footer].map(line => line.join(',')).join('\n');
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.table-demo__row {
	display: flex;
	gap: 8px;
}

.table-demo__result {
	margin: 0;
}
</style>
```
:::

- `scope` 决定导出哪些行：`visible`（缺省）为当前可见行；`all` 另含树形表格折叠的子行；`selected` 为勾选的行，按表格中的顺序；`range` 为选中区域（需 `range-selectable`），行列都按区域裁剪，规则同复制，没有区域时返回空结构。
- 列：缺省只导出普通列（`selection`、`index`、`expand`、`drag` 之外的列），`index: true` 带上序号列；`selection`、`expand`、`drag` 列不导出。隐藏的列不导出，顺序同界面（含列拖拽后的顺序）。
- 文本：同[区域选择](#区域选择)的复制——列 `formatter` 返回字符串或数字时取它的结果，否则取字段原值。只有插槽、没有 `prop` 的列导出为空，用 `getSheet` 的 `formatter` 补上：它的参数含 `value`（字段原值，序号列为序号）与 `label`（上述默认文本），返回字符串或数字时使用，否则用 `label`；树形表格可按 `level` 缩进。
- 表头：多级表头按表头格的跨行跨列写成合并，文本取 `label`（序号列缺省为 `#`）；`header`、`render-header` 渲染的内容不参与。
- 合并：`merges` 的行号按 `[...header, ...body, ...footer]` 叠在一起计，即电子表格里的位置；被合并覆盖的格子为空字符串。`get-span`、`get-summary-span` 的合并按导出的行列裁剪，文本取合并块左上角的格子（这一行未导出时也取，如只勾选了合并块的后两行）；`all`、`selected` 按全部展开后的行重新调用 `get-span`。
- 合计行：开启 `show-summary` 时导出全部合计行，取值同界面，VNode 取其中的文字（组件的内容取不到，为空）；默认合计的文案放在第一个导出的列。`range` 不含合计行。
- [导出示例（scope、index、formatter、树形、合计可切换，预览合并并转成 CSV）](./examples/sheet.vue)

### 空状态与尾部内容

`empty` 插槽优先于 `empty-text`，都没有时取全局 [`renderEmpty`](../vc/README.md#空状态全局配置)；`append` 插槽接在最后一行之后、合计行之前，表体有高度时随内容一起滚动；需要一直可见的内容放在表格外。空状态容器不接收指针事件，需要交互时可将操作按钮放在表格外。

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
	<div class="table-demo">
		<div class="table-demo__row">
			<Button @click="handleToggle">{{ isEmpty ? '载入数据' : '清空数据' }}</Button>
			<Checkbox v-model="isCustom">自定义空状态</Checkbox>
		</div>
		<Table :data="isEmpty ? [] : rows" empty-text="暂无条目">
			<TableColumn prop="name" label="名称" />
			<TableColumn prop="remark" label="备注" />
			<template v-if="isCustom" #empty>
				<span>没有匹配结果，请调整条件。</span>
			</template>
			<template v-if="!isEmpty" #append>
				<p class="table-demo__append">共 {{ rows.length }} 条，尾部可放说明或加载入口。</p>
			</template>
		</Table>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Checkbox, Table, TableColumn } from '@deot/vc';

const isEmpty = ref(true);
const isCustom = ref(false);
const rows = [{ name: '条目 1', remark: '备注内容' }];

const handleToggle = () => {
	isEmpty.value = !isEmpty.value;
};
</script>

<style scoped>
.table-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.table-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.table-demo__append {
	padding: 12px 16px;
	margin: 0;
}
</style>
```
:::

## 移动端

`MTable` 与 `Table` 结构相同，根节点另有标记类 `.vcm-table`（`.vc-table.vcm-table`），属性、事件、插槽和方法一致；`MTableColumn` 即 `TableColumn`。固定列、合并单元格、树形、展开行、虚拟滚动、过渡动画、合计行两端通用，不同之处见下文。数字长度按 750 稿，随 `--vc-rem` 缩放；底栏切换 `rem` 可查看不同屏宽下的效果。

下例可切换 `size`，排序点整个表头单元格循环切换，`divider` 显示横向分割线，被截断的备注点按查看全文。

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
	<div class="m-table-demo">
		<div class="m-table-demo__row">
			<MButton
				v-for="item in SIZES"
				:key="item"
				size="small"
				:type="size === item ? 'primary' : 'default'"
				@click="handleSize(item)"
			>
				{{ item }}
			</MButton>
		</div>
		<MTable :data="rows" :size="size" primary-key="id" divider>
			<MTableColumn type="selection" fixed="left" />
			<MTableColumn prop="name" label="名称" :width="160" fixed="left" />
			<MTableColumn prop="count" label="数量" :width="180" align="right" sortable="local" />
			<MTableColumn prop="remark" label="备注" :width="320" :line="1" />
			<MTableColumn prop="date" label="日期" :min-width="240" />
		</MTable>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MButton, MTable, MTableColumn } from '@deot/vc';

const SIZES = ['mini', 'small', 'medium', 'large'];
const size = ref('medium');
const rows = Array.from({ length: 8 }).map((_, index) => ({
	id: index + 1,
	name: `条目 ${index + 1}`,
	count: (index * 37) % 200,
	remark: `这是第 ${index + 1} 条的备注，内容较长时按行数截断并省略`,
	date: `2026-01-${String(index + 1).padStart(2, '0')}`
}));

const handleSize = (value) => {
	size.value = value;
};
</script>

<style scoped>
.m-table-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 32);
}

.m-table-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: calc(var(--vc-rem) * 16);
	padding-inline: calc(var(--vc-rem) * 32);
}
</style>
```
:::

### 单位

- 数字长度是 750 稿，按 `--vc-rem` 当前的 px 换算并取整（375 宽下 `width=200` 即 100px）：Table 的 `height`、`maxHeight`、`rowHeight`（含函数的返回值）、`indent`，TableColumn 的 `width`、`minWidth`。字符串（如 `'120px'`）两端都原样处理。
- `--vc-rem` 变化（旋转屏幕、视口跨过 480px、业务调整 `--rem`）时自动重新换算并重排。
- 默认值按 750 稿给出：未设置宽度的列最小宽度 `160`（桌面端 `80px`），`selection` / `index` / `expand` / `drag` 列宽 `96`（桌面端 `60px`），`indent` 为 `32`（桌面端 `16px`）。
- 事件与方法里的尺寸仍是实测的 px；`recycleListOptions` 的 `overscan`、`threshold` 两端都以 px 为单位。

### 交互

| 功能 | `Table` | `MTable` |
| --- | --- | --- |
| 滚动 | 滚轮 + 自绘滚动条 | 原生滚动与系统滚动条（内部为 `MScroller` / `MRecycleList`） |
| 排序 | 点整个表头单元格循环切换，或点上、下三角指定方向 | 点整个表头单元格循环切换；三角只作指示 |
| 筛选 | 图标下方的下拉面板 | 点图标从底部弹出（[MSelect](../select#移动端选择) 的弹层），标题为列的 `label`。单选第一项为「全部」，点选即生效；多选由底部的「确定」生效，「清空」后确定即取消筛选，选满 `max` 后其余选项置灰 |
| 截断提示（`line` / `header-line`） | 悬停弹出 | 点被截断的单元格或表头文字弹出；再点同一处、点别处、开始滚动时关闭 |
| 表头说明（`tooltip`） | 悬停图标弹出 | 点图标弹出；再点图标或点别处关闭 |
| 行悬停高亮 | 有 | 无；`cell-mouseenter` 等事件照常 |
| 调整列宽 | 拖动表头右缘 | 不支持，`resizable` 不生效 |
| 调整行高 | 拖动表体单元格下缘 | 不支持，`resizable` 不生效 |
| 拖拽排序 | 鼠标按下后拖动 | 把手（`type="drag"`）直接拖动；整行拖拽、列拖拽（表头）长按约 300ms 后拖动，未长按的滑动照常滚动，拖完不触发排序 |
| 吸顶 / 吸底（`affix`） | `Affix` | `MAffix`，配置对象里的数字 `offset` 为 750 稿 |

- `filter-options` 的 `data`、`max`、`modelValue`、`separator`、`numeric`、`icon`、`onChange`、`onUpdate:modelValue` 含义不变；`portalClass` 在移动端不生效。
- 表头与表体是两个横向滚动容器，表头跟随表体的滚动事件。触屏的原生滚动先于事件发生，快速横滑时表头会比表体滞后一帧（375 宽下以 1500px/s 滑动约差 25px），停下后对齐。

### 尺寸与局部变量

`size` 同时调整字号、行高与上下内边距（桌面端行高固定为 `20px`）。下表为 750 稿，375 宽下单行 medium 为 44px：

| `size` | 字号 | 行高 | 表头、单元格上下内边距 | 单行高度 |
| --- | --- | --- | --- | --- |
| `medium` | 28 | 40 | 24 | 88 |
| `large` | 30 | 44 | 28 | 100 |
| `small` | 26 | 36 | 18 | 72 |
| `mini` | 24 | 32 | 12 | 56 |

其余局部变量在 `.vcm-table` 上改写，可在外层或表格上用 `--vc-table-<参数>` 继续覆盖：

| 参数 | `MTable` 的值（750 稿） |
| --- | --- |
| cell-padding-x / edge-padding-x | `16` / `16`（文字离表格边缘 16px @375，与 MList 一致） |
| expand-icon-size / expand-icon-font-size / expand-icon-gap | `40` / `28` / `8` |
| expanded-padding | `24 32` |
| drag-handle-size / drag-handle-font-size | `40` / `36` |
| empty-height / empty-padding | `160` / `40` |
| footer-min-height | medium：`88`；其他尺寸：`auto` |
| th-icon-gap / tooltip-font-size | `8` / `30` |

排序三角随行高缩放，筛选图标与行等高、字号为 `32`，展开图标、拖拽把手、筛选图标的可点区域向外扩到整格。

## 主题与局部覆盖

下列颜色及阴影参数来自全局主题配置，单个表格可通过 `--vc-table-<参数>` 覆盖。筛选和排序分别使用 `--vc-table-filter-<参数>`、`--vc-table-sort-<参数>`；筛选弹层的覆盖样式需作用于弹层。尺寸等局部属性可在 Table 根节点设置对应的 CSS 变量。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-dark-extralight | 空状态、把手悬停；提示图标；筛选图标、筛选普通文字（table-filter）；排序图标悬停（table-sort） | 亮色：`#909399`；暗色：`#B9B9B9` |
| color-error | 必填标记、不允许拖入的线框 | `#F53F3F` |
| color-light-deepest | 展开图标及拖拽把手 | 亮色：`#C0C4CC`；暗色：`#626C80` |
| color-neutral-light | 边框、分隔线、列宽辅助线；筛选操作区分隔线（table-filter） | 亮色：`#EDEFF1`；暗色：`#3B4354` |
| color-primary | 激活排序/筛选、单选选中项、拖拽落点线、区域边框、调整尺寸的辅助线与表头右缘的悬停高亮 | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-primary-lighter | 树节点内部落点底色 | `rgb(45 140 240 / 20%)` |
| color-shadow-fixed | 固定列边缘阴影 | 亮色：`rgb(0 0 0 / 6%)`；暗色：`rgb(0 0 0 / 24%)` |
| background-color-light | 表头、合计、hover、当前行及关联高亮 | 亮色：`#F7F8FA`；暗色：`#2D3444` |
| background-color-lighter | 斑马纹 | 亮色：`#FAFAFA`；暗色：`#292F3E` |
| background-color-lightest | 表体、固定列、展开区、拖拽浮层 | 亮色：`#FFFFFF`；暗色：`#252B3A` |
| background-color-error-light | 不允许拖入的底色 | `rgb(245 63 63 / 15%)` |
| background-color-primary-light | 区域底色及对应表头、序号列的底色 | 亮色：`#E6F7FF`；暗色：`#273E5E` |
| color-neutral-deep | 勾选行的底色（8%）；筛选选项悬停的底色（10%，table-filter） | `#86909C` |
| foreground-color | 表体文字 | 亮色：`#080F20`；暗色：`#F8F8F8` |
| foreground-color-light | 表头、合计文字（可排序的表头悬停时为 `foreground-color`）；提示图标、筛选图标（table-filter）的悬停 | 亮色：`#667383`；暗色：`#C9C9C9` |
| foreground-color-inactive | 筛选禁用文字（table-filter）；未激活的排序图标（table-sort） | 亮色：`#C0C4CC`；暗色：`#737D8C` |
| box-shadow-floating | 拖拽浮层阴影 | 亮色：`0 4px 12px rgb(0 0 0 / 12%)`；暗色：`0 4px 12px rgb(0 0 0 / 32%)` |

### 局部

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| cell-padding-x | 相邻两列文字之间的留白（每格左右各一半） | `12px` |
| drag-handle-size / drag-handle-font-size | 拖拽把手的宽度（高度同行高）、图标字号 | `20px` / `16px` |
| dragging-opacity | 被拖动的行、列透明度 | `0.4` |
| edge-padding-x | 首末列外侧额外的留白 | `12px` |
| empty-height / empty-padding | 空状态的最小高度、顶部留白 | `60px` / `20px` |
| expand-icon-size / expand-icon-font-size / expand-icon-gap | 展开图标（展开列、树形列）的尺寸、图标字号、与文字的间距 | `20px` / `14px` / `3px` |
| expanded-padding | 展开区内边距 | `20px 50px` |
| font-size | 表头、单元格字号 | medium：`13px`；large：`14px`；small / mini：`12px` |
| footer-min-height | 合计单元格最小高度 | medium：`44px`；其他尺寸：`auto` |
| line-height | 表头、单元格行高 | `20px` |
| range-background / range-border-color | 区域底色（表头、序号列高亮同色）、外框颜色 | `background-color-primary-light` / `color-primary` |
| range-border-width / range-active-background | 区域外框的宽度、活动格（锚点）的底色 | `2px` / `transparent` |
| selected-background | 勾选行（`type="selection"`）的底色，叠在原底色之上，`transparent` 即关闭 | `color-neutral-deep` 的 8% |
| td-padding-y | 单元格上下内边距 | medium：`8px`；large：`12px`；small：`6px`；mini：`4px` |
| th-icon-gap | 表头图标（提示、排序、筛选）与文字、彼此之间的间隔；排序、筛选图标自带约 `2px` 的留白，不随它变化 | `4px` |
| th-padding-y | 表头上下内边距 | medium：`10px`；large：`12px`；small：`8px`；mini：`6px` |
| tooltip-font-size | 表头提示图标的字号 | `14px` |

筛选的选项采用 `12px` 字号，单选行高 `32px`、多选 `26px`；底色由 `--vc-table-filter-hover-background`、`-inset`（`6px`）、`-gap`（`1px`）、`-radius`（`6px`）控制；重置和确认复用 Button 的 `small` 尺寸，按钮颜色通过 `--vc-button-<参数>` 覆盖。

排序三角与多列排序的优先级数字的大小由 `--vc-table-sort-unit`（`1px`，按它的倍数绘制）控制；筛选图标的高度、字号由 `--vc-table-filter-size`（`20px`）、`--vc-table-filter-font-size`（`14px`）控制。移动端的取值见[移动端](#移动端)。

## API

### Table 属性

以下 `CSSProperties`、`VNodeChild` 为 Vue 类型；回调中的 `row` 为调用方行对象，`column` 为当前列信息。`allowDrag` / `allowDrop` 的对象字段见对应说明。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| data | 显示的数据；拖拽排序、触底加载时使用 `v-model:data` 接收新的数组 | `Array` | - | `[]` |
| height | `Table` 的高度，默认为自动高度。如果 `height` 为 `number` 类型，单位 px；如果 `height` 为 `string` 类型，则这个高度会设置为 `Table` 的 style.height 的值，Table 的高度会受控于外部样式。 | `string`、`number` | - | - |
| maxHeight | `Table` 的最大高度 | `string`、`number` | - | - |
| virtualized | 虚拟化，`[行, 列]`，`true` 等于 `[true, false]`。行：无 `height`/`max-height` 时启用外部 viewport 行虚拟化，存在 `height` 或 `max-height` 时不改变原有渲染路径；列：只渲染视区附近的非固定列（固定列始终渲染），与纵向的各模式都可叠加，见「横向虚拟化」 | `boolean`、`[boolean, boolean]` | - | `false` |
| loadData | 触底加载下一页根行，返回的行追加在 `data` 之后，见「触底加载」 | `(context: { page: number; loaded: number }) => any[] \| { data: any[]; finished?: boolean } \| Promise<any[] \| { data: any[]; finished?: boolean }>` | - | - |
| lazyTail | 延迟展示 `append` slot，直到数据全部进入虚拟列表（`loadData` 时为远程全部加载完）；普通表格视为已到末尾，不影响合计行 | `boolean` | - | `false` |
| animated | 行的增删、移动与列的换位、显隐是否带过渡，见[过渡动画](#过渡动画)。未传时读取全局 `Table.animated`，仍缺省为 `false` | `boolean` | - | `false` |
| stripe | 是否为斑马纹 `table` | `boolean` | - | `false` |
| border | 是否带有纵向边框 | `boolean` | - | `false` |
| size | `Table` 的尺寸：调整字号与单元格的上下内边距 | `string` | `large` 、 `medium` 、 `small` 、 `mini` | `medium` |
| fit | 列的宽度是否自撑开：列宽之和不足表格宽度时，未设 `width` 的列按比例分配剩余宽度；所有列都设了 `width` 时，剩余宽度给最后一个非固定列（全是固定列时给最后一列）。为 `false` 时不自撑开 | `boolean` | - | `true` |
| showHeader | 是否显示表头 | `boolean` | - | `true` |
| highlight | 是否要高亮当前行 | `boolean` | - | `false` |
| currentRowValue | 当前行的`[id]/value`唯一值（树形表格含子行），只写属性 | `string`、 `number` | - | - |
| rowHeight | 固定行高，数字及数字字符串按 px 解析；缺省由内容撑开。虚拟化表格（`height` 或 `virtualized`）设置后按行高直接算出每行尺寸，跳过隐藏测量并一次构建全部行；不设置时先测量首批，其余的行按平均行高预估；展开行的内容在渲染出来后按实际高度校正；运行时修改行高，未渲染的行也立即按新行高重排。也可以传函数 `({ row, rowIndex }) => string \| number \| undefined` 按行给出行高：返回 `undefined` 的行由内容撑开并照常测量（合并块里任一行没给出高度时整块照常测量）；函数在构建时对每行调用一次，引用变化时对已构建的行重新调用并只重排取值变了的行，建议传稳定的引用；函数内读取的数据变化不会重估未渲染的行（滚到时按实际高度校正），需要立即生效时换一个函数引用 | `string \| number \| Function` | - | - |
| recycleListOptions | 透传给内部 [RecycleList](../recycle-list) 的属性，仅在走虚拟列表时（`height`、`virtualized` 或 `loadData`）生效，如 `bufferCount`（可见行前后多渲染的行数，快速滚动时减少露白）、`overscan`（默认 `50`；外部视口虚拟化快速滚动露白时可调大，见「快速滚动时的露白」）、`batchCount`（默认 `100`）、`threshold`。`data`、`store`、`animated`、`primaryKey`、`disabled`、`fill`、`vertical`、`inverted`、`columns`、`gap`、`pullable`、`loadData`、`lazyTail`、`scrollerOptions`、`estimateSize`、`style`、`class` 与事件由 Table 控制，传入无效 | `object` | - | - |
| rowClass | 行的 `className`，仅作用于单行块对应的 `vc-table__tr`；存在 `getSpan` 合并时不生效，请用 `cell-class`。支持字符串或 `Function({ row, rowIndex })`。 | `string \| ((context: { row: any; rowIndex: number }) => string)` | - | - |
| rowStyle | 行的 `style`，仅作用于单行块对应的 `vc-table__tr`；存在 `getSpan` 合并时不生效，请用 `cell-style`。支持对象或 `Function({ row, rowIndex })`。 | `CSSProperties \| ((context: { row: any; rowIndex: number }) => CSSProperties)` | - | - |
| cellClass | 单元格的 `className` 的回调方法，也可以使用字符串为所有单元格设置一个固定的 `className`。 | `string \| ((context: { row: any; column: any; rowIndex: number; columnIndex: number }) => string)` | - | - |
| cellStyle | 单元格的 style 的回调方法，也可以使用一个固定的 Object 为所有单元格设置一样的 Style。 | `CSSProperties \| ((context: { row: any; column: any; rowIndex: number; columnIndex: number }) => CSSProperties)` | - | - |
| headerRowClass | 表头 `vc-table__tr` 的 `className`，支持字符串或 `Function()`（无参数）。 | `string \| (() => string)` | - | - |
| headerRowStyle | 表头 `vc-table__tr` 的 `style`，支持对象或 `Function()`（无参数）。 | `CSSProperties \| (() => CSSProperties)` | - | - |
| headerCellClass | 表头单元格的 `className` 的回调方法，也可以使用字符串为所有表头单元格设置一个固定的 `className`。 | `string \| ((context: { row: any[]; column: any; rowIndex: number; columnIndex: number }) => string)` | - | - |
| headerCellStyle | 表头单元格的 `style` 的回调方法，也可以使用一个固定的 `Object` 为所有表头单元格设置一样的 `Style`。 | `CSSProperties \| ((context: { row: any[]; column: any; rowIndex: number; columnIndex: number }) => CSSProperties)` | - | - |
| primaryKey | 行数据的 Key，用来优化 Table 的渲染，并在数据换成新对象后认出同一行（见[过渡动画](#过渡动画)）；在使用 reserve-selection 功能的情况下，该属性是必填的。类型为 string 时，支持多层访问：`user.info.id`，但不支持 `user.info[0].id`，此种情况请使用 `Function`。 | `string \| ((row: any) => string \| number)` | - | - |
| emptyText | 空状态文案，`empty` 插槽优先，未设置时取全局 [`renderEmpty`](../vc/README.md#空状态全局配置)；显式空字符串有效。字符串按文本渲染，也可传渲染函数或 `{ type, value }`，见 [Customer](../customer/README.md) | `string \| number \| Function \| { type: string; value: any }` | - | 当前语言的“暂无数据” |
| defaultExpandAll | 是否默认展开所有行（展开行与树形节点）；仅作为未操作过的行的默认值 | `boolean` | - | false |
| lazyTree | 树形数据的子节点是否懒加载，需配合 `load-expand` 使用；通过 `row` 的 `hasChildren` 标记可加载的节点 | `boolean` | - | `false` |
| loadExpand | 懒加载子节点的方法，返回子行数组或 `Promise<Array>`；`treeNode` 为 `{ level, indent, expandable, expanded, loading }`，`level` 根为 `0` | `(row: any, treeNode: { level: number; indent: number; expandable: boolean; expanded: boolean; loading: boolean }) => any[] \| Promise<any[]>` | - | - |
| keyValue | 树形数据的字段映射 | `{ children: string; hasChildren: string }` | - | `{ children: 'children', hasChildren: 'hasChildren' }` |
| indent | 树形数据每一层的缩进（px；`MTable` 为 750 稿） | `number` | - | `16`；`MTable` 为 `32` |
| expandedValues | 设置 `Table` 当前展开的行（展开行与树形节点），需要设置 `primary-key` 属性才能使用，该属性为展开行的 `[id]/value` 数组；未列出的行取 `default-expand-all`。 | `Array` | - | - |
| selectedValues | 已选行的 `primary-key` 值数组，需要设置 `primary-key`；可使用 `v-model:selected-values`。不在当前数据中的值保留，见[跨页勾选](#跨页勾选)；不传时由表格自己保存选中的行 | `Array` | - | - |
| expandSelectable | 树形子行是否可选择；为 `false` 时子行的勾选框隐藏，全选只作用于根行 | `boolean` | - | `true` |
| showSummary | 是否在表尾显示合计行 | `boolean` | - | `false` |
| getSummary | 自定义合计，返回由行组成的数组，按列的 `prop` 取值，见[合计与自定义统计](#合计与自定义统计) | `(context: { data: any[]; columns: any[]; sum: Record<string, any> }) => Record<string, any>[]` | - | - |
| getSummarySpan | 合计行的合并，参数与返回值同 `getSpan`；`row` 为 `getSummary` 返回的那一行，`rowIndex` 为合计行自己的行号，`rows` 为全部合计行 | `(context: { row: any; column: any; rowIndex: number; columnIndex: number; rows: any[] }) => number[] \| { rowspan?: number; colspan?: number } \| undefined` | - | - |
| getSpan | 合并行或列的计算方法；开启 / 关闭（传入与否）立即生效，换成另一个函数时在 data 或列变化后按新规则生效；`rows` 为当前显示的行（`rows[rowIndex]` 即 `row`），用来与相邻的行比较 | `(context: { row: any; column: any; rowIndex: number; columnIndex: number; rows: any[] }) => number[] \| { rowspan?: number; colspan?: number } \| undefined` | - | - |
| indeterminate | 在多选表格中，当仅有部分行被选中时，点击表头的多选框时的行为。若为 `true`，则选中所有行；若为 `false`，则取消选择所有行 | `boolean` | - | `true` |
| sort | 当前排序状态，支持 `v-model:sort`；对象为单列排序，数组为[多列排序](#多列排序)，顺序即优先级。不传时由表格记录（单列），传了以外部为准。由谁排序见列的 `sortable` | `TableSortState \| TableSortState[]`，`TableSortState` 为 `{ prop?: string; order?: string }` | `ascending`、`descending`、`''` | - |
| resizable | 拖动调整尺寸，数组依次为 `[行高, 列宽]`，`true` 等于 `[false, true]`（只调整列宽）；缺省都不开启，不随 `border` 开启。行高拖动表体单元格的下缘，见[调整行高](#调整行高)；列宽拖动表头右缘，还需列本身 `resizable=true`。拖动时显示当前尺寸。触屏不支持 | `boolean`、`[boolean, boolean]` | - | `false` |
| affix | 流式高度下（含 `virtualized` 外部虚拟化，未设置 `height`/`max-height`）表头吸顶、底部 dock（横向滚动条 + 合计行）吸底。`boolean` 同时作用于两端；`array` 为 `[top, bottom]`，每项可为 `boolean` 或 [Affix](../affix) 配置对象；`object` 同时作用于两端。没有合计行时 bottom 项只控制横向滚动条。设置了 `height`/`max-height` 时强制失效。 | `boolean \| object \| [boolean \| object, boolean \| object]` | - | `false` |
| columns | 列配置：与 TableColumn 等价的配置写法，每项的字段与 TableColumn 的属性同名（含 `renderCell`、`renderHeader`、`renderExpand`），`children` 为分组表头的子列，`class` / `style` 落在列上；数组增删、重排、改字段都生效。与模板中的 TableColumn 同时使用时，配置的列在前 | `(TableColumnProps & { children?: [], class?: any; style?: any })[]` | - | `[]` |
| columnLayout | `v-model`，列布局：全部叶子列的显隐、固定、列宽与顺序，每项为 `{ key, label, prop, type, hidden, fixed, width }`，按 `key`（`prop`，结构列为 `type`）匹配写回，可以保存后恢复；省略的字段不改，空数组恢复默认。列拖拽、拖动列宽后同样经此发出。见[列布局](#列布局) | `{ key: string; hidden?: boolean; fixed?: boolean \| string; width?: number }[]` | - | `[]` |
| draggable | 拖拽排序，数组依次为 `[整行拖拽, 列拖拽]`，`true` 等于 `[true, false]`。整行拖拽按住行内任意位置拖动（开启 `range-selectable` 时只从把手列拖动；以块为单位，`get-span` 纵向合并的行整体移动），只从把手拖动时使用 `type="drag"` 的列（不受第一项影响）；新顺序在表格内部生效并经 `update:data` 发出；树形表格会原地修改 `data`，同时配置 `get-span` 时不可拖拽。列拖拽按住表头拖动，新顺序在表格内部生效并经 `update:columnLayout` 发出。见[拖拽排序](#拖拽排序) | `boolean`、`[boolean, boolean]` | - | `false` |
| allowDrag | 块 / 列能否被拖动；返回 `false` 时不能拖动（块的把手置灰，表头不显示 `move` 光标）。`type` 为 `'block'`（行）或 `'column'`（列）；行：`rows` 为块的行（普通表格长度为 1），`rowIndex` 为块首行的行号；列：`column` 为列（分组时为分组本身），`columnIndex` 为列（分组时为其第一个可见叶子）在可见叶子列中的下标 | `(payload: any) => boolean` | - | - |
| allowDrop | 能否放到落点；返回 `false` 时插入线显示为不可放置，松手不生效。`type` 为 `'block'`（行）或 `'column'`（列）。行：`targetRows` 为落点行（树形表格 `inner` 时为新的父行）；`position` 为相对落点行的位置，`before`、`after`，或 `inner`（成为子行，仅树形表格）；`from` / `to` 为移动前后的位置 `{ parent, index }`，`parent` 为 `null` 表示根级。列：`targetColumn` 为落点列（与被拖列同一父级）；`position` 为 `before` 或 `after`；`from` / `to` 的 `parent` 为父分组，顶层为 `null`，`index` 为兄弟列（含隐藏列）中的下标 | `(payload: any) => boolean` | - | - |
| rangeSelectable | 区域选择：按下单元格拖动框选，表头选列、序号列选行，键盘移动，Ctrl / Cmd + C 复制；与整行拖拽同时开启时整行拖拽只从把手列发起。见[区域选择](#区域选择)；`MTable` 不支持 | `boolean` | - | `false` |
| ranges | 当前区域，支持 `v-model:ranges`；`start` 为锚点，`end` 为对角，保留方向；行列号同 `cell-*` 事件 | `{ start: { rowIndex: number; columnIndex: number }; end: { rowIndex: number; columnIndex: number } }[]` | - | - |
| width | 保留属性，当前实现未读取；控制表格宽度请使用外层布局或 style | `string \| number` | - | - |
| divider | 显示横向分割线；`border` 也会启用 | `boolean` | - | `false` |
| placeholder | 单元格内容（默认插槽、`formatter` 或字段值）为 `undefined`、`null` 或空字符串时显示的占位；传函数时无参数调用，返回值作为占位 | `string \| (() => any)` | - | `'-'` |

### Table 事件

事件的参数均为一个对象（`update:*` 除外，为 `v-model` 的值）。

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| select | 当用户手动勾选数据行的 Checkbox 时触发的事件 | `({ row, selected, selection }) => void 0` | `row`：勾选的行；`selected`：勾选后该行是否选中；`selection`：当前选中的所有行 |
| select-all | 当用户手动勾选全选 Checkbox 时触发的事件 | `({ selected, selection }) => void 0` | `selected`：全选（`true`）或取消全选（`false`）；`selection`：当前选中的所有行 |
| selection-change | 当选择项发生变化时会触发该事件 | `({ selection, values }) => void 0` | `selection`：当前选中的所有行，设置了 `selected-values` 时含其它页勾选过的行；`values`：全部已选行的 key，未设置 `primary-key` 时为 `undefined` |
| update:selectedValues | 勾选变化时触发（`v-model:selected-values`），仅在传入 `selected-values` 时 | `(values) => void` | 全部已选行的 key：保持原有顺序，新勾选的在最后 |
| cell-mouseenter | 当单元格 hover 进入时会触发该事件 | `({ row, rowIndex, column, columnIndex, cell, event }) => void 0` | `row`：所在行的数据；`rowIndex`：行号；`column`：所在列；`columnIndex`：列号；`cell`：单元格元素；`event`：事件对象 |
| cell-mouseleave | 当单元格 hover 退出时会触发该事件 | 同 `cell-mouseenter` |  |
| cell-click | 当某个单元格被点击时会触发该事件 | 同 `cell-mouseenter` |  |
| cell-dblclick | 当某个单元格被双击时会触发该事件 | 同 `cell-mouseenter` |  |
| cell-contextmenu | 当某个单元格被鼠标右键点击时会触发该事件 | 同 `cell-mouseenter` |  |
| row-click | 当某一行被点击时会触发该事件 | 同 `cell-mouseenter` | 与同一次点击的 `cell-click` 为同一个对象；点击合并单元格时 `row` 为合并区域的首行 |
| row-contextmenu | 当某一行被鼠标右键点击时会触发该事件 | 同 `cell-mouseenter` | 与同一次操作的 `cell-contextmenu` 为同一个对象 |
| row-dblclick | 当某一行被双击时会触发该事件 | 同 `cell-mouseenter` | 与同一次操作的 `cell-dblclick` 为同一个对象 |
| header-click | 当某一列的表头被点击时会触发该事件 | `({ column, event }) => void 0` | `column`：所在列；`event`：事件对象 |
| header-contextmenu | 当某一列的表头被鼠标右键点击时触发该事件 | `({ column, event }) => void 0` | `column`：所在列；`event`：事件对象 |
| current-change | 当表格的当前行发生变化的时候会触发该事件，如果要高亮当前行，请打开表格的 `highlight` 属性 | `({ row, oldRow }) => void 0` | `row`：改变后的当前行；`oldRow`：改变前的当前行 |
| column-resize | 拖动表头边缘改变列宽，松开且列宽有变化时触发 | `({ column, width, oldWidth }) => void 0` | `column`：所在列；`width`：拖拽后的宽度；`oldWidth`：拖拽前的宽度 |
| row-resize | 拖动单元格下缘改变行高，松开且行高有变化时触发 | `({ row, rowIndex, height, oldHeight }) => void 0` | `row`：所在行；`rowIndex`：行号；`height`：拖拽后的行高；`oldHeight`：拖拽前的行高 |
| expand-change | 展开或收起某一行时触发（展开行与树形表格共用） | 展开行：`({ type: 'expand', row, expanded, expandedRows }) => void 0`；树形：`({ type: 'tree', row, expanded, maxLevel }) => void 0` | `type`：`expand` 为展开行（`type="expand"` 的列），`tree` 为树形节点；`row`：展开或收起的行；`expanded`：是否展开；`expandedRows`：当前展开的行（按显示顺序）；`maxLevel`：当前可见行的最大层级（根为 `0`） |
| update:sort | 排序交互后同步状态 | `(sort) => void` | `{ prop, order }`；多列排序时为它的数组 |
| update:columnLayout | 列布局变化时触发：列增删、重排、显隐、固定，以及拖动列宽 | `(columnLayout) => void` | `{ key, label, prop, type, hidden, fixed, width }[]` |
| sort-change | 当表格的排序条件发生变化的时候会触发该事件 | `(sort) => void 0` | `{ prop, order }`，`prop`：排序的列；`order`：排序方式。多列排序时为它的数组 |
| load-change | 加载状态变化（单向推送，无对应属性）；挂载即推送一次，之后每批行构建完成推送一次 | `({ isEnd, isLoading, isSilentRefresh, isError, isEmpty, loaded }) => void 0` | `isEnd`：数据已全部进入虚拟列表（普通表格恒为 `true`），`loadData` 时为远程没有更多；`isError`：最近一次 `loadData` 失败，等待重试；`isEmpty`：已结束且无数据；`loaded`：已构建并完成布局的行数（合并单元格按行计，树形表格为展开后的可见行，普通表格为全部行数） |
| update:data | 拖拽排序松手且顺序变化时触发（`v-model:data`），树形表格在原地修改数据之后触发；`loadData` 每次追加、`reset` 清空时触发 | `(data: Array) => void 0` | `data`：新的数组，元素为外部数组中存放的原始行，行对象的引用不变；树形表格为原地修改后根数组的副本 |
| block-dragstart | 拖拽开始时触发（鼠标移动超过阈值，或触摸长按后） | `({ rows, rowIndex }) => void 0` | `rows`：被拖动块的行（普通表格长度为 1）；`rowIndex`：块首行的行号 |
| block-drop | 松手且顺序变化时触发，在 `update:data` 之后 | `({ rows, targetRows, position, from, to, rawData }) => void 0` | `targetRows`：落点行（树形表格 `inner` 时为新的父行）；`position`：`before`、`after`，或 `inner`（仅树形表格）；`from` / `to`：移动前后的位置 `{ parent, index }`，`parent` 为 `null` 表示根级，`index` 非树形表格为块首行在 data 中的下标、树形表格为兄弟行中的下标；`rawData`：新的数组（同 `update:data`） |
| block-dragend | 拖拽结束时触发，取消、顺序不变、不允许放置时也会触发 | `({ rows, rowIndex, dropped }) => void 0` | `dropped`：是否按新顺序放下 |
| column-dragstart | 列拖拽开始时触发（鼠标移动超过阈值，或触摸长按后） | `({ column, columnIndex }) => void 0` | `column`：被拖动的列（分组时为分组本身）；`columnIndex`：列（分组时为其第一个可见叶子）在可见叶子列中的下标 |
| column-drop | 列拖拽松手且顺序变化时触发，在新顺序生效、`update:columnLayout` 发出之后 | `({ column, targetColumn, position, from, to, columnLayout }) => void 0` | `targetColumn`：落点列；`position`：`before` 或 `after`；`from` / `to`：移动前后的位置 `{ parent, index }`，`parent` 为父分组，顶层为 `null`，`index` 为兄弟列（含隐藏列）中的下标；`columnLayout`：新的列布局（同 `update:columnLayout`） |
| column-dragend | 列拖拽结束时触发，取消、顺序不变、不允许放置时也会触发 | `({ column, columnIndex, dropped }) => void 0` | `dropped`：是否按新顺序放下 |
| update:ranges | 区域变化提交时同步（`v-model:ranges`） | `(ranges) => void` | 同 `ranges` 属性 |
| range-change | 区域提交时触发：按下、松开、键盘、表头点击各一次，数据或列变化把区域钳到边界、清空时也触发；拖动过程中、外部写入 `ranges` 时不触发 | `({ ranges }) => void 0` | `ranges`：当前区域 |
| range-copy | 原生 `copy` 事件写入剪贴板之后触发（Ctrl / Cmd + C 或浏览器菜单复制） | `({ ranges, data, event }) => void 0` | `data`：复制的单元格文本（`string[][]`，按行）；`event`：`ClipboardEvent`，调用 `event.clipboardData.setData` 可覆盖已写入的 `text/plain`（制表符分隔）、`text/html`（表格） |


### Table 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| clearSelection | 用于多选表格，清空用户的选择；设置了 `selected-values` 时包括其它页的 | - | `void` |
| toggleRowSelection | 用于多选表格，切换某一行的选中状态，如果使用了第二个参数，则是设置这一行选中与否（selected 为 true 则选中） | `row`：要切换的行数据；`selected`：设置该行的选中状态；`emitChange`：是否触发 `select`，缺省为 `true` | `void` |
| toggleAllSelection | 用于多选表格，切换所有行的选中状态 | - | `void` |
| toggleRowExpansion | 用于可展开表格与树形表格，切换某一行的展开状态，如果使用了第二个参数，则是设置这一行展开与否（expanded 为 true 则展开） | `row`：要展开的行数据；`expanded`：设置该行是否展开 | `void` |
| setCurrentRow | 用于单选表格，设定某一行为选中行，如果调用时不加参数，则会取消目前高亮行的选中状态。 | `row`：选中的行数据 | `void` |
| reset | 传入 `loadData` 时，清空并从第 1 页重新加载；`silent` 为 `true` 时保留旧的行直到第 1 页返回 | `silent?: boolean`，默认 `false` | `Promise<void>` |
| refreshLayout | 对 Table 进行重新布局，虚拟化表格（`height` 或 `virtualized`）会同时整体重新测量已构建的行。数据变化、尺寸变化会自动处理（内部的布局更新只刷新虚拟列表的视口），仅在无法自动观察的布局变化后调用 | - | `void` |
| getSheet | 导出表格的标准结构，见[导出](#导出) | `options`：`{ scope?: 'visible' \| 'all' \| 'selected' \| 'range'; index?: boolean; formatter?: (context: { row, column, rowIndex, columnIndex, level, value, label }) => string \| number \| undefined }`；`scope` 缺省 `'visible'`，`index` 缺省 `false`；`formatter` 中 `rowIndex` 在 `visible` / `range` 下为渲染行（同 `cell-*` 事件），在 `all` / `selected` 下为全部展开后的行 | `{ columns: { prop, label, type, width, align }[]; header: string[][]; body: string[][]; footer: string[][]; merges: { rowIndex, columnIndex, rowspan, colspan }[] }` |
| refreshAffix | 手动刷新表头/底部 dock 的吸附状态（`affix` 生效时）。Affix只有当滚动时才触发，wrapper/content高度变化需手动处理 | - | `void` |


### Table 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 声明 TableColumn | - |
| empty | 自定义空状态，优先于 emptyText | - |
| append | 最后一行之后、合计行之前的内容，表体有高度时随内容滚动；lazyTail 控制延迟显示 | - |


### TableColumn 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| type | 对应列的类型。如果设置了 `selection` 则显示多选框；如果设置了 `index` 则显示该行的索引（从 1 开始计算）；如果设置了 `expand` 则显示为一个可展开的按钮；如果设置了 `drag` 则显示拖拽排序的把手（见[拖拽排序](#拖拽排序)）；也可以是全局注册的类型（见[自定义列类型](#自定义列类型)） | `string` | `selection`、`index`、`expand`、`drag`、`default`，或注册的类型名 | `default` |
| options | 传给[自定义列类型](#自定义列类型)的参数，渲染时从 `column.options` 读取 | `Object` | - | - |
| index | 如果设置了 `type=index`，可以通过传递 `index` 属性来自定义索引 | `number \| ((rowIndex: number) => number)` | - | - |
| label | 显示的标题 | `string` | - | - |
| prop | 对应列内容的字段名 | `string` | - | - |
| width | 对应列的宽度 | `string`、`number` | - | - |
| minWidth | 对应列的最小宽度，与 `width` 的区别是 `width` 是固定的，`min-width`把剩余宽度按比例分配给设置了 `min-width` 的列 | `string`、`number` | - | - |
| fixed | 列是否固定在左侧或者右侧，`true` 表示固定在左侧 | `string`, `boolean` | `true`, `left`, `right` | - |
| hidden | 隐藏列：与 `v-if` 不同，列仍被收集，出现在[列布局](#列布局)中，可以再显示出来 | `boolean` | - | `false` |
| renderHeader | 自定义表头，等同 `header` 插槽（同时存在时插槽优先） | `(context: { column: any; columnIndex: number; store: any }) => VNodeChild` | - | - |
| renderCell | 自定义单元格，等同默认插槽（同时存在时插槽优先）；与插槽一样只用于界面，复制、导出取 `formatter` 或字段值 | `(context: { row: any; value: any; column: any; rowIndex: number; columnIndex: number; store: any; mobile: boolean; selected?: boolean; level?: number; treeNode?: object }) => VNodeChild` | - | - |
| renderExpand | 展开区内容（`type="expand"`），等同该列的默认插槽（同时存在时插槽优先） | `(context: { row: any; rowIndex: number; store: any }) => VNodeChild` | - | - |
| resizable | 当前列允许调整宽度，还需 Table 的 `resizable` 开启列宽；selection/expand/drag 列不允许调整 | `boolean` | - | `true` |
| formatter | 自定义单元格内容；参数与默认单元格插槽相同，`value` 为字段值。返回的文字按 `line` 截断，并参与复制、导出 | `(context: { row: any; value: any; column: any; rowIndex: number; columnIndex: number; store: any; mobile: boolean; selected?: boolean; level?: number; treeNode?: object }) => VNodeChild` | - | - |
| line | 单元格文字（字段值或 `formatter` 返回的文字）最多显示行数，截断时显示悬停提示；取值顺序：列上的值 → 列类型的 `line` → 全局 `TableColumn.line` → 不限行。插槽、`render-cell` 与 `formatter` 返回的 VNode 不处理 | `number` | `0` 表示不限行 | `undefined` |
| headerLine | 表头文本行数，超出省略并在 hover 时展示完整内容，`0` 为不限行数。取值顺序：列上的值 → 全局配置 `TableColumn.headerLine` → `1`。仅对 `label` 生效：`header` 插槽、`render-header` 及 `selection`/`index`/`expand` 列保持单行省略，高度由内容撑开 | `number` | - | `1` |
| align | 对齐方式 | `string` | `left`、`center`、`right` | `left` |
| headerAlign | 表头对齐，缺省跟随当前列 align | `string` | `left`、`center`、`right` | - |
| class | 列的 `className` | `string` | - |  |
| labelClass | 当前列标题的自定义类名 | `string` | - | - |
| selectable | 仅对 `type=selection` 的列有效，类型为 `Function`，`Function` 的返回值用来决定这一行的 `CheckBox` 是否可以勾选；`index` 为行在可选择行中的下标（树形表格按展开前的全部行计，与展开状态无关）；行对象需唯一，同一对象在数据中重复出现时，下标取最后一次出现的位置 | `(row: any, rowIndex: number) => boolean` | - | - |
| reserveSelection | 仅对 `type=selection` 的列有效，类型为 `boolean`，为 `true` 则会在数据更新之后保留之前选中的数据（需指定 `primary-key`），新数据中没有的行不保留；跨页保留使用 Table 的 `selected-values`，此时该属性不起作用 | `boolean` | - | `false` |
| filterOptions | 表头筛选的配置，原样传给筛选组件，字段见下方 [filter-options](#filter-options) | `Object` | - | - |
| sortable | 显示排序箭头：`true` 只发出事件，由外部排序；`'local'` 由表格按内置规则排序；函数为自定义的比较规则（只写升序，参数为两行原始数据；换成另一个函数时在数据或排序条件变化后生效），见[排序](#排序)。selection/index/expand/drag 列不支持 | `boolean \| 'local' \| ((a: any, b: any) => number)` | - | `false` |
| tooltip | 表头帮助图标的提示内容。字符串按文本渲染，需要 HTML 时传 `{ type: 'html', value }`；也可传函数，函数返回的字符串同样按文本渲染 | `string \| { type: string; value: any } \| ((context: { column: any; store: any }) => string)` | - | - |

### TableColumn 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 默认单元格内容；嵌套 TableColumn 时作为分组声明 | `{ row, value, column, rowIndex, columnIndex, store, mobile, selected, level, treeNode }`；value 为按 `prop` 取的字段值；mobile 表示是否为 `MTable`；treeNode 仅树形列提供，包含 `{ level, indent, expandable, expanded, loading }` |
| default（type="expand"） | 展开区内容 | `{ row, rowIndex, store }` |
| header | 自定义表头；`selection`、`index` 等特殊列同样生效 | `{ column, columnIndex, store }` |

### 全局配置

`line` / `header-line` 未设置时取 `VcInstance` 上的 `TableColumn` 配置，列上的值优先；`types` 注册[自定义列类型](#自定义列类型)。`configure()` 按顶层键整体替换，需要同时配置时一并传入：

```ts
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	TableColumn: {
		line: 2,
		headerLine: 2,
		types: {
			number: { align: 'right', formatter: ({ value }) => value?.toLocaleString() }
		}
	}
});
```

### 截断提示

`line` / `header-line` 截断的单元格与表头，悬停时在上方弹出完整内容（上方放不下时才翻转）：

- 提示锚在整个单元格（表头为 label）上，不会盖住鼠标所在的格子
- 宽度按弹层字体测量：20 个字以内的短文字不换行；更长的文字按宽高比约 3:1 换行，且不窄于 20 个字与单元格文字；整体不超出屏幕，超出时在提示内滚动
- 表体或页面滚动期间不弹出，已弹出的提示随滚动关闭；滚动停止后鼠标仍在该单元格上时再弹出

### 悬停高亮

鼠标所在的行高亮；`getSpan` 纵向合并覆盖该行的单元格一并高亮。

- 鼠标停留约 30ms 后才高亮，快速划过时不逐行闪
- 表体或页面滚动期间不高亮（行从静止的鼠标下经过时不逐行闪），滚动停止约 150ms 后按鼠标位置恢复；拖拽排序期间同样不高亮
- 滚动期间单元格事件（`cell-mouseenter` / `cell-mouseleave`、点击等）照常触发

### filter-options

| 字段 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| data | 筛选项 | `Array<{ label: string \| number; value: string \| number; disabled?: boolean }>` | `[]` |
| max | 可选数量上限：`1` 为单选，大于 `1` 为多选，选满后其余选项置灰 | `number` | `1` |
| modelValue | 当前生效的筛选值，形态同 `Select`：数组，或 `'a,b'` 字符串 / 单个值；写了这个字段即为受控 | `Array \| string \| number` | - |
| separator | 字符串形态的分隔符，同 `Select` | `string` | `,` |
| numeric | 字符串形态对应数字选项时设为 `true`，同 `Select` | `boolean` | `false` |
| icon | 筛选图标 | `string` | `filter` |
| portalClass | 弹层的自定义类名 | `string` | - |
| onUpdate:modelValue | 生效值变化时触发，受控时在这里写回 | `(value) => void` | - |
| onChange | 生效值变化时触发 | `(value) => void` | - |

### 布局注意事项

位于 flex/grid 容器中时，给承载表格的子项设置 `min-width: 0`，避免列宽撑开父容器。SSR 不会渲染完整表体，请在客户端挂载后展示数据。

<!--
## 变更说明

### 行与列的过渡

- 增删、排序、筛选、展开收起、拖拽落下与列变化的过渡改为默认关闭（1.4.1 默认开启），需要时设 `animated`，或全局配置 `Table: { animated: true }`。

### 本地排序

- 列的 `sortable` 增加 `'local'` 与比较函数，由表格排序；`sortable`（`true`）仍只发事件。
- 不传 `sort` 时由表格记录排序状态：点表头后箭头高亮，按 升序 → 降序 → 取消 循环；此前没有高亮，点单元格每次都发出 `ascending`。
- `get-span`、`get-summary-span` 的参数增加 `rows`。
- `sort` 可以传数组，同时按几列排序。传对象时不变；TypeScript 中 `update:sort`、`sort-change` 的参数类型变为 `TableSortState | TableSortState[]`，直接解构 `{ prop, order }` 的处理函数需先判断是否为数组。

### 表头点击排序、勾选行底色

- 可排序的列点整个表头单元格即排序，此前只能点三角；开启 `range-selectable` 时不变。
- `type="selection"` 勾选的行铺浅灰底，不需要时设 `--vc-table-selected-background: transparent`。
- 在列宽拖拽区原地点击不再触发 `header-click`。

### formatter 与未注册的 type

- `formatter` 返回字符串或数字时按 `line` 截断，此前只截断字段值；不需要截断的列设 `:line="0"`。
- 内置类型以外的 `type` 按普通列处理：参与复制、导出、区域选择与列拖拽，可以作为树形列；此前这些功能会跳过该列。
- `prop` 为 `a.b`、中间层缺失时显示 `placeholder`，此前会抛错。

### v-model:columns 改为 v-model:column-layout
- `v-model:columns` / `update:columns` 改为 `v-model:column-layout` / `update:columnLayout`。
- 每项由 `{ id, prop, label, type, hidden }` 改为 `{ key, label, prop, type, hidden, fixed, width }`，按 `key`（`prop`，结构列为 `type`）匹配，不再按运行时 `id`；`fixed`、`width` 可以写回。
- 写回空数组由忽略改为恢复默认。
- 挂载前给出的值在挂载时生效（原先被首次发出的默认值覆盖）。
- `column-drop` 参数中的 `columns` 改为 `columnLayout`。
- `columns` 改为声明列的配置，见配置写法。

### 特殊列的 header 插槽
- `selection`、`index`、`expand`、`drag` 列的 `header` 插槽原先被忽略，现在替换内置表头。
- `render-header` 与 `header` 插槽同时存在时插槽优先（原先属性优先）。
-->
