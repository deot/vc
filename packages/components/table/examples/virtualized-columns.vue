<!-- 横向虚拟化：virtualized 的第二项只渲染视区附近的非固定列，固定列始终渲染；可与纵向的三种模式叠加 -->
<template>
	<div class="virtualized-columns">
		<h3>横向虚拟化 Table：virtualized=[行, 列]</h3>
		<ol class="virtualized-columns__steps">
			<li>「列虚拟化」开启后，横向滚动时只渲染视区左右各半个视区宽内的列；滚出已渲染的范围才换一次窗口（看下方「渲染的列」）</li>
			<li>与「关闭」对照：列数越多，首屏与纵向滚动时每个新行的挂载越轻（右上角 longtask），DOM 中的单元格数见下方</li>
			<li>「合并」打开后，起点在窗口之前、跨入窗口的合并格照常渲染；「分组表头」与窗口相交时整格渲染</li>
			<li>「行高」不固定时，行高由已渲染的列撑开：横向滚动到更高的单元格时行会变高（建议固定行高）</li>
			<li>「列拖拽」开启后拖动表头到滚动区域边缘：表体横向滚动，被拖列滚出窗口后仍然渲染，新出现的列照常可以作为落点</li>
		</ol>
		<div class="virtualized-columns__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<p class="virtualized-columns__state">
			渲染的列：{{ rangeText }}；表体单元格 {{ cellCount }} 个
		</p>
		<!-- 换任一项时整体重新挂载，对照公平 -->
		<Table
			ref="tableRef"
			:key="tableKey"
			class="virtualized-columns__table"
			primary-key="id"
			border
			show-summary
			:fit="false"
			:data="rows"
			:height="controls.mode === 'height' ? 520 : undefined"
			:virtualized="[controls.mode === 'external', controls.columns === 'on']"
			:row-height="controls.rowHeight === 'fixed' ? 40 : undefined"
			:get-span="controls.span === 'on' ? getSpan : undefined"
			:affix="controls.mode === 'external'"
			:draggable="[false, controls.drag === 'on']"
		>
			<TableColumn label="序号" type="index" :fixed="fixed" :width="70" />
			<TableColumn label="名称" prop="name" :fixed="fixed" :width="120" />
			<template v-if="controls.group === 'on'">
				<TableColumn v-for="group in groups" :key="group.label" :label="group.label">
					<TableColumn
						v-for="column in group.columns"
						:key="column.prop"
						:label="column.label"
						:prop="column.prop"
						:width="column.width"
					/>
				</TableColumn>
			</template>
			<template v-else>
				<TableColumn
					v-for="column in columns"
					:key="column.prop"
					:label="column.label"
					:prop="column.prop"
					:width="column.width"
				/>
			</template>
			<TableColumn label="说明" :width="200">
				<template #default="{ row, rowIndex }">
					<!-- 每 7 行一个更高的单元格，用来观察不固定行高时的变化 -->
					<div :class="{ 'is-tall': rowIndex % 7 === 0 }">
						{{ row.desc }}
					</div>
				</template>
			</TableColumn>
			<TableColumn label="状态" prop="status" :fixed="fixed ? 'right' : undefined" :width="90" />
		</Table>
	</div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Select } from '../../select';

const CONTROLS = [
	{ key: 'columns', label: '列虚拟化', data: [{ value: 'on', label: '开启' }, { value: 'off', label: '关闭' }] },
	{ key: 'count', label: '列数', data: [50, 200, 1000].map(value => ({ value, label: `${value} 列` })) },
	{
		key: 'mode',
		label: '纵向',
		data: [
			{ value: 'height', label: 'height（行虚拟化）' },
			{ value: 'external', label: '外部视口（行虚拟化）' },
			{ value: 'none', label: '不虚拟化（100 行）' }
		]
	},
	{ key: 'rowHeight', label: '行高', data: [{ value: 'fixed', label: '固定 40' }, { value: 'auto', label: '不固定' }] },
	{ key: 'fixed', label: '固定列', data: [{ value: 'on', label: '左右固定' }, { value: 'off', label: '无' }] },
	{ key: 'span', label: '合并', data: [{ value: 'off', label: '无' }, { value: 'on', label: '分组列纵向合并 + 首行横向合并' }] },
	{ key: 'group', label: '分组表头', data: [{ value: 'off', label: '无' }, { value: 'on', label: '每 10 列一组' }] },
	{ key: 'drag', label: '列拖拽', data: [{ value: 'off', label: '关闭' }, { value: 'on', label: '开启（拖到边缘横向滚动）' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const tableKey = computed(() => JSON.stringify(controls));
const fixed = computed(() => (controls.fixed === 'on' ? 'left' : undefined));

const TYPES = ['类型 A', '类型 B', '类型 C'];
const STATUS = ['待处理', '进行中', '已完成', '已归档'];

// 数值列：第 1 列为分组，之后为数值；宽度在 100 ~ 160 之间变化
const columns = computed(() => Array.from({ length: controls.count }, (_, index) => ({
	prop: `value${index}`,
	label: index === 0 ? '分组' : `数值 ${index}`,
	width: 100 + (index % 4) * 20
})));
const groups = computed(() => {
	const result = [];
	for (let i = 0; i < columns.value.length; i += 10) {
		result.push({ label: `分组 ${i / 10 + 1}`, columns: columns.value.slice(i, i + 10) });
	}
	return result;
});

const genRows = (length, count) => Array.from({ length }, (_, rowIndex) => {
	const row = {
		id: rowIndex + 1,
		name: `条目 ${rowIndex + 1}`,
		desc: `说明 ${rowIndex + 1}`,
		status: STATUS[rowIndex % 4]
	};
	for (let c = 0; c < count; c++) {
		row[`value${c}`] = c === 0 ? TYPES[Math.floor(rowIndex / 2) % 3] : (rowIndex * 31 + c * 17) % 1000;
	}
	return row;
});
const rows = computed(() => genRows(controls.mode === 'none' ? 100 : 1000, controls.count));

// 分组列（列号 2，前面是序号与名称）每两行纵向合并；首行从第 4 列起横向合并 6 列
const getSpan = ({ rowIndex, columnIndex }) => {
	if (columnIndex === 2) return rowIndex % 2 === 0 ? [2, 1] : [0, 0];
	if (rowIndex === 0 && columnIndex >= 4 && columnIndex < 10) return columnIndex === 4 ? [1, 6] : [0, 0];
};

// 当前渲染的列与表体单元格数
const tableRef = ref();
const rangeText = computed(() => {
	const range = tableRef.value?.store.layout.states.columnRange;
	if (!range) return '全部';
	const [left, right] = tableRef.value.store.layout.fixedBounds.value;
	return `非固定列 ${range.start} ~ ${range.end}（固定 ${left} + ${tableRef.value.store.states.columns.length - right} 列）`;
});
const cellCount = ref(0);
let timer;
onMounted(() => {
	timer = setInterval(() => {
		cellCount.value = document.querySelectorAll('.virtualized-columns__table .vc-table__tbody .vc-table__td').length;
	}, 300);
});

// 最长任务与 JS 堆由 preload 显示在右上角：切换任一项时清零
window.$perf?.observe();
watch(controls, () => window.$perf?.reset());
onBeforeUnmount(() => {
	clearInterval(timer);
	window.$perf?.disconnect();
});
</script>

<style lang="scss">
.virtualized-columns {
	padding: 12px 24px;
	font-size: 13px;
	color: #080f20;
	background: #fff;

	&__steps {
		padding-left: 20px;
		margin: 8px 0;
		line-height: 22px;
		color: #4e5969;
	}

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 12px;

		.vc-select {
			width: 240px;
		}
	}

	&__state {
		margin: 0 0 8px;
		color: #4e5969;
	}

	.is-tall {
		height: 60px;
	}
}
</style>
