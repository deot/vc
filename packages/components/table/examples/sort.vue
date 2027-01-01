<!-- 本地排序：sortable="local" 用内置比较，传函数则自定义；sort 传数组为多列排序；树形逐层排序，get-span 按显示的行合并，排序期间行的把手置灰 -->
<template>
	<div class="table-sort-demo">
		<div class="table-sort-demo__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<div class="table-sort-demo__controls">
			<Button @click="handleInsert">添加一行</Button>
			<Button @click="handleEdit">第 1 行的数量改为 0</Button>
			<Button @click="sort = isMultiple ? [LEVEL_SORT] : LEVEL_SORT">写入：等级降序</Button>
			<span>{{ result }}</span>
		</div>
		<Table
			:key="scene"
			v-model:data="rows"
			v-bind="sortProps"
			:get-span="controls.content === 'span' ? getSpan : void 0"
			:height="controls.count > 100 ? 460 : void 0"
			:animated="controls.animated === 'on'"
			default-expand-all
			primary-key="id"
			border
			@sort-change="handleSortChange"
		>
			<TableColumn type="drag" />
			<TableColumn prop="name" label="名称" :min-width="200" :sortable="sortable" />
			<TableColumn prop="level" label="等级（比较函数）" :width="180" :sortable="sortable && compareLevel" />
			<TableColumn prop="count" label="数量（含空值）" :width="180" :sortable="sortable" />
			<TableColumn prop="amount" label="金额（文本）" :width="180" align="right" :sortable="sortable" />
			<TableColumn prop="date" label="日期" :width="180" :sortable="sortable" />
		</Table>
	</div>
</template>
<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Select } from '../../select';

// 对照项：每项一个 Select
const CONTROLS = [
	{
		key: 'content',
		label: '内容',
		data: [
			{ value: 'plain', label: '普通行' },
			{ value: 'tree', label: '树形（逐层排序）' },
			{ value: 'span', label: '等级相同的相邻行合并' }
		]
	},
	{
		key: 'state',
		label: 'sort',
		data: [
			{ value: 'controlled', label: '对象（单列）' },
			{ value: 'multiple', label: '数组（多列）' },
			{ value: 'uncontrolled', label: '不传，由表格记录' },
			{ value: 'rejected', label: '传入但不写回（不生效）' }
		]
	},
	{
		key: 'sortable',
		label: 'sortable',
		data: [{ value: 'local', label: 'local / 比较函数' }, { value: 'none', label: 'false' }]
	},
	{ key: 'count', label: '行数', data: [12, 1000, 10000].map(value => ({ value, label: `${value}` })) },
	{ key: 'animated', label: 'animated', data: [{ value: 'off', label: 'false（默认）' }, { value: 'on', label: 'true' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));

const LEVELS = ['低', '中', '高'];
// 只写升序，降序由表格反转
const compareLevel = (a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level);
const sortable = computed(() => controls.sortable === 'local' && 'local');

let count = 0;
const createRow = (hasChildren) => {
	const id = ++count;
	return {
		id,
		name: `条目 ${id}`,
		level: LEVELS[id * 7 % 3],
		count: id % 4 ? id * 389 % 997 : null,
		amount: (id * 3571 % 15000 / 100).toFixed(2),
		date: `2026-${String(id % 12 + 1).padStart(2, '0')}-${String(id * 5 % 28 + 1).padStart(2, '0')}`,
		...(hasChildren && { children: Array.from({ length: 3 }, () => createRow()) })
	};
};

const rows = ref([]);
const LEVEL_SORT = { prop: 'level', order: 'descending' };
const isMultiple = computed(() => controls.state === 'multiple');
const sort = ref({});
const result = ref('点表头排序');
const sortProps = computed(() => {
	if (controls.state === 'uncontrolled') return {};
	if (controls.state === 'rejected') return { sort: sort.value };
	return { 'sort': sort.value, 'onUpdate:sort': value => (sort.value = value) };
});
// 换内容、sort 的传法、行数时重建表格与数据
const scene = computed(() => `${controls.content}-${controls.state}-${controls.count}`);
watch(scene, () => {
	count = 0;
	sort.value = isMultiple.value ? [] : {};
	rows.value = Array.from({ length: controls.count }, (_, i) => createRow(controls.content === 'tree' && i % 2 === 0));
}, { immediate: true });

const handleSortChange = (value) => {
	const items = [value].flat().map(({ prop, order }) => `${prop} / ${order || '取消'}`);
	result.value = `sort-change：${items.join('，') || '无'}`;
};
const handleInsert = () => rows.value.push(createRow());
// 原地修改字段不重排，下一次增删或换排序条件时才排到新的位置
const handleEdit = () => (rows.value[0].count = 0);

// rows 为当前显示的行，排序后仍能与相邻的行比较
const getSpan = ({ row, column, rowIndex, rows: list }) => {
	if (column.prop !== 'level') return;
	if (list[rowIndex - 1]?.level === row.level) return [0, 0];
	let rowspan = 1;
	while (list[rowIndex + rowspan]?.level === row.level) rowspan++;
	return [rowspan, 1];
};

// 右下角的性能读数：切换对照项或排序后清零
window.$perf?.observe();
watch([controls, sort], () => window.$perf?.reset());
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.table-sort-demo {
	padding: 12px;

	&__controls {
		display: flex;
		margin-bottom: 12px;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;

		.vc-select {
			width: 220px;
		}
	}
}
</style>
