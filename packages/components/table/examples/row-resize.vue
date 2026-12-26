<!-- 调整行高：resizable 的第一项开启后，拖动表体单元格的下缘调整这一行的行高 -->
<template>
	<div class="row-resize">
		<h3>调整行高 Table：resizable=[行高, 列宽]</h3>
		<ol class="row-resize__steps">
			<li>鼠标移到任一单元格的下缘，光标变为上下箭头；按下拖动显示辅助线与当前行高，松开后行高生效并触发 row-resize（见下方）</li>
			<li>「行高」为函数时，保存的行高经 row-height 回填；切换任一项会重新挂载，函数模式下拖过的行高仍在</li>
			<li>「纵向」为 height / 外部视口时，拖高、拖矮一行后滚开再滚回，行高保持，后面的行随之推移</li>
			<li>「合并」打开后，分组列每两行合并：拖动合并格的下缘调整它跨过的第二行，显示的也是第二行的行高</li>
			<li>「列宽拖拽」开启后，鼠标移到表头右缘（边线两侧都可以）时边线高亮，拖动时当前列宽显示在表头里；页面滚动到表头吸顶后同样如此</li>
			<li>「整行拖拽排序」打开后，在下缘按下只调整行高；其余位置按下照常拖动排序</li>
		</ol>
		<div class="row-resize__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<p class="row-resize__state">row-resize：{{ log }}</p>
		<!-- 换任一项时整体重新挂载 -->
		<Table
			:key="tableKey"
			v-model:data="rows"
			primary-key="id"
			:border="controls.border === 'on'"
			divider
			:resizable="[controls.row === 'on', controls.column === 'on']"
			:height="controls.mode === 'height' ? 480 : undefined"
			:virtualized="controls.mode === 'external'"
			:affix="controls.mode !== 'height'"
			:row-height="rowHeight"
			:get-span="controls.span === 'on' ? getSpan : undefined"
			:draggable="controls.drag === 'on'"
			@row-resize="handleResize"
		>
			<TableColumn label="序号" type="index" fixed="left" :width="70" />
			<TableColumn label="分组" prop="group" :width="100" />
			<TableColumn label="名称" prop="name" :width="140" />
			<TableColumn label="说明" prop="desc" :line="4" :min-width="320" />
			<TableColumn label="数值" prop="value" align="right" :width="100" />
			<TableColumn label="状态" prop="status" fixed="right" :width="90" />
		</Table>
	</div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Select } from '../../select';

const CONTROLS = [
	{ key: 'row', label: '行高拖拽', data: [{ value: 'on', label: '开启' }, { value: 'off', label: '关闭' }] },
	{ key: 'column', label: '列宽拖拽', data: [{ value: 'on', label: '开启' }, { value: 'off', label: '关闭' }] },
	{
		key: 'rowHeight',
		label: '行高',
		data: [
			{ value: 'fixed', label: '固定 44' },
			{ value: 'auto', label: '由内容撑开' },
			{ value: 'function', label: '函数（回填保存的行高）' }
		]
	},
	{
		key: 'mode',
		label: '纵向',
		data: [
			{ value: 'height', label: 'height（行虚拟化）' },
			{ value: 'external', label: '外部视口（行虚拟化）' },
			{ value: 'none', label: '不虚拟化（60 行）' }
		]
	},
	{ key: 'border', label: '边框', data: [{ value: 'on', label: '有' }, { value: 'off', label: '无（表头显示短线）' }] },
	{ key: 'span', label: '合并', data: [{ value: 'off', label: '无' }, { value: 'on', label: '分组列每两行合并' }] },
	{ key: 'drag', label: '整行拖拽排序', data: [{ value: 'off', label: '关闭' }, { value: 'on', label: '开启' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const tableKey = computed(() => JSON.stringify(controls));

const STATUS = ['待处理', '进行中', '已完成', '已归档'];
const DESC = [
	'较短的说明',
	'这是一段较长的说明文字，用来观察拖高这一行后显示更多行内容、拖矮后按行数截断的效果。',
	'中等长度的说明文字，两行左右。'
];
const genRows = length => Array.from({ length }, (_, index) => ({
	id: index + 1,
	group: `分组 ${Math.floor(index / 2) + 1}`,
	name: `条目 ${index + 1}`,
	desc: DESC[index % 3],
	value: (index * 37) % 1000,
	status: STATUS[index % 4]
}));
const rows = ref([]);
watch(() => controls.mode, (mode) => {
	rows.value = genRows(mode === 'none' ? 60 : 1000);
}, { immediate: true });

// 保存拖动调整过的行高（按主键），「函数」模式经 row-height 回填
const saved = reactive({});
const rowHeight = computed(() => {
	if (controls.rowHeight === 'fixed') return 44;
	if (controls.rowHeight === 'function') return ({ row }) => saved[row.id] ?? 44;
	return undefined;
});

const getSpan = ({ columnIndex, rowIndex }) => {
	if (columnIndex === 1) return rowIndex % 2 === 0 ? [2, 1] : [0, 0];
};

const log = ref('尚未调整');
const handleResize = ({ row, rowIndex, height, oldHeight }) => {
	saved[row.id] = height;
	log.value = `${row.name}（第 ${rowIndex + 1} 行）：${oldHeight} → ${height}`;
};
</script>

<style lang="scss">
.row-resize {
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
			width: 220px;
		}
	}

	&__state {
		margin: 0 0 8px;
		line-height: 20px;
		color: #4e5969;
	}
}
</style>
