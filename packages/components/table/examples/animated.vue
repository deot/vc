<!-- animated（默认开启）：删除、插入、排序、过滤、展开后行滑到新的位置，列换位、显隐时整列平移；连续操作从当时的位置继续。
首行每次重新生成对象、又没有 primary-key 时算作原地更新，行里的输入框不丢焦点；容器滚到底再删除，下方的按钮不跳动 -->
<template>
	<div class="table-animated">
		<div class="table-animated__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<div class="table-animated__controls">
			<Button v-for="item in ACTIONS" :key="item.label" @click="item.run">{{ item.label }}</Button>
			<span>共 {{ data.length }} 行；拖动行首的图标、表头可以换位</span>
		</div>
		<div class="table-animated__scroller" :class="{ 'is-container': controls.scroller === 'container' }">
			<Table
				:key="`${controls.mode}-${controls.content}-${controls.count}-${controls.scroller}`"
				ref="tableRef"
				v-model:column-layout="columnLayout"
				v-model:sort="sort"
				:data="tableData"
				:animated="controls.animated === 'on'"
				:height="controls.mode === 'height' ? 460 : void 0"
				:virtualized="controls.mode === 'virtualized'"
				:draggable="[false, true]"
				:primary-key="controls.content === 'form' ? void 0 : 'id'"
				border
				@update:data="handleDataUpdate"
			>
				<TableColumn type="drag" fixed="left" />
				<TableColumn v-if="controls.content === 'expand'" type="expand">
					<template #default="{ row }">
						<div class="table-animated__detail">{{ row.name }} 的明细：{{ row.note }}</div>
					</template>
				</TableColumn>
				<TableColumn prop="name" label="名称" :width="200" fixed="left" />
				<TableColumn prop="count" label="数量" :width="140" sortable />
				<TableColumn prop="ratio" label="占比" :width="140" sortable />
				<TableColumn prop="group" label="分组" :width="160" />
				<TableColumn prop="note" label="说明" :min-width="260">
					<template #default="{ row }">
						<Input v-if="row.id === 0" v-model="form.note" placeholder="逐字输入，不丢焦点" />
						<template v-else>{{ row.note }}</template>
					</template>
				</TableColumn>
				<TableColumn prop="action" label="操作" :width="100" fixed="right">
					<template #default="{ row }">
						<a v-if="row.id" class="table-animated__link" @click="handleRemove(row)">删除</a>
					</template>
				</TableColumn>
			</Table>
			<div class="table-animated__footer">
				<Button @click="source = [...source, createRow()]">在末尾添加</Button>
				<Button @click="source = source.slice(0, -1)">删除最后一行</Button>
			</div>
		</div>
	</div>
</template>
<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Input } from '../../input';
import { Select } from '../../select';

// 对照项：每项一个 Select
const CONTROLS = [
	{
		key: 'mode',
		label: '高度',
		data: [
			{ value: 'normal', label: '内容撑开' },
			{ value: 'height', label: '定高（表内滚动）' },
			{ value: 'virtualized', label: '虚拟滚动（页面滚动）' }
		]
	},
	{
		key: 'content',
		label: '内容',
		data: [
			{ value: 'plain', label: '普通行' },
			{ value: 'tree', label: '树形' },
			{ value: 'expand', label: '展开行' },
			{ value: 'form', label: '首行每次重新生成，无 primary-key' }
		]
	},
	{ key: 'count', label: '根行数', data: [10, 100, 1000, 10000].map(value => ({ value, label: `${value}` })) },
	{ key: 'scroller', label: '滚动', data: [{ value: 'page', label: '页面' }, { value: 'container', label: '容器内' }] },
	{ key: 'animated', label: 'animated', data: [{ value: 'on', label: 'true（默认）' }, { value: 'off', label: 'false' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data: options }) => [key, options[0].value])));

let count = 0;
const createRow = (hasChildren) => {
	const id = ++count;
	return {
		id,
		name: `条目 ${id}`,
		count: id * 389 % 997,
		ratio: id * 104729 % 100,
		group: `分组 ${'ABCDE'[id % 5]}`,
		note: `条目 ${id} 的说明`,
		...(hasChildren && { children: Array.from({ length: 4 }, () => createRow()) })
	};
};
const source = ref([]);
const sort = ref({});
const isFiltered = ref(false);
const columnLayout = ref([]);
const tableRef = ref();
let isAllExpanded = false;

const init = () => {
	count = 0;
	sort.value = {};
	isFiltered.value = false;
	columnLayout.value = [];
	isAllExpanded = false;
	source.value = Array.from({ length: controls.count }, (_, i) => createRow(controls.content === 'tree' && i % 2 === 0));
};
watch(() => [controls.mode, controls.content, controls.count], init, { immediate: true });

// 排序、过滤由使用方处理
const data = computed(() => {
	const rows = isFiltered.value ? source.value.filter(row => row.ratio >= 50) : source.value;
	const { prop, order } = sort.value;
	if (!order) return rows;
	return rows.toSorted((a, b) => (a[prop] - b[prop]) * (order === 'descending' ? -1 : 1));
});

// 首行由其他数据拼出来，每次都是新的对象
const form = reactive({ note: '' });
const tableData = computed(() => (controls.content === 'form' ? [{ id: 0, name: '条目 0', ...form }, ...data.value] : data.value));

const remove = (rows, id) => rows
	.filter(row => row.id !== id)
	.map(row => (row.children ? { ...row, children: remove(row.children, id) } : row));
const handleRemove = row => (source.value = remove(source.value, row.id));
// 拖拽后的顺序就是新的数据顺序
const handleDataUpdate = (rows) => {
	sort.value = {};
	source.value = rows.filter(row => row.id);
};

const toggleAll = () => {
	isAllExpanded = !isAllExpanded;
	data.value.slice(0, 200).forEach(row => tableRef.value.toggleRowExpansion(row, isAllExpanded));
};

const ACTIONS = [
	{ label: '插入到第 3 行', run: () => (source.value = source.value.toSpliced(2, 0, createRow())) },
	{ label: '删除前 2 行', run: () => (source.value = source.value.slice(2)) },
	{
		label: '按数量排序',
		run: () => (sort.value = { prop: 'count', order: sort.value.order === 'ascending' ? 'descending' : 'ascending' })
	},
	{ label: '过滤 / 取消', run: () => (isFiltered.value = !isFiltered.value) },
	{ label: '展开 / 收起第 1 行', run: () => tableRef.value.toggleRowExpansion(data.value[0]) },
	{ label: '展开 / 收起前 200 行', run: toggleAll },
	{
		label: '说明列移到最前',
		run: () => (columnLayout.value = columnLayout.value.toSorted((a, b) => (b.key === 'note') - (a.key === 'note')))
	},
	{
		label: '显示 / 隐藏数量列',
		run: () => (columnLayout.value = columnLayout.value.map(item => (item.key === 'count' ? { ...item, hidden: !item.hidden } : item)))
	}
];

// 右下角的性能读数：切换对照项或数据变化后清零
window.$perf?.observe();
watch([controls, data], () => window.$perf?.reset());
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.table-animated {
	padding: 12px;

	&__controls {
		display: flex;
		margin-bottom: 12px;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;

		.vc-select {
			width: 240px;
		}
	}

	&__scroller.is-container {
		max-height: 400px;
		overflow: auto;
	}

	&__footer {
		display: flex;
		padding: 12px 0;
		gap: 12px;
	}

	&__detail {
		padding: 16px;
	}

	&__link {
		cursor: pointer;
	}
}
</style>
