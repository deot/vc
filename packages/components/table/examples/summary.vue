<!-- 合计行：默认一行求和，get-summary 自定义一行或多行，按列 prop 取值，单元格可以是 VNode；get-summary-span 合并单元格 -->
<template>
	<div class="summary">
		<h3>合计行 Table：show-summary / get-summary / get-summary-span</h3>
		<ol class="summary__steps">
			<li>写法：默认求和只有一行；自定义时一项为一行，按列 prop 取值，没有给出的列为空；「沿用求和」在默认求和上只改部分列</li>
			<li>行数在 0 ~ 3 之间切换时，固定高度与最大高度下表体随之增减，表格总高不变</li>
			<li>边线切换后，合计行之间始终只有一条 1px 的线</li>
			<li>合并：跨列时文案横跨「名称」「数量」两列，跨行时「比例」合并全部合计行；合并后仍贴住固定的一侧</li>
			<li>横向滚动时，每一行合计的固定列与表体对齐；流式 + 吸附时合计行整体吸底</li>
		</ol>
		<div class="summary__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<!-- 高度模式、边线变化时重新挂载；合计的写法与行数不重新挂载，用于核对动态变化 -->
		<Table
			:key="`${controls.mode}-${controls.line}`"
			primary-key="id"
			show-summary
			:data="rows"
			:size="controls.size"
			:get-summary="controls.source === 'default' ? undefined : getSummary"
			:get-summary-span="controls.span === 'none' ? undefined : getSummarySpan"
			v-bind="{ ...MODES[controls.mode], ...LINES[controls.line] }"
		>
			<TableColumn label="名称" prop="name" fixed="left" :width="140" />
			<TableColumn label="数量" prop="count" align="right" fixed="left" :width="100" />
			<TableColumn label="数值" prop="info.value" align="right" :width="160" />
			<TableColumn label="说明" prop="remark" :min-width="900" />
			<TableColumn label="比例" prop="ratio" align="right" fixed="right" :width="120" />
		</Table>
	</div>
</template>

<script setup>
import { h, reactive } from 'vue';
import { Table, TableColumn } from '..';
import { Select } from '../../select';

const toOptions = data => data.map(([value, label]) => ({ value, label }));
const CONTROLS = [
	{ key: 'source', label: '写法', data: toOptions([['object', '自定义'], ['vnode', '自定义 + VNode'], ['sum', '沿用求和'], ['default', '默认求和']]) },
	{ key: 'count', label: '行数', data: toOptions([[2, '2 行'], [1, '1 行'], [3, '3 行'], [0, '0 行']]) },
	{ key: 'span', label: '合并', data: toOptions([['none', '无'], ['column', '跨列'], ['row', '跨行'], ['both', '跨列 + 跨行']]) },
	{ key: 'mode', label: '高度', data: toOptions([['height', '固定高度'], ['maxHeight', '最大高度'], ['affix', '流式 + 吸附']]) },
	{ key: 'line', label: '边线', data: toOptions([['border', 'border'], ['divider', 'divider'], ['none', '无']]) },
	{ key: 'size', label: '尺寸', data: toOptions(['medium', 'large', 'small', 'mini'].map(v => [v, v])) }
];
const MODES = {
	height: { height: 400 },
	maxHeight: { maxHeight: 400 },
	affix: { affix: true }
};
const LINES = {
	border: { border: true },
	divider: { divider: true },
	none: {}
};
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));

const rows = Array.from({ length: 40 }, (_, i) => ({
	id: i + 1,
	name: `条目 ${i + 1}`,
	count: (i * 7) % 20,
	info: { value: (i * 37) % 100 },
	ratio: `${(i * 13) % 100}%`,
	remark: `说明文字 ${i + 1}`
}));

const LABELS = ['本页合计', '全部合计', '平均'];
const getSummary = ({ data, sum }) => {
	if (controls.source === 'sum') return LABELS.slice(0, controls.count).map(name => ({ ...sum, name, ratio: '100%' }));
	const count = data.reduce((sum, row) => sum + row.count, 0);
	const value = data.reduce((sum, row) => sum + row.info.value, 0);
	return LABELS.slice(0, controls.count).map((name, index) => {
		const [currentCount, currentValue] = [
			[count, value],
			[count * 12, value * 12],
			[count / data.length, value / data.length]
		][index];
		return {
			name,
			count: currentCount,
			info: {
				value: controls.source === 'vnode'
					? h('b', { style: { color: 'var(--vc-color-primary, #456CF6)' } }, currentValue)
					: currentValue
			},
			ratio: '100%'
		};
	});
};

// 规则与 get-span 相同，rowIndex 为合计行自己的行号
const getSummarySpan = ({ column, rowIndex }) => {
	if (column.prop === 'name' && controls.span !== 'row') return [1, 2];
	if (column.prop === 'ratio' && controls.span !== 'column') return rowIndex === 0 ? [controls.count, 1] : [0, 0];
};
</script>

<style lang="scss" scoped>
.summary {
	padding: 30px;

	&__steps {
		padding-left: 20px;
		margin: 12px 0;
		line-height: 1.8;
	}

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 16px;

		> * {
			width: 200px;
		}
	}
}
</style>
