## 树形控件（Tree）

`Tree` 展示层级数据，支持展开、勾选、筛选、懒加载和拖拽；`TreeSelect` 将树形选择放入下拉面板，也支持级联列展示。移动端入口导出的 `MTree` 与 `Tree` 的属性、事件和方法相同，尺寸按 750 稿随 `--vc-rem` 缩放，见[移动端](#移动端)；`MTreeSelect` 为从底部弹出的树选择，见 [MTreeSelect](#mtreeselect)。

### 何时使用

用于目录、组织架构、分类等层级信息。需要在表单中选择节点时使用 `TreeSelect`。

### 基础用法

每个节点提供全树唯一的 `value` 和显示用的 `label`，通过 `children` 组织子节点。点击标签会设置当前节点，默认也会展开或收起（带过渡，过渡中再次点击立即反向，见[过渡动画](#过渡动画)）；`accordion` 使同级节点互斥展开。可见节点逐行渲染（行是同级元素，层级由缩进与 `aria-level` 表达），收起的子孙不渲染。

`expandedValues` 指定要展开的节点，`autoExpandParent`（默认开启）同时展开它们的祖先；`currentNodeValue` 设置初始的当前节点，`highlightCurrent` 高亮它。点击节点触发 `node-click`，当前节点变化触发 `current-change`，点击展开 / 收起触发 `node-expand-change`。

键盘：节点获得焦点后，↑ / ↓ 在可用节点间移动（首尾循环）；→ 展开收起的节点，已展开时进入第一个子节点；← 收起展开的节点，已收起时回到父节点；显示复选框时 Enter / 空格切换勾选。整棵树只有一个节点可由 Tab 进入：初始为第一个勾选的可用节点，之后跟随焦点。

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
	<div class="tree-demo">
		<Checkbox v-model="isAccordion">同级手风琴</Checkbox>
		<Tree
			:data="data"
			:accordion="isAccordion"
			:expanded-values="['install']"
			current-node-value="install"
			auto-expand-parent
			highlight-current
			@node-click="handleNodeClick"
			@current-change="handleCurrentChange"
			@node-expand-change="handleExpandChange"
		/>
		<p class="tree-demo__result">当前节点：{{ current }}；{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Checkbox, Tree } from '@deot/vc';

const isAccordion = ref(false);
const current = ref('条目 A-2');
const status = ref('等待操作');
const data = [
	{ value: 'guide', label: '分组 A', children: [{ value: 'start', label: '条目 A-1' }, { value: 'install', label: '条目 A-2' }] },
	{ value: 'components', label: '分组 B', children: [{ value: 'tree', label: '条目 B-1' }, { value: 'table', label: '条目 B-2' }] }
];

const handleNodeClick = ({ data: row }) => {
	status.value = `node-click：${row.label}`;
};

const handleCurrentChange = ({ data: row, oldNode }) => {
	current.value = `${oldNode ? oldNode.getter.label : '无'} → ${row.label}`;
};

const handleExpandChange = ({ data: row, expanded }) => {
	status.value = `node-expand-change：${row.label} ${expanded ? '展开' : '收起'}`;
};
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.tree-demo__result {
	margin: 0;
}
</style>
```
:::

### 连接线

`showLine` 用竖线连接同级节点，层级较深时便于看出节点属于哪个父级。显示连接线时，展开图标改为方框加减号，叶子节点为文件图标。某一级的最后一个节点之后没有线；筛选后按可见的节点判断。`TreeSelect` 的树形模式同样支持，级联模式（`cascader`）不生效。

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
	<div class="tree-demo">
		<Checkbox v-model="isShowLine">显示连接线</Checkbox>
		<Tree :data="data" :show-line="isShowLine" default-expand-all />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Checkbox, Tree } from '@deot/vc';

const isShowLine = ref(true);
const data = [
	{
		value: '1',
		label: '分组 1',
		children: [
			{ value: '1-1', label: '分组 1-1', children: [{ value: '1-1-1', label: '条目 1-1-1' }, { value: '1-1-2', label: '条目 1-1-2' }] },
			{ value: '1-2', label: '条目 1-2' }
		]
	},
	{ value: '2', label: '条目 2' },
	{ value: '3', label: '分组 3', children: [{ value: '3-1', label: '条目 3-1' }, { value: '3-2', label: '条目 3-2' }] }
];
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}
</style>
```
:::

### 勾选、筛选与自定义标签

`showCheckbox` 开启勾选，`v-model` 保存节点值。`checkStrategy` 决定勾选是否联动、以及 `v-model` 回填哪些节点：

| 取值 | 勾选 | 回填 | 示例（父节点 `p` 与它的子节点 `c1`、`c2` 都已勾选） |
| --- | --- | --- | --- |
| `all`（默认） | 父子联动 | 全部勾选的节点 | `['p', 'c1', 'c2']` |
| `parent` | 父子联动 | 子孙全选时只回填父节点 | `['p']` |
| `child` | 父子联动 | 只回填最深的勾选节点；懒加载未展开的父节点也算 | `['c1', 'c2']` |
| `strict` | 父子独立 | 勾选的节点 | `['p', 'c1', 'c2']` |

`max` 限制勾选的数量，与 [Select](../select/README.md) 同义（Tree 默认 `0`）：

| 取值 | 勾选 |
| --- | --- |
| `0`（默认） | 不限数量 |
| 大于 `1` | 最多 `max` 项，按回填的值计数（与 `checkStrategy` 有关）；选满后未勾选、半选的节点不可勾选，已勾选的可以取消；一次勾选会使回填的数量超过上限时，整次不生效 |
| `1` | 互斥单选，父子不联动；`checkStrategy` 为 `child` 时只有叶子可选，其余取值任意节点可选。不显示复选框、开启 `checkOnClickNode` 时，点行即选中（展开点图标），选中的节点为主色 |

传入的值不必与回填方式一致：联动时，值里的父节点表示整棵子树勾选，三种形态都能还原出同样的勾选状态，下次交互再按当前方式回填；运行时切换 `checkStrategy` 不会主动改写 `v-model`。节点的 `disabled` 只限制交互勾选，不禁止展开或设置当前节点；子孙里有未勾选的禁用节点时，父节点不会变为勾选，`parent` 回填的是能勾选的子节点。

调用 `filter(value)` 时，必须提供 `filterNode(value, data, node)`；命中节点的祖先会保留显示并展开。以空值（如 `''`）调用时清除筛选，并恢复第一次筛选前的展开状态：筛选期间展开的节点收起，筛选期间手动收起的保持收起。`renderNodeLabel` 接收 `{ row, store }`，分别为原始数据和节点对象。`checkOnClickNode` 让点击标签也切换勾选；用户切换勾选后触发 `check`，每个勾选或半选状态变化的节点触发 `check-change`。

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
	<div class="tree-demo">
		<Input v-model="keyword" placeholder="筛选节点" @input="handleFilter" />
		<Select v-model="checkStrategy" :data="strategies" />
		<Tree
			ref="tree"
			v-model="values"
			:data="data"
			:check-strategy="checkStrategy"
			:filter-node="filterNode"
			:render-node-label="renderLabel"
			:expand-on-click-node="false"
			check-on-click-node
			show-checkbox
			default-expand-all
			@check="handleCheck"
			@check-change="handleCheckChange"
		/>
		<div class="tree-demo__row">
			<Button @click="handleSelect">选择条目 A</Button>
			<Button @click="handleClear">清空勾选</Button>
			<Button @click="handleRead">读取叶节点</Button>
		</div>
		<p class="tree-demo__result">节点值：{{ values.join(', ') || '无' }}；最近读取：{{ result || '尚未读取' }}</p>
		<p class="tree-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { h, ref } from 'vue';
import { Button, Input, Select, Tree } from '@deot/vc';

const tree = ref();
const keyword = ref('');
const values = ref([]);
const strategies = ['all', 'parent', 'child', 'strict'].map(value => ({ value, label: value }));
const checkStrategy = ref('all');
const result = ref('');
const status = ref('等待操作');
const data = [{ value: 'group-a', label: '分组 A', children: [
	{ value: 'item-a', label: '条目 A' },
	{ value: 'item-b', label: '条目 B' },
	{ value: 'item-c', label: '条目 C（禁用）', disabled: true }
] }];

const filterNode = (value, row) => !value || row.label.includes(value);
const renderLabel = ({ row }) => h('span', `${row.label} · ${row.value}`);

const handleFilter = () => {
	tree.value.filter(keyword.value);
};

const handleSelect = () => {
	values.value = ['item-a'];
};

const handleClear = () => {
	values.value = [];
};

const handleRead = () => {
	result.value = tree.value.getCheckedNodes(true).map(node => node.states.data.label).join('、') || '无';
};

const handleCheck = ({ data: row, checked, checkedValues }) => {
	status.value = `check：${row.label} ${checked ? '勾选' : '取消'}，共 ${checkedValues.length} 项`;
};

const handleCheckChange = ({ data: row, checked, indeterminate }) => {
	status.value += `；check-change：${row.label} ${checked ? '勾选' : indeterminate ? '半选' : '未选'}`;
};
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 480px;
}

.tree-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.tree-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 字段映射与值的形状

`keyValue` 把节点字段映射到自己的数据（只传需要改的字段）。非数组的 `v-model` 按 `separator` 拆分与连接；数字节点值配字符串 `v-model` 时开启 `numeric`；`nullValue` 指定非数组值清空后返回的值。`indent` 设置每级缩进（px）。没有数据时显示 `emptyText`，`empty` 插槽优先。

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
	<div class="tree-demo">
		<Tree
			v-model="value"
			:data="data"
			:key-value="{ value: 'id', label: 'name', children: 'items' }"
			:indent="32"
			:null-value="null"
			separator="|"
			numeric
			show-checkbox
			default-expand-all
		/>
		<p class="tree-demo__result">v-model：{{ JSON.stringify(value) }}</p>
		<div class="tree-demo__row">
			<Tree :data="[]" empty-text="没有节点" class="tree-demo__empty" />
			<Tree :data="[]" class="tree-demo__empty">
				<template #empty>
					<span>插槽：暂无内容</span>
				</template>
			</Tree>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Tree } from '@deot/vc';

const value = ref('11|12');
const data = [
	{ id: 1, name: '分组一', items: [{ id: 11, name: '条目 1-1' }, { id: 12, name: '条目 1-2' }] },
	{ id: 2, name: '分组二', items: [{ id: 21, name: '条目 2-1' }] }
];
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 480px;
}

.tree-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.tree-demo__empty {
	width: 200px;
	border: 1px solid var(--vc-color-light-deeper);
}

.tree-demo__result {
	margin: 0;
}
</style>
```
:::

### 懒加载

`lazy` 与 `loadData(node)` 配合使用，回调返回子节点数组的 Promise。根数据由 `data` 提供；展开未加载节点时才请求子节点。已知叶节点可设置 `isLeaf: true`，加载后返回空数组也会成为叶节点。显示复选框时，`checkDescendants` 让勾选未加载的父节点也触发加载，把子节点一并勾选。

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
	<div class="tree-demo">
		<Tree :data="data" :load-data="loadData" lazy show-checkbox check-descendants />
		<p class="tree-demo__result">加载次数：{{ count }}。展开或勾选“远程目录”加载子节点。</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Tree } from '@deot/vc';

const count = ref(0);
const data = [{ value: 'remote', label: '远程目录' }, { value: 'readme', label: '说明文件', isLeaf: true }];

const loadData = async (node) => {
	count.value++;
	await new Promise(resolve => setTimeout(resolve, 500));
	return [1, 2].map(index => ({ value: `${node.getter.value}-${index}`, label: `文件 ${index}`, isLeaf: true }));
};
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.tree-demo__result {
	margin: 0;
}
</style>
```
:::

### 节点操作与方法

通过 ref 调用方法读写勾选、当前节点和数据。程序化勾选（`setChecked`、`setCheckedValues`、`setCheckedNodes`）直接修改树状态，不发出 `update:modelValue`，结果用 `getCheckedValues` 等读取。右键节点触发 `node-contextmenu`，注册监听时阻止原生菜单。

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
	<div class="tree-demo">
		<div class="tree-demo__row">
			<Button @click="handleAppend">追加到分组 A</Button>
			<Button @click="handleInsert">在 B-1 前后插入</Button>
			<Button @click="handleUpdate">替换分组 B 的子节点</Button>
			<Button @click="handleRemove">移除当前节点</Button>
		</div>
		<div class="tree-demo__row">
			<Button @click="handleSetChecked">勾选分组 A</Button>
			<Button @click="handleSetValues">只勾选 B-1</Button>
			<Button @click="handleSetNodes">按数据勾选 A-2</Button>
			<Button @click="handleSetCurrent">当前设为分组 B</Button>
			<Button @click="handleSetCurrentByValue">当前设为 A-1</Button>
		</div>
		<Tree
			ref="treeRef"
			:data="data"
			show-checkbox
			default-expand-all
			highlight-current
			@node-contextmenu="handleContextmenu"
		/>
		<Button @click="handleRead">读取状态</Button>
		<p class="tree-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Tree } from '@deot/vc';

const treeRef = ref();
const status = ref('等待操作');
let count = 0;
const data = [
	{ value: 'a', label: '分组 A', children: [{ value: 'a-1', label: '条目 A-1' }, { value: 'a-2', label: '条目 A-2' }] },
	{ value: 'b', label: '分组 B', children: [{ value: 'b-1', label: '条目 B-1' }] }
];

const handleAppend = () => {
	count++;
	treeRef.value.append({ value: `new-${count}`, label: `新节点 ${count}` }, 'a');
};

const handleInsert = () => {
	count++;
	treeRef.value.insertBefore({ value: `before-${count}`, label: `前插 ${count}` }, 'b-1');
	treeRef.value.insertAfter({ value: `after-${count}`, label: `后插 ${count}` }, 'b-1');
};

const handleUpdate = () => {
	treeRef.value.updateKeyChildren('b', [{ value: 'b-1', label: '条目 B-1' }, { value: 'b-2', label: '条目 B-2' }]);
};

const handleRemove = () => {
	const key = treeRef.value.getCurrentKey();
	key !== null && treeRef.value.remove(key);
};

const handleSetChecked = () => {
	treeRef.value.setChecked('a', true, true);
};

const handleSetValues = () => {
	treeRef.value.setCheckedValues(['b-1']);
};

const handleSetNodes = () => {
	treeRef.value.setCheckedNodes([data[0].children[1]]);
};

const handleSetCurrent = () => {
	treeRef.value.setCurrentNode(data[1]);
};

const handleSetCurrentByValue = () => {
	treeRef.value.setCurrentNodeByData('a-1');
};

const handleRead = () => {
	const tree = treeRef.value;
	const node = tree.getNode('a-1');
	const path = tree.getNodePath('a-1').map(row => row.label).join(' / ');
	status.value = [
		`getNodeKey：${tree.getNodeKey(node)}，路径：${path}`,
		`勾选：${tree.getCheckedValues().join(', ') || '无'}`,
		`半选：${tree.getHalfCheckedValues().join(', ') || '无'}（${tree.getHalfCheckedNodes().length} 个节点）`,
		`当前：${tree.getCurrentNode()?.label ?? '无'}`
	].join('；');
};

const handleContextmenu = ({ data: row }) => {
	status.value = `node-contextmenu：${row.label}`;
};
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.tree-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.tree-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 拖拽节点

设置 `draggable` 后，从节点任意位置按下并移动超过 4px 开始拖拽（触摸设备需长按约 300ms），被拖节点的克隆随指针移动；行的上、中、下区域分别表示 `before`、`inner`、`after`，`inner` 将节点追加到目标的子节点末尾。已展开且有子节点的行没有 `after` 区域。指针靠近树所在滚动容器（浮层、外层 Scroller 或页面）的上下边缘时自动滚动；按 Esc 取消。

拖拽基于鼠标与触摸事件实现，不使用浏览器原生拖拽，因此事件参数里的 `event` 为最近一次的 `MouseEvent` / `TouchEvent`（没有 `dataTransfer`）。从输入框、按钮、链接、复选框、展开图标上按下不会发起拖拽；自定义标签里的其他交互元素加上 class `vc-drag-ignore` 也不会。

`allowDrag({ node, data })` 决定能否开始拖拽；`allowDrop({ node, data, targetNode, position, from, to })` 分别判断三个落点区域，被拒绝的区域让给相邻区域。`from`、`to` 为 `{ parent, index }`，根级 `parent` 为 `null`，`to.index` 按移除被拖节点后的下标计算。拖拽过程依次触发 `node-dragstart`、`node-dragenter` / `node-dragover` / `node-dragleave`；成功移动会先发出 `node-drop`，再发出 `node-dragend`。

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
	<div class="tree-demo">
		<Checkbox v-model="isSameLevel">只允许同级排序</Checkbox>
		<Tree
			:data="data"
			:allow-drag="allowDrag"
			:allow-drop="allowDrop"
			draggable
			default-expand-all
			@node-dragstart="handleDragstart"
			@node-dragenter="handleDragenter"
			@node-dragover="handleDragover"
			@node-dragleave="handleDragleave"
			@node-drop="handleDrop"
			@node-dragend="handleDragend"
		/>
		<p class="tree-demo__result">{{ result }}</p>
		<p class="tree-demo__result">{{ trace }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Checkbox, Tree } from '@deot/vc';

const isSameLevel = ref(false);
const result = ref('拖动节点后查看落点');
const trace = ref('');
const data = [
	{ value: 'group', label: '分组', children: [{ value: 'a', label: '条目 A' }, { value: 'b', label: '条目 B' }] },
	{ value: 'c', label: '条目 C' },
	{ value: 'locked', label: '固定节点（不可拖动）', isLocked: true }
];

const allowDrag = ({ data: row }) => !row.isLocked;
const allowDrop = ({ from, to }) => !isSameLevel.value || from.parent === to.parent;

const handleDragstart = ({ data: row }) => {
	trace.value = `node-dragstart：${row.label}`;
};

const handleDragenter = ({ targetNode }) => {
	trace.value = `node-dragenter：${targetNode.getter.label}`;
};

const handleDragover = ({ targetNode }) => {
	trace.value = `node-dragover：${targetNode.getter.label}`;
};

const handleDragleave = ({ targetNode }) => {
	trace.value = `node-dragleave：${targetNode.getter.label}`;
};

const handleDrop = ({ data: row, targetNode, position, from, to }) => {
	result.value = `${row.label} → ${targetNode.getter.label} (${position})，下标 ${from.index} → ${to.index}`;
};

const handleDragend = ({ dropped }) => {
	trace.value = `node-dragend：${dropped ? '已移动' : '未移动'}`;
};
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.tree-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 大量数据

`virtualized` 开启后只渲染滚动容器可视范围附近的节点（基于 [RecycleList](../recycle-list/README.md)），节点很多、展开很深时挂载、展开与滚动的耗时不随节点数增长。树沿用所在的滚动容器：最近的外层 Scroller 或可滚动的祖先（在 TreeSelect 里即浮层），没有时为页面，因此需要放在有固定高度的滚动容器里，或者让页面本身滚动。过渡动画、键盘、勾选、筛选与拖拽的行为不变；拖到滚动容器边缘时自动滚动。`scrollToNode` 滚动到节点，尚未渲染的节点同样可用。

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
	<div class="tree-demo">
		<div class="tree-demo__row">
			<Button @click="handleScroll">滚动到条目 80-50</Button>
		</div>
		<Scroller height="320px" class="tree-demo__scroller">
			<Tree ref="treeRef" :data="data" virtualized show-checkbox />
		</Scroller>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Scroller, Tree } from '@deot/vc';

const treeRef = ref();
const data = Array.from({ length: 100 }, (_, i) => ({
	value: `${i + 1}`,
	label: `分组 ${i + 1}`,
	children: Array.from({ length: 100 }, (__, j) => ({ value: `${i + 1}-${j + 1}`, label: `条目 ${i + 1}-${j + 1}` }))
}));

const handleScroll = () => {
	treeRef.value.scrollToNode('80-50', { align: 'center' });
};
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 360px;
}

.tree-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.tree-demo__scroller {
	border: 1px solid var(--vc-color-light-deeper);
}
</style>
```
:::

- 行高按渲染出来的行估计，各行等高时滚动条长度与定位从一开始就准确；自定义标签使行高不一致时，未渲染的部分按已渲染的估计，滚动到时校正。
- 浏览器的页内查找只能找到已渲染的节点。

### 过渡动画

设置 `animated` 后，展开收起（点击、`expandedValues`、`accordion`）、筛选、增删节点、拖拽落下时，节点从原处滑到新的位置，收起与移除的淡出，展开与新增的淡入；连续操作从当时的位置继续。默认关闭，可以通过[全局配置](../vc/README.md#过渡动画全局配置)统一开启。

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
	<div class="tree-demo">
		<div class="tree-demo__row">
			<Button @click="handleInsert">插入分组</Button>
			<Button @click="handleRemove">移除第一个分组</Button>
			<Button @click="handleFilter">筛选 / 取消</Button>
			<Switch v-model="isAnimated" />
			<span>animated</span>
		</div>
		<Tree
			ref="tree"
			:data="data"
			:animated="isAnimated"
			:expanded-values="[1]"
			:filter-node="(value, row) => row.label.includes(value)"
			draggable
		/>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Switch, Tree } from '@deot/vc';

let count = 0;
const createGroup = () => {
	count++;
	return {
		value: count,
		label: `分组 ${count}`,
		children: Array.from({ length: 3 }, (_, i) => ({ value: `${count}-${i + 1}`, label: `条目 ${count}-${i + 1}` }))
	};
};
const tree = ref();
const data = ref(Array.from({ length: 4 }, createGroup));
const isAnimated = ref(true);
let isFiltered = false;

const handleInsert = () => (data.value = data.value.toSpliced(1, 0, createGroup()));
const handleRemove = () => (data.value = data.value.slice(1));
const handleFilter = () => {
	isFiltered = !isFiltered;
	tree.value.filter(isFiltered ? '2' : '');
};
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.tree-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

- 节点按 `value` 对应，`data` 整体换成新对象时同样有过渡。
- 只处理看得见的节点，耗时不随节点数增长；前后没有共同的节点（首次有数据、整体换掉）、拖拽途中自动展开、系统开启了“减少动态效果”时直接显示结果。
- 更多组合见[过渡动画示例](./examples/animated.vue)。

### 树选择与级联搜索

`max` 与 Select 同义，`TreeSelect` 默认 `1`：单选时没有复选框，点节点（级联模式点项）即选中并关闭面板，再次点已选中的节点只关闭；选中的节点为主色，级联模式打开时展开到已选的节点。`checkStrategy` 为 `child` 时只有叶子可选，其余取值任意节点可选，单选时父子不联动。多选写 `:max="0"`（不限）或具体的上限，选满后未勾选的节点不可勾选。

`cascader` 开启鼠标悬停展开的级联列，`expandDirection` 控制级联列的展开方向，取值与 [Cascader](../cascader/README.md#展开方向) 相同。`searchable` 开启搜索，取值与 [Select](../select/README.md#搜索方式与键盘) 相同：默认在输入框内直接输入（输入框跟在标签之后，输入为空时按 Backspace 移除最后一个标签），`searchable="popover"` 改为在面板顶部显示搜索栏。按节点的整条路径（各级文字用 ` / ` 连接）匹配，与 Cascader 一致：关键词可以分别落在不同层级（如 `浙江 杭州`），父节点命中时其子孙节点也一并列出；关键词的分隔规则由 `searchMatch` 设置，见 [Select 搜索规则](../select/README.md#搜索规则)，全局键为 `TreeSelect.searchMatch`。树形模式保留层级，级联模式显示完整路径列表。关闭面板会清空搜索；多选时勾选或取消一个节点后也会清空，`:clear-search-on-select="false"` 时保留。树形模式打开面板时展开已选节点及其祖先，勾选不会展开节点；搜索展开命中节点的祖先，清空搜索词后恢复搜索前的展开状态。非独立勾选时，搜索结果中的父节点仍会联动所有子孙节点，包括隐藏节点。

多选标签默认只占一行；超出宽度的标签折叠为 `+N`，悬停可查看并移除。`maxTags` 限制可见标签数，`maxTagLines` 控制行数，设为 `0` 表示不限制。`checkStrategy` 与 Tree 相同；联动时标签展示完整路径，只显示没有被其他已选节点包含的那一层：`all` / `child` 为最深的勾选节点，`parent` 为子孙全选的父节点。移除标签时连同它的祖先与子孙一起移出值。`tagOptions` 设置标签的颜色、图标等，用法见 [Select 标签样式](../select/README.md#标签样式)；为函数时 `label` 是标签显示的文字（联动时为完整路径），`row` 为该节点的数据。

输入框聚焦时按 Enter 打开面板，Esc 关闭并把焦点还给输入框，Tab 关闭并移到下一个可聚焦元素。面板打开后的按键随内容而定：

| 面板内容 | 按键 |
| --- | --- |
| 树形 | 焦点留在输入框，↑ / ↓ 在可见节点间移动高亮（首尾循环）；← / → 收起或展开高亮的节点，已收起时 ← 回到父节点、已展开时 → 进入第一个子节点（搜索词为空时）；Enter 切换勾选（单选时选中并关闭）。打开时高亮第一个勾选的节点 |
| 级联列 | ↑ / ↓ 在当前列内移动，← / → 回到父级或进入子级（搜索词为空时），Enter 切换勾选（单选时选中并关闭） |
| 级联搜索结果 | ↑ / ↓ 移动高亮，Enter 切换勾选（单选时选中并关闭） |

背景色只表示当前高亮（键盘移动或鼠标悬停），是否勾选由复选框表示（单选时为主色文字）。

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
	<div class="tree-demo">
		<div class="tree-demo__row">
			<Checkbox v-model="isCascader">级联列</Checkbox>
			<Checkbox v-model="isDisabled">禁用</Checkbox>
			<Select v-model="checkStrategy" :data="strategies" class="tree-demo__select" />
		</div>
		<TreeSelect
			v-model="values"
			:data="data"
			:cascader="isCascader"
			:check-strategy="checkStrategy"
			:disabled="isDisabled"
			:max="0"
			:max-tags="2"
			:max-tag-lines="2"
			:clear-search-on-select="false"
			:search-match="{ or: [' ', ',', '，'] }"
			expand-direction="auto"
			searchable
			clearable
			search-placeholder="搜索条目，空格表示任一命中"
		/>
		<p class="tree-demo__result">节点值：{{ values.join(', ') || '无' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Checkbox, Select, TreeSelect } from '@deot/vc';

const isCascader = ref(false);
const strategies = ['all', 'parent', 'child', 'strict'].map(value => ({ value, label: value }));
const checkStrategy = ref('all');
const isDisabled = ref(false);
const values = ref(['item-a1', 'item-b1']);
const data = [
	{ value: 'group-a', label: '分组 A', children: [{ value: 'item-a1', label: '条目 A' }, { value: 'item-a2', label: '条目 B' }] },
	{ value: 'group-b', label: '分组 B', children: [{ value: 'item-b1', label: '条目 B' }, { value: 'item-b2', label: '条目 C', disabled: true }] }
];
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 400px;
}

.tree-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.tree-demo__select {
	width: 160px;
}

.tree-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 树选择的面板与值

`trigger`、`placement`、`arrow` 设置面板的触发方式、位置与箭头，`autoWidth` 让面板按内容计算宽度，`portal` 为 `false` 时面板挂在组件根节点内；`tag` 设置触发器根元素，`id` 传给输入框。`formatter` 生成单选输入框的文字；非数组的值按 `separator` 拆分与连接，`numeric` 把字符串转为数字，`nullValue` 为清空后的值。

点击清空按钮触发 `clear`，用户操作改变面板可见性时触发 `visible-change`，面板挂载触发 `ready`，关闭触发 `close`；通过 ref 调用 `toggle`、`close` 控制面板。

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
	<div class="tree-demo">
		<TreeSelect
			id="tree-select-demo-target"
			v-model="single"
			:data="data"
			:formatter="labels => labels.map(label => label.split(' / ').pop()).join('')"
			:null-value="null"
			:auto-width="false"
			trigger="hover"
			placement="top-left"
			tag="section"
			arrow
			clearable
			@clear="handleClear"
		/>
		<div class="tree-demo__row">
			<Button @click="handleToggle">切换面板</Button>
			<Button @click="handleClose">关闭面板</Button>
		</div>
		<TreeSelect
			ref="selectRef"
			v-model="multiple"
			:data="data"
			:max="0"
			:portal="false"
			separator="|"
			numeric
			@visible-change="handleVisibleChange"
			@ready="handleReady"
			@close="handleCloseEvent"
		/>
		<p class="tree-demo__result">单选：{{ JSON.stringify(single) }}；多选：{{ JSON.stringify(multiple) }}；{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, TreeSelect } from '@deot/vc';

const selectRef = ref();
const single = ref(11);
const multiple = ref('11|21');
const status = ref('等待操作');
const data = [
	{ value: 1, label: '分组一', children: [{ value: 11, label: '条目 1-1' }, { value: 12, label: '条目 1-2' }] },
	{ value: 2, label: '分组二', children: [{ value: 21, label: '条目 2-1' }] }
];

const handleToggle = () => {
	selectRef.value.toggle();
};

const handleClose = () => {
	selectRef.value.close();
};

const handleClear = () => {
	status.value = '触发 clear';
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
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 400px;
}

.tree-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.tree-demo__result {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
```
:::

### 远程搜索

TreeSelect 的 `loadData(keyword, instance)` 用于搜索，不是 Tree 的懒加载回调，未开启 `searchable` 时不会调用。组件以 250ms 防抖调用它，等待期间输入框后缀显示加载图标，没有数据时面板内也显示加载图标，不提示无数据；调用方需更新 `data`，Promise 的返回值不会自动成为数据源。启用后关闭本地过滤，仅保留匹配高亮。打开下拉时，如果还没有数据，或当前数据是按某个关键词加载的，会立即以空关键词调用一次，用于加载默认数据；关闭下拉时只重置搜索词，不调用它；多选时勾选后清空搜索词，会立即以空关键词调用一次。搜索结果里没有已选节点时，标签沿用上次查到的路径与文字，继续勾选也不会丢掉它们。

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
	<div class="tree-demo">
		<TreeSelect
			v-model="values"
			:data="data"
			:load-data="loadData"
			:max="0"
			check-strategy="strict"
			searchable
			clearable
			search-placeholder="输入条目 A 或 B"
		/>
		<p class="tree-demo__result">节点值：{{ values.join(', ') || '无' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { TreeSelect } from '@deot/vc';

const source = [{ value: 'item-a', label: '条目 A' }, { value: 'item-b', label: '条目 B' }];
const data = ref(source);
const values = ref([]);
let requestId = 0;

const loadData = async (keyword) => {
	const id = ++requestId;
	await new Promise(resolve => setTimeout(resolve, 400));
	if (id === requestId) data.value = source.filter(row => row.label.includes(keyword));
};
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	max-width: 400px;
}

.tree-demo__result {
	margin: 0;
}
</style>
```
:::

### 树选择只读文字

TreeSelect 的 `plaintext` 只按 `value` 在 `data` 中查出已选项的文字并显示，不渲染输入框与面板：输出一个没有样式的 `<span class="vc-tree-select-plaintext">`，不能交互，`class`、`style` 等 attribute 落在它上面。优先于 `disabled`。

- 文字与多选标签一致：联动时每个最深的已选节点一条完整路径（各级以 ` / ` 连接），`strict` 时为节点自身的文字；经 `formatter(labels, value)` 生成，默认以 `, ` 连接，可返回 VNode。
- 没有值或查不到时显示 `extra`，未传时为空，不显示占位文字。
- 不会调用 `loadData`：远程搜索的场景需要让 `data` 包含已选节点。
- `MTreeSelect` 同样支持，输出 `<span class="vcm-tree-select-plaintext">`。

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
	<div class="tree-demo">
		<div>单选：<TreeSelect model-value="a-2" :data="data" plaintext /></div>
		<div>多选：<TreeSelect :model-value="['a-1', 'b-1']" :data="data" :max="0" plaintext /></div>
		<div>空值：<TreeSelect :data="data" extra="-" plaintext /></div>
	</div>
</template>

<script setup>
import { TreeSelect } from '@deot/vc';

const data = [
	{ value: 'a', label: '分组 A', children: [{ value: 'a-1', label: '条目 A-1' }, { value: 'a-2', label: '条目 A-2' }] },
	{ value: 'b', label: '分组 B', children: [{ value: 'b-1', label: '条目 B-1' }] }
];
</script>

<style scoped>
.tree-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}
</style>
```
:::

## 移动端

`MTree` 与 `Tree` 结构相同，根节点另有标记类 `.vcm-tree`（`.vc-tree.vcm-tree`），属性、事件和方法一致；过渡动画、勾选联动、`max`、筛选、懒加载、虚拟化、拖拽与键盘两端通用。尺寸按 750 稿设计，写为 `calc(var(--vc-rem) * n)`，随 `--vc-rem` 缩放，底栏切换 `rem` 可查看不同屏宽下的效果。树选择见下方 [MTreeSelect](#mtreeselect)。

### MTree

下例开启 `checkOnClickNode`，点行即勾选；`indent` 为 750 稿长度。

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
	<div class="m-tree-demo">
		<MTree v-model="value" :data="data" :expanded-values="['1']" :indent="48" show-checkbox check-on-click-node />
		<p class="m-tree-demo__result">{{ value.join(', ') || '无' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MTree } from '@deot/vc';

const value = ref(['1-1']);
const data = [
	{
		value: '1',
		label: '分组 1',
		children: [
			{ value: '1-1', label: '条目 1-1' },
			{ value: '1-2', label: '条目 1-2，名称较长的一项，超出屏幕宽度时在末尾显示省略号' }
		]
	},
	{ value: '2', label: '分组 2', children: [{ value: '2-1', label: '条目 2-1' }] }
];
</script>

<style scoped>
.m-tree-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 16);
}

.m-tree-demo__result {
	margin: 0;
	padding-inline: calc(var(--vc-rem) * 32);
}
</style>
```
:::

尺寸如下（括号内为 375 宽下的 px）：

| 项 | 值 |
| --- | --- |
| 行 | 高 88（44），字号 28（14），右侧留白 32（16） |
| 展开图标 | 大小 28（14），左侧留白 30（15）、右侧 14（7），整块高 88（44）可点 |
| 多选框 | `MCheckbox`，与文字间距 16（8），整行高可点 |
| 缩进 | `indent` 为 750 稿长度，默认 32（每级 16） |
| 加载图标 | `MSpin`，大小 24（12） |
| 空状态 | 最小高度 240（120） |

与桌面端的差异：

| 项 | 桌面端 | 移动端 |
| --- | --- | --- |
| 节点文字 | 不换行，超出时横向溢出 | 单行显示，超出省略；`renderNodeLabel` 的内容不受影响 |
| 悬停 / 按下 | 悬停时显示浅灰底（`hover-background`） | 没有悬停；按下时显示 `background-color-light`（同 MList），替换系统的点击高亮 |
| 虚拟化 | 内部为 `RecycleList` | 内部为 `MRecycleList`，使用原生滚动与系统滚动条 |
| 拖拽 | 按住节点拖动 | 长按节点约 300ms 后拖动，期间不触发页面滚动与系统菜单 |
| 单选的选中节点 | 主色文字 | 主色加粗，行尾打勾（同 MSelect 的已选项） |

点行的行为与桌面端一致：默认展开 / 收起，勾选点多选框；需要点行勾选时开启 `checkOnClickNode`。

两端的尺寸都写成局部变量 `--vc-tree-<键>`（见[局部](#局部)），移动端在 `.vcm-tree` 上覆盖，与样式的加载顺序无关。悬停样式只在可悬停的设备上生效（`@media (hover: hover)`）。

### MTreeSelect

`MTreeSelect` 是独立的移动端组件：点击触发区（默认为 `MListItem`，`label`、`labelWidth`、`arrow` 传给它）从底部弹出，弹层中依次为搜索框（`searchable`）、汇总栏与固定高度的 `MTree`。值的形状与转换、`max`、`checkStrategy` 与桌面端 `TreeSelect` 相同，选择、搜索与回填沿用桌面端的树形模式；没有级联列模式（逐级选择用 [MCascader](../cascader/README.md)）与标签折叠。

- 单选（`max` 为 `1`，默认）：没有复选框，点节点即选中（展开点图标），选中的节点为主色加粗、行尾打勾；`confirm` 为 `false` 时点选即提交并关闭，否则由「确定」提交。`checkStrategy` 为 `child` 时只有叶子可选，点父节点仍是展开。
- 多选：多选框 + 汇总栏「已选 N 项」（有上限时带上限，数量为回填的值的个数），选满后未勾选的节点不可勾选；总是需要「确定」，`confirm` 为 `false` 时按 `'top'`。顶部工具栏的文字由 `cancelText`、`okText` 设置；提交时触发 `ok`，点「取消」触发 `cancel`。
- 清空（`clearable`）：`confirm` 为 `'bottom'` 时在底部「清空 / 确定」，其余在汇总栏右端（点击触发 `clear`）；不需要确定时清空即提交空值并关闭。不可清空时，一项都没选不能确定。
- 弹层内的值在「确定」时提交，取消时丢弃；打开时已选节点及其祖先展开，第一个已选节点滚到列表中间（经 Tree 的 `scrollToNode`，`virtualized` 下同样可用）；搜索词变化后列表回到顶部。
- `virtualized`：同 Tree，只渲染列表可视范围附近的节点（基于 MRecycleList），默认不开启。
- 显示的文字同桌面端的标签：联动时为没有被其他已选节点包含的那一层的完整路径（各级以 ` / ` 连接），独立勾选时为节点自身的文字；`formatter` 可自定义，默认插槽替换整个触发区。
- 远程搜索（`searchable` + `loadData`）：契约与时机同桌面端的[远程搜索](#远程搜索)，与 MSelect 相同——250ms 防抖、由调用方更新 `data`、加载期间搜索框右侧显示加载图标（结果返回前不提示无数据）、打开时数据缺失或过期则按空关键词加载一次；只高亮不过滤，结果之外的已选值不受勾选影响，文字沿用上次查到的。弹层打开期间 `data` 的变化同步到弹层；`MTreeSelect.open` 时 `loadData` 的 Promise 解析为数组则直接作为结果。
- 树的滚动区高度为局部变量 `--vc-tree-select-panel-height`（默认 750 稿 768）。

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
	<div class="m-tree-demo">
		<MTreeSelect
			v-model="single"
			:data="data"
			:formatter="labels => labels.join('、')"
			label="单选"
			label-width="200"
			title="选择分类"
			confirm="bottom"
			@visible-change="handleVisibleChange"
			@close="handleClose"
		/>
		<MTreeSelect
			v-model="multiple"
			:data="data"
			:max="3"
			:search-match="{ or: [' ', ',', '，'] }"
			check-strategy="child"
			label="多选（最多 3 项）"
			label-width="200"
			title="选择条目"
			cancel-text="返回"
			ok-text="完成"
			searchable
			clearable
			@ok="handleOk"
			@cancel="handleCancel"
			@clear="handleClear"
			@change="handleChange"
		/>
		<MTreeSelect v-model="custom" :data="data" :arrow="false" title="选择分类">
			<template #default="{ label }">
				<div class="m-tree-demo__trigger">{{ label.length ? label.join('、') : '自定义触发区，点击选择' }}</div>
			</template>
		</MTreeSelect>
		<div class="m-tree-demo__actions">
			<MButton type="primary" @click="handleOpen">MTreeSelect.open 直接调用</MButton>
		</div>
		<p class="m-tree-demo__result">single：{{ single }}；multiple：{{ multiple }}；open：{{ opened }}</p>
		<p class="m-tree-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MButton, MTreeSelect } from '@deot/vc';

const single = ref('');
const multiple = ref([]);
const custom = ref('');
const opened = ref('');
const status = ref('等待操作');
const data = Array.from({ length: 4 }, (_, i) => ({
	value: `${i + 1}`,
	label: `分类 ${i + 1}`,
	children: Array.from({ length: 3 }, (__, j) => ({ value: `${i + 1}-${j + 1}`, label: `条目 ${i + 1}-${j + 1}` }))
}));

const handleVisibleChange = (visible) => {
	status.value = `visible-change：${visible}`;
};

const handleClose = () => {
	status.value = '触发 close';
};

const handleOk = (value, labels) => {
	status.value = `ok：${labels.join('、')}`;
};

const handleCancel = () => {
	status.value = '触发 cancel';
};

const handleClear = () => {
	status.value = '触发 clear';
};

const handleChange = (value) => {
	status.value = `change：${value.join(', ') || '空'}`;
};

const handleOpen = async () => {
	try {
		const result = await MTreeSelect.open({ modelValue: opened.value, data, title: '直接调用' });
		opened.value = result.value;
	} catch {
		status.value = '已取消';
	}
};
</script>

<style scoped>
.m-tree-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 16);
}

.m-tree-demo__trigger {
	padding: calc(var(--vc-rem) * 24) calc(var(--vc-rem) * 32);
	color: var(--vc-color-primary);
}

.m-tree-demo__actions {
	display: flex;
	padding-inline: calc(var(--vc-rem) * 32);
}

.m-tree-demo__result {
	margin: 0;
	padding-inline: calc(var(--vc-rem) * 32);
	overflow-wrap: anywhere;
}
</style>
```
:::

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-tree-<参数>`、`--vc-tree-select-<参数>` 覆盖；TreeSelect 的级联搜索结果与搜索命中的文字使用 `--vc-select-paths-<参数>`、`--vc-select-highlight-<参数>`，级联模式的空状态使用 `--vc-select-empty-<参数>`。同一参数可能作用于多个状态；多命名空间时在使用位置中标明。

Tree 使用 tree，TreeSelect 的选项背景、级联面板及输入附加区使用 tree-select。内部拖入节点文字使用可覆盖的 color-contrast-light。TreeSelect 的树模式与级联模式使用同一组选项背景，级联搜索结果使用 select-paths，普通 Tree 的背景参数保持独立。

TreeSelect 使用 `portal: true` 时，选项变量需设置在浮层祖先（例如 body）或通过 `portalClass` 为浮层配置，触发器上的局部变量不会自动传入浮层。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-contrast-light | 内部拖入节点文字（tree） | `#FFFFFF`（亮暗主题相同） |
| color-dark-lighter | 树节点及级联选项文字（tree / tree-select）；级联搜索结果文字（select-paths） | 亮色：`#515151`；暗色：`#D9D9D9` |
| color-dark-lightest | 展开图标，显示连接线时的加减号与文件图标（tree） | 亮色：`#64758B`；暗色：`#C9C9C9` |
| color-dark-extralight | 空状态、加载、附加图标及禁用文字（tree / tree-select）；级联搜索结果的禁用文字（select-paths）；级联模式的空状态（select-empty） | 亮色：`#909399`；暗色：`#B9B9B9` |
| color-neutral-light | 级联列分隔线（tree-select） | 亮色：`#EDEFF1`；暗色：`#3B4354` |
| color-primary | 拖拽落点及当前浏览的级联选项文字（tree / tree-select）；搜索命中的文字（select-highlight） | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-primary-lighter | 当前节点高亮背景（tree，`highlightCurrent`） | `rgba(45, 140, 240, 0.2)` |
| background-color-lightest | 树背景及拖拽跟随行的背景（tree）；MTreeSelect 弹层面板背景（tree-select-panel） | 亮色：`#FFFFFF`；暗色：`#252B3A` |
| border-color | 连接线（tree，`showLine`） | 亮色：`#D5D9E1`；暗色：`#4C566B` |
| box-shadow-floating | 拖拽跟随行的阴影（tree） | 亮色：`0 4px 12px rgb(0 0 0 / 12%)`；暗色：`0 4px 12px rgb(0 0 0 / 32%)` |
| color-neutral-deep | 树节点悬停及键盘焦点的底色（10%）、显示连接线时加减号的方框（16%，tree）；TreeSelect 树节点高亮、级联选项悬停（10%）及当前浏览（16%）的底色（tree-select）；级联搜索结果高亮的底色（10%，select-paths） | `#86909C` |
| background-color-light | 移动端按下节点的底色（tree） | 亮色：`#F7F8FA`；暗色：`#2D3444` |

### 局部

Tree 的尺寸写成局部变量 `--vc-tree-<键>`，可以在树或它的祖先上覆盖；移动端的取值见[移动端](#移动端)。

| 键 | 说明 | 默认值 |
| --- | --- | --- |
| font-size | 节点文字的字号 | `12px` |
| row-height | 行高 | `26px` |
| icon-size | 展开图标的大小 | `14px` |
| icon-padding | 展开图标四周的内边距（可点区域） | `5px` |
| checkbox-gap | 复选框与文字的间距 | `8px` |
| loading-gap | 加载图标与文字的间距 | `8px` |
| empty-height | 空状态的最小高度 | `60px` |
| line-color | 连接线的颜色 | `border-color` |
| hover-background | 悬停的底色 | `color-neutral-deep` 的 10% |
| focus-background | 键盘聚焦行的底色（鼠标点按后不显示） | 同 `hover-background` |
| inset | 底色左右的留白；为 0 时要带单位 | `0px`；TreeSelect 为 `6px` |
| gap | 底色上下的留白，算在行高内 | `1px` |
| radius | 底色的圆角 | `6px` |

TreeSelect 的底色为 `--vc-tree-select-hover-background`（高亮，10%）、`--vc-tree-select-active-background`（级联中当前浏览的选项，16%）；MTreeSelect 树的滚动区高度为 `--vc-tree-select-panel-height`（默认 750 稿 768），见[移动端](#移动端)。

## API

下表用 `Value` 表示 `string | number`，`NodeData` 表示调用方的节点数据，`Node` 表示由 `getNode` 等方法返回的节点对象（包含 `states.data`、`getter`、`childNodes` 等）。这些名称仅用于说明，不是包入口导出的类型。

### Tree 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| data | 层级数据，每个节点值必须全树唯一 | `NodeData[]` | - | `[]` |
| modelValue | 勾选值，支持 `v-model`；建议使用数组 | `string \| number \| any[]` | - | `undefined` |
| keyValue | 节点字段映射，见下表；替代旧文档的 `treeProps` / `nodeKey` | `Record<string, string>` | - | 见下表 |
| emptyText | 空状态文案，`empty` 插槽优先，未设置时取全局 [`renderEmpty`](../vc/README.md#空状态全局配置)；支持空字符串覆盖。字符串按文本渲染，也可传渲染函数或 `{ type, value }`，见 [Customer](../customer/README.md) | `string \| number \| Function \| { type: string; value: any }` | - | 当前语言的“暂无数据” |
| showCheckbox | 显示复选框 | `boolean` | - | `false` |
| checkStrategy | 勾选联动与 `v-model` 回填方式，见上文“勾选、筛选与自定义标签” | `string` | `all`、`parent`、`child`、`strict` | `'all'` |
| checkDescendants | 懒加载时，深度勾选可触发未加载子节点的加载 | `boolean` | - | `false` |
| expandedValues | 要展开的节点值；更新时展开列出的节点，不自动收起其他节点 | `Value[]` | - | `[]` |
| defaultExpandAll | 默认展开已有子数据的节点 | `boolean` | - | `false` |
| autoExpandParent | 按 `expandedValues` 展开时同时展开祖先 | `boolean` | - | `true` |
| expandOnClickNode | 点击标签也展开 / 收起 | `boolean` | - | `true` |
| checkOnClickNode | 点击标签也切换勾选；`max` 为 `1` 时点可选的节点只选中、不展开 | `boolean` | - | `false` |
| accordion | 同级节点互斥展开 | `boolean` | - | `false` |
| currentNodeValue | 初始化当前节点值；后续修改使用实例方法 | `Value` | - | `undefined` |
| highlightCurrent | 高亮当前节点 | `boolean` | - | `false` |
| renderNodeAfterExpand | 已废弃，不再生效：节点逐行渲染，收起的子孙本来就不渲染 | `boolean` | - | `true` |
| renderNodeLabel | 自定义标签，参数为 `{ row, store }` | `(props: { row: NodeData; store: Node }) => VNodeChild` | - | - |
| lazy | 开启子节点懒加载 | `boolean` | - | `false` |
| loadData | 懒加载回调，返回子数据 | `(node: Node) => Promise<NodeData[]>` | - | - |
| filterNode | `filter()` 的筛选回调 | `(value: any, data: NodeData, node: Node) => boolean` | - | - |
| indent | 每级缩进，单位 px；`MTree` 为 750 稿长度，默认 `32` | `number` | - | `18` |
| showLine | 显示连接线，见[连接线](#连接线) | `boolean` | - | `false` |
| virtualized | 只渲染滚动容器可视范围附近的节点，用于大量数据；见[大量数据](#大量数据) | `boolean` | - | `false` |
| animated | 节点的展开收起、增删、移动是否带过渡，见[过渡动画](#过渡动画)。未传时读取全局 `Tree.animated`，仍缺省为 `false` | `boolean` | - | `false` |
| draggable | 开启节点拖拽 | `boolean` | - | `false` |
| allowDrag | 拖拽许可 | `({ node, data }) => boolean` | - | - |
| allowDrop | 落点许可，参数见“拖拽节点” | `({ node, data, targetNode, position, from, to }) => boolean` | - | - |
| separator | 字符串勾选值的分隔符 | `string` | - | `','` |
| numeric | 把输入值中的字符串转为数字；value 按 `===` 比较，数字 `data` 配字符串值时需开启；字符串值的输出仍为字符串 | `boolean` | - | `false` |
| max | 勾选数量：`1` 为互斥单选，大于 `1` 为最多 `max` 项，`0` 为不限，见上文“勾选、筛选与自定义标签”；非数组的 `v-model` 在 `1` 时输出该值，其余按 `separator` 连接 | `number` | `>= 0` | `0` |
| nullValue | 清空时返回的值：值不是数组且为空时生效（数组值清空仍为 `[]`）；不设置时字符串值为 `''` | `number \| string \| object` | - | `undefined` |
| iconClass | 已声明的兼容属性，当前渲染未使用 | `string` | - | - |
| allowDispatch | 交互改变值时通知 FormItem | `boolean` | - | `true` |

### Tree keyValue

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| value | 唯一节点值字段 | `string` | - | `'value'` |
| label | 标签字段 | `string` | - | `'label'` |
| children | 子节点数组字段 | `string` | - | `'children'` |
| disabled | 禁止交互勾选的字段 | `string` | - | `'disabled'` |
| isLeaf | 懒加载叶节点字段；建议保留默认字段名 | `string` | - | `'isLeaf'` |

只传部分字段时，其余字段取默认值，例如 `{ value: 'id', label: 'name' }`。公开类型为字符串映射。

### Tree 事件

`checkedNodes`、`halfCheckedNodes` 是节点对象数组，原始数据从 `node.states.data` 读取。节点事件中的 `data` 则直接是原始数据。

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue / change | 交互导致勾选值变化 | `(value, summary)` | `summary` 包含 `checkedNodes`、`checkedValues`、`halfCheckedNodes`、`halfCheckedValues`；`checkedNodes` / `checkedValues` 按 `checkStrategy` 回填 |
| check | 用户切换勾选后 | `({ node, data, checked, checkedNodes, checkedValues, halfCheckedNodes, halfCheckedValues })` | 含本次节点和整棵树状态；`checkedNodes` / `checkedValues` 同 `update:modelValue` |
| check-change | 节点勾选或半选状态变化 | `({ node, data, checked, indeterminate })` | 联动时可针对多个节点触发；同一次操作引起的变化在其结束后每个节点发出一次，收起而未渲染的节点也会发出 |
| node-click | 点击节点 | `({ node, data, instance, event })` | `instance` 为节点组件实例，`event` 为原生事件 |
| node-contextmenu | 右键节点 | `({ node, data, instance, event })` | 注册监听时阻止原生右键菜单 |
| current-change | 点击切换当前节点 | `({ node, data, oldNode })` | `oldNode` 无前值时为 `null`；重复点击同节点不触发 |
| node-expand-change | 点击展开 / 收起 | `({ node, data, expanded, instance })` | `expanded` 为当前操作的展开状态；`instance` 为节点组件实例，虚拟化时行未渲染（如键盘操作已滚出视口的节点）为 `undefined` |
| node-dragstart | 开始拖拽 | `({ node, data, event })` | `node` / `data` 为被拖节点 |
| node-dragenter / node-dragleave / node-dragover | 进入 / 离开 / 经过目标 | `({ node, data, targetNode, event })` | `targetNode` 为目标节点 |
| node-drop | 成功移动节点 | `({ node, data, targetNode, position, from, to, event })` | `position` 为 `before` / `inner` / `after`；位置定义见“拖拽节点” |
| node-dragend | 拖拽结束 | `({ node, data, targetNode, position, dropped, event })` | `dropped` 表示是否移动；无落点或按 Esc 取消时 `position` 为 `null`。各拖拽事件的 `event` 为最近一次的 `MouseEvent` / `TouchEvent` |

### Tree 方法

通过组件 ref 调用。程序化勾选方法直接修改树状态，不主动发出 `update:modelValue` / `change`；需要同步外部值时优先修改 `v-model`，或读取 `getCheckedValues()` 后自行赋值。`getCheckedNodes` / `getCheckedValues` 读取全部勾选节点，不按 `checkStrategy` 过滤。

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| filter | 筛选节点，必须配置 `filterNode`；空值清除筛选并恢复筛选前的展开状态 | `(value: any)` | `void` |
| getNode | 按值、原始数据或节点对象查找 | `(data: Value \| NodeData \| Node)` | `Node \| null` |
| getNodeKey | 读取节点的值字段 | `(node: Node)` | `Value` |
| getNodePath | 读取从根级到目标的原始数据路径 | `(data: Value \| NodeData \| Node)` | `NodeData[]`，找不到时为 `[]` |
| scrollToNode | 滚动到节点，祖先未展开时先展开（不触发 `node-expand-change`）；`virtualized` 下尚未渲染的节点同样可用。`align` 为 `start` 时节点已完整可见则不动，否则置顶；`center` 总是居中；`nearest` 已完整可见则不动，否则贴近离得近的一边 | `(data: Value \| NodeData \| Node, options?: { align?: 'start' \| 'center' \| 'nearest' })`，`align` 默认 `'start'` | `Promise<void>` |
| getCheckedNodes | 读取勾选节点，可只取叶节点或包含半选节点 | `(leafOnly = false, includeHalfChecked = false)` | `Node[]` |
| getCheckedValues | 读取勾选值 | `(leafOnly = false)` | `Value[]` |
| getHalfCheckedNodes | 读取半选节点 | - | `Node[]` |
| getHalfCheckedValues | 读取半选值 | - | `Value[]` |
| setCheckedNodes | 按原始数据数组设置勾选 | `(nodes: NodeData[], leafOnly = false)` | `void` |
| setCheckedValues | 按节点值设置勾选 | `(values: Value[])` | `void` |
| setChecked | 设置一个节点；`deep` 控制是否向下联动 | `(data: Value \| NodeData \| Node, checked: boolean, deep?: boolean)` | `void` |
| getCurrentNode | 读取当前节点原始数据 | - | `NodeData \| null` |
| getCurrentKey | 读取当前节点值 | - | `Value \| null` |
| setCurrentNode | 按已存在的原始节点数据设置当前节点 | `(data: NodeData)` | `void` |
| setCurrentNodeByData | 按值、数据或节点对象设置当前节点；有当前节点时传 `null` 可清除 | `(data: Value \| NodeData \| Node \| null)` | `void` |
| append | 添加子节点，省略父节点时添加到根级 | `(data: NodeData, parent?: Value \| NodeData \| Node)` | `void` |
| remove | 移除节点 | `(data: Value \| NodeData \| Node)` | `void` |
| insertBefore / insertAfter | 在参考节点前 / 后插入 | `(data: NodeData, reference: Value \| NodeData \| Node)` | `void` |
| updateKeyChildren | 替换指定节点的子数据 | `(value: Value, children: NodeData[])` | `void` |

### Tree 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| empty | 自定义空状态，优先于 emptyText | - |

### TreeSelect 属性

TreeSelect 使用固定的 `value` / `label` / `children` / `disabled` 数据字段，不透传 Tree 的全部属性。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue | 选中的节点值，支持 `v-model` | `string \| number \| any[]` | - | `undefined` |
| data | 节点数据 | `NodeData[]` | - | `[]` |
| checkStrategy | 勾选联动与 `v-model` 回填方式，同 Tree | `string` | `all`、`parent`、`child`、`strict` | `'all'` |
| renderNodeLabel | 自定义树节点 / 级联列标签；级联搜索结果使用路径文本 | `(props: { row: NodeData; store: Node }) => VNodeChild` | - | - |
| showLine | 树形模式显示[连接线](#连接线)；级联模式不生效 | `boolean` | - | `false` |
| max | 同 Select：`1` 为单选（没有复选框，点节点选中并关闭），大于 `1` 为多选、最多 `max` 项，`0` 为多选不限；多选时显示标签 | `number` | `>= 0` | `1` |
| maxTags | 最多显示的标签数，`0` 或不传表示不限 | `number` | `>= 0` | - |
| maxTagLines | 标签最多行数，`0` 表示不限 | `number` | `>= 0` | `1` |
| tagOptions | 标签的 [Tag 属性](../tag/README.md)，或按标签返回的函数，同 [Select](../select/README.md#标签样式) | `SelectTagProps \| ((payload: { value: any; label: string; row?: NodeData }) => SelectTagProps \| null \| undefined)` | - | - |
| disabled | 禁用交互 | `boolean` | - | `false` |
| clearable | 悬停时显示清空按钮 | `boolean` | - | `false` |
| placeholder | 输入框占位文案（通过 attribute 传入），支持空字符串 | `string` | - | 当前语言的“请选择” |
| plaintext | 只显示已选项的文字，不渲染输入框与面板，没有样式、不能交互；见[树选择只读文字](#树选择只读文字) | `boolean` | - | `false` |
| extra | 无选中标签时的输入框显示值 | `string` | - | `''` |
| formatter | 根据已选项的文字生成显示内容：单选输入框的文字（需返回字符串）与 `plaintext` 的文字（可返回 VNode） | `(labels: string[], value) => any` | - | 以 `, ` 连接，跳过空文字 |
| searchable | 开启搜索：`'inline'` 在输入框内直接输入，`'popover'` 在面板顶部显示搜索栏；`true` 按全局的 [`searchMode`](../vc/README.md#搜索全局配置)，未配置时为 `'inline'` | `boolean \| 'inline' \| 'popover'` | - | `false` |
| searchPlaceholder | 搜索时的占位文案：内联搜索为面板打开且未选中时输入框的占位，`popover` 为搜索栏的占位 | `string` | - | `''` |
| searchMatch | 搜索关键词的分隔符：`and` 分开的词都要命中，`or` 分开的组命中任一即可；未传时读全局配置（`TreeSelect.searchMatch` → `searchMatch`），见 [Select 搜索规则](../select/README.md#搜索规则) | `{ and?: string \| string[]; or?: string \| string[] }` | - | `{ and: ' ', or: [',', '，'] }` |
| emptyText | 没有内容（无数据、搜不到）时面板的内容，`empty` 插槽优先，未设置时取全局 [`renderEmpty`](../vc/README.md#空状态全局配置)；等待远程搜索的结果时不显示 | `string \| number \| Function \| { type: string; value: any }` | - | 当前语言的“暂无数据” / “暂无匹配数据” |
| clearSearchOnSelect | 多选时勾选或取消一个节点后清空搜索词；`false` 时保留，可在同一批结果里继续勾选 | `boolean` | - | `true` |
| loadData | 防抖搜索回调，需自行更新 `data`；调用时机见[远程搜索](#远程搜索) | `(keyword: string, instance: ComponentInternalInstance) => Promise<unknown>` | - | - |
| cascader | 使用级联列面板 | `boolean` | - | `false` |
| virtualized | 只渲染可视范围附近的节点：树形模式同 Tree 的[大量数据](#大量数据)；级联模式各列与搜索结果同 Cascader 的[大量数据](../cascader/README.md#大量数据)，列宽固定 | `boolean` | - | `false` |
| animated | 节点的展开收起、增删、移动是否带过渡（仅树形模式），见[过渡动画](#过渡动画)。未传时读取全局 `Tree.animated`，仍缺省为 `false` | `boolean` | - | `false` |
| expandDirection | 级联列的展开方向（仅 `cascader`）：`left` 向左展开，`auto` 右侧放不下时朝空间更大的一侧 | `string` | `right`、`left`、`auto` | `'right'` |
| autoWidth | 面板按内容计算宽度 | `boolean` | - | 未指定时跟随 `cascader` |
| portal | 下拉挂到 body；`false` 挂在组件根节点内，可能被祖先 overflow 裁剪 | `boolean` | - | `true` |
| portalClass | 面板附加类名 | `string \| object \| any[]` | - | - |
| trigger | 面板触发方式，沿用 Popover | `string` | `hover` / `strictHover` / `click` / `focus` / `custom` | `'click'` |
| placement | 面板位置，沿用 Popover | `string` | 见 Popover | `'bottom-left'` |
| arrow | 显示面板箭头 | `boolean` | - | `false` |
| tag | 触发器根元素 | `string` | - | `'div'` |
| id | 输入框 id | `string` | - | - |
| separator | 字符串值分隔符 | `string` | - | `','` |
| numeric | 把输入值中的字符串转为数字；value 按 `===` 比较，数字 `data` 配字符串值时需开启；字符串值的输出仍为字符串 | `boolean` | - | `false` |
| nullValue | 同 Tree | `number \| string \| object` | - | `undefined` |

继承声明的 `renderOption`、`renderOptionGroup`、`renderLabel`、`label` 当前不参与 TreeSelect 渲染；自定义节点内容请使用 `renderNodeLabel`。

### TreeSelect 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue / change | 勾选、移除标签或清空 | `(value, labels: string[])` | `labels` 是当前展示标签文本，联动模式为完整路径 |
| clear | 点击清空按钮 | - | 随后发出值变化事件 |
| visible-change | 点击触发器、点击外部、输入或按 Enter 改变面板可见性时触发；清空、Esc、Tab 或调用方法引起的关闭不触发 | `(visible: boolean)` | 当前是否打开 |
| ready | 面板组件挂载 | - | 由 Popover 转发 |
| close | 面板关闭 | - | 由 Popover 转发 |

### TreeSelect 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| close | 关闭面板 | - | `void` |
| toggle | 指定可见性或切换当前状态 | `(visible?: boolean)` | `void` |

TreeSelect 实例还暴露 `treeSelectId`、`isActive`、`multiple`、`current`、`currentValueGroups`、`searchRegex`。通常使用 `v-model` 和上面的方法即可。Tree 与 TreeSelect 都没有消费调用方插槽，标签定制使用 `renderNodeLabel`。

### TreeSelect 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| empty | 没有内容（无数据、搜不到）时的内容，优先于 `emptyText` | - |

### MTreeSelect 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue / data / max / checkStrategy / separator / numeric / nullValue / renderNodeLabel / showLine / virtualized / animated | 同 TreeSelect | - | - | 同 TreeSelect（`max` 为 `1`） |
| clearable | 可清空，见上文 | `boolean` | - | `false` |
| searchable | 树上方显示搜索框，按整条路径匹配（规则同桌面端），命中节点的祖先自动展开 | `boolean` | - | `false` |
| searchPlaceholder | 搜索框的占位文字 | `string` | - | `''` |
| searchMatch | 搜索关键词的分隔符，同 TreeSelect，未传时读全局配置 | `{ and?: string \| string[]; or?: string \| string[] }` | - | `{ and: ' ', or: [',', '，'] }` |
| emptyText | 没有内容（无数据、搜不到）时弹层中的内容，`empty` 插槽优先，未设置时取全局 [`renderEmpty`](../vc/README.md#空状态全局配置)；等待远程搜索的结果时不显示 | `string \| number \| Function \| { type: string; value: any }` | - | 当前语言的“暂无数据” / “暂无匹配数据” |
| loadData | 远程搜索回调，开启 `searchable` 时生效，见上文 | `(keyword: string, instance: ComponentInternalInstance) => Promise<unknown>` | - | - |
| label | 条目标签 | `string \| number \| Function \| { type: string; value: any }` | - | - |
| labelWidth | 条目标签宽度，750 稿长度，传给 MListItem | `string \| number` | - | `''` |
| arrow | 条目箭头；禁用时不显示 | `boolean \| string` | - | `right` |
| disabled | 禁用，点击不打开 | `boolean` | - | `false` |
| plaintext | 只显示已选项的文字，不渲染 MListItem 与弹层，没有样式、不能交互；见[树选择只读文字](#树选择只读文字) | `boolean` | - | `false` |
| extra | `formatter` 返回空值时显示的文字，允许空字符串 | `string` | - | 当前语言的 `vc.TreeSelect.placeholder`；`plaintext` 时为 `''` |
| formatter | 根据已选项的文字生成显示内容 | `(labels: string[], value) => any` | - | 以 `, ` 连接，跳过空文字 |
| title | 弹层标题，见 [Customer](../customer/README.md) | `string \| number \| Function \| { type: string; value: any }` | - | `''` |
| confirm | 由「确定」提交：`true` / `'top'` 为顶部的「取消 / 确定」，`'bottom'` 为底部的「清空 / 确定」按钮；多选为 `false` 时按 `'top'` | `boolean \| string` | `true`、`false`、`top`、`bottom` | `false` |
| cancelText | 顶部工具栏的取消文案 | `string` | - | 当前语言的 `vc.Picker.cancelText` |
| okText | 确定按钮的文案 | `string` | - | 当前语言的 `vc.Picker.okText` |

### MTreeSelect 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | 提交后更新绑定值 | `(value, labels)` | 形状同桌面端；`labels` 为显示的文字 |
| change | 提交时触发 | `(value, labels)` | 同上 |
| ok | 提交时触发（单选点选自动提交，或点「确定」） | `(value, labels)` | 同上 |
| cancel | 点「取消」，不提交 | - | - |
| clear | 弹层内点击「清空」 | - | - |
| visible-change | 弹层显示状态变化 | `(visible: boolean)` | - |
| close | 弹层关闭动画完成 | - | - |

### MTreeSelect 插槽与方法

| 名称 | 说明 | 参数 / 返回值 |
| --- | --- | --- |
| default 插槽 | 自定义可点击的触发内容，替代 MListItem | `{ label: string[], value }`，显示的文字与当前绑定值 |
| empty 插槽 | 弹层中没有内容（无数据、搜不到）时的内容，优先于 `emptyText` | - |
| open 方法 | 直接打开弹层，通过 `onOk(value, labels)` 接收结果；兼容 `value` 作为初始值的别名，同时传入时以 `modelValue` 为准 | 参数为弹层的属性（上表中除触发区以外的）与 `onOk`、`onCancel()`、`onClear()`、`onVisibleChange(visible)`、`onClose()`；返回 Portal 实例，可 `await` 得到 `{ value, labels }`（同 `onOk`，取消时拒绝），可调用 `destroy()` |

### 主题与语言

Tree 使用 `--vc-tree-*`，TreeSelect 使用 `--vc-tree-select-*` 组件覆盖变量，默认回退到共享亮暗主题。Tree 悬停及键盘焦点的底色为 `--vc-tree-hover-background`（鼠标点按后不显示焦点底色），`highlightCurrent` 的当前节点高亮使用 `color-primary-lighter`；TreeSelect 选项的底色为 `--vc-tree-select-hover-background`。拖入高亮文字使用 `color-contrast-light`，默认保持白色，以配合主色背景。

滚动期间不显示节点的悬停背景（Tree 与 TreeSelect 的两种模式）：滚动的列表带 `.vc-select-list.is-scrolling`，停止约 150ms 后移除，节点从静止的鼠标下经过时不逐行闪；自定义节点内容的悬停样式也可以用它限定。

内置文案使用 `vc.Tree.emptyText`、`vc.TreeSelect.placeholder`、`vc.TreeSelect.noMatch`；通过 `VcInstance.configure({ locale })` 切换语言。节点标签、自定义渲染和显式传入的文案由调用方管理。

更多交互细节可参考[勾选数量示例](./examples/max.vue)、[节点事件示例](./examples/events.vue)、[搜索树示例](./examples/search.vue)、[拖拽示例](./examples/drag.vue)、[标签折叠示例](./examples/tree-select-tags.vue)、[标签样式示例](./examples/tree-select-tag-options.vue)、[搜索与键盘示例](./examples/tree-select-search.vue)与[挂载位置示例](./examples/tree-select-portal.vue)。
