<!-- 区域选择：rangeSelectable 开启后按下单元格拖动框选，Shift 扩展、Ctrl / Cmd 追加；表头选列、序号列选行；键盘移动；复制为 TSV + HTML -->
<template>
	<div class="range-select">
		<h3>区域选择 Table：rangeSelectable + v-model:ranges</h3>
		<ol class="range-select__steps">
			<li>按下单元格即选中，拖动框选；拖出表体的上下左右边缘时自动滚动，区域终点随滚动继续变化</li>
			<li>Shift + 按下：从锚点（白底的活动格）扩展；Ctrl / Cmd + 按下：追加一个区域</li>
			<li>「合并」打开后，区域碰到合并格时扩展到包住整个合并块</li>
			<li>「固定列」打开后，横向还能滚动时拖向固定列会先把列滚出来，滚到头后才扩展进固定列</li>
			<li>「整行拖拽」打开后，整行拖拽只能从把手列发起，按下其余单元格仍是区域选择</li>
			<li>表头：按下选整列（分组表头为全部子列），拖动扩展列；序号列：按下选整行，拖动扩展行；序号列表头全选</li>
			<li>键盘（最后一次按在表格内时）：方向键移动，Shift 扩展，Ctrl / Cmd 跳到边缘；Tab 横向移动；Ctrl / Cmd + A 全选；Esc 清空</li>
			<li>Ctrl / Cmd + C 复制（可直接粘贴进电子表格）；下方显示 range-copy 收到的内容</li>
		</ol>
		<div class="range-select__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
			<Button @click="ranges = [{ start: { rowIndex: 2, columnIndex: 3 }, end: { rowIndex: 5, columnIndex: 5 } }]">
				写入区域
			</Button>
			<Button @click="ranges = []">
				清空
			</Button>
		</div>
		<p class="range-select__state">
			range-change {{ changeCount }} 次；v-model:ranges = {{ JSON.stringify(ranges) }}
		</p>
		<pre class="range-select__copy">range-copy：{{ copied || '（尚未复制）' }}</pre>
		<!-- 换任一项时整体重新挂载 -->
		<Table
			:key="tableKey"
			v-model:ranges="ranges"
			class="range-select__table"
			primary-key="id"
			border
			range-selectable
			:fit="false"
			:data="rows"
			:height="controls.mode === 'height' ? 480 : undefined"
			:virtualized="[controls.mode === 'external', controls.count > 50]"
			:row-height="40"
			:get-span="controls.span === 'on' ? getSpan : undefined"
			:affix="controls.mode === 'external'"
			:draggable="controls.drag === 'on'"
			@range-change="changeCount++"
			@range-copy="handleCopy"
		>
			<TableColumn v-if="controls.drag === 'on'" type="drag" :fixed="fixed" :width="48" />
			<TableColumn label="序号" type="index" :fixed="fixed" :width="70" />
			<TableColumn label="名称" prop="name" :fixed="fixed" :width="120" />
			<TableColumn
				v-for="column in columns"
				:key="column.prop"
				:label="column.label"
				:prop="column.prop"
				:width="column.width"
			/>
			<TableColumn label="状态" prop="status" :fixed="fixed ? 'right' : undefined" :width="90" />
		</Table>
	</div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Select } from '../../select';

const CONTROLS = [
	{
		key: 'mode',
		label: '纵向',
		data: [
			{ value: 'height', label: 'height（行虚拟化，1 万行）' },
			{ value: 'external', label: '外部视口（行虚拟化，1 万行）' },
			{ value: 'none', label: '不虚拟化（100 行）' }
		]
	},
	{ key: 'count', label: '列数', data: [{ value: 20, label: '20 列' }, { value: 200, label: '200 列（列虚拟化）' }] },
	{ key: 'fixed', label: '固定列', data: [{ value: 'on', label: '左右固定' }, { value: 'off', label: '无' }] },
	{ key: 'span', label: '合并', data: [{ value: 'off', label: '无' }, { value: 'on', label: '分组列纵向合并 + 横向合并' }] },
	{ key: 'drag', label: '整行拖拽', data: [{ value: 'off', label: '关闭' }, { value: 'on', label: '开启（把手列）' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const tableKey = computed(() => JSON.stringify(controls));
const fixed = computed(() => (controls.fixed === 'on' ? 'left' : undefined));

const ranges = ref([]);
const changeCount = ref(0);
const copied = ref('');

// 只展示前几行：整列、全选时数据很多
const handleCopy = ({ data }) => {
	const lines = data.slice(0, 5).map(row => row.slice(0, 8).join('\t'));
	copied.value = `${data.length} 行 × ${data[0]?.length || 0} 列\n${lines.join('\n')}${data.length > 5 ? '\n…' : ''}`;
};

const TYPES = ['类型 A', '类型 B', '类型 C'];
const STATUS = ['待处理', '进行中', '已完成', '已归档'];

// 第 1 列为分组，之后为数值；宽度在 100 ~ 160 之间变化
const columns = computed(() => Array.from({ length: controls.count }, (_, index) => ({
	prop: `value${index}`,
	label: index === 0 ? '分组' : `数值 ${index}`,
	width: 100 + (index % 4) * 20
})));

const genRows = (length, count) => Array.from({ length }, (_, rowIndex) => {
	const row = { id: rowIndex + 1, name: `条目 ${rowIndex + 1}`, status: STATUS[rowIndex % 4] };
	for (let c = 0; c < count; c++) {
		row[`value${c}`] = c === 0 ? TYPES[Math.floor(rowIndex / 3) % 3] : (rowIndex * 31 + c * 17) % 1000;
	}
	return row;
});
const rows = computed(() => genRows(controls.mode === 'none' ? 100 : 10000, controls.count));

// 列号从「分组」开始计：整行拖拽时前面多一列把手
// 分组列每三行纵向合并；每 5 行从第 3 个数值列起横向合并 3 列
const getSpan = ({ rowIndex, columnIndex }) => {
	const offset = controls.drag === 'on' ? 3 : 2;
	const index = columnIndex - offset;
	if (index === 0) return rowIndex % 3 === 0 ? [3, 1] : [0, 0];
	if (rowIndex % 5 === 1 && index >= 3 && index < 6) return index === 3 ? [1, 3] : [0, 0];
};

window.$perf?.observe();
watch(controls, () => {
	ranges.value = [];
	changeCount.value = 0;
	copied.value = '';
	window.$perf?.reset();
});
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.range-select {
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
		align-items: center;
		margin-bottom: 12px;

		.vc-select {
			width: 240px;
		}
	}

	&__state {
		margin: 0 0 8px;
		color: #4e5969;
		word-break: break-all;
	}

	&__copy {
		max-height: 120px;
		padding: 8px;
		margin: 0 0 8px;
		overflow: auto;
		font-size: 12px;
		color: #4e5969;
		background: #f7f8fa;
	}
}
</style>
