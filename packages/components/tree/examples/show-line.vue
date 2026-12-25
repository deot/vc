<!-- 连接线：竖线连接同级节点，首尾按可见的节点判断；TreeSelect 的树形模式同样支持 -->
<template>
	<div class="tree-show-line">
		<div class="tree-show-line__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
			<Input v-model="keyword" placeholder="输入 1-2 等文字筛选" clearable />
		</div>
		<Scroller :key="`${controls.count}-${controls.virtualized}`" height="420px" class="tree-show-line__scroller">
			<Tree
				ref="tree"
				:data="data"
				:show-line="controls.showLine === 'on'"
				:show-checkbox="controls.checkbox === 'on'"
				:draggable="controls.draggable === 'on'"
				:virtualized="controls.virtualized === 'on'"
				:filter-node="filterNode"
				current-node-value="1-2"
				highlight-current
				default-expand-all
			/>
		</Scroller>
		<TreeSelect
			v-model="value"
			:data="data"
			:show-line="controls.showLine === 'on'"
			:virtualized="controls.virtualized === 'on'"
			:max="0"
			searchable
			clearable
			class="tree-show-line__select"
		/>
	</div>
</template>
<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { Input } from '../../input';
import { Scroller } from '../../scroller';
import { Select } from '../../select';
import { Tree, TreeSelect } from '..';

const SWITCH = [{ value: 'on', label: '开启' }, { value: 'off', label: '关闭' }];
const CONTROLS = [
	{ key: 'showLine', label: 'showLine', data: SWITCH },
	{ key: 'checkbox', label: '复选框', data: [...SWITCH].reverse() },
	{ key: 'draggable', label: '拖拽', data: [...SWITCH].reverse() },
	{ key: 'virtualized', label: 'virtualized', data: [...SWITCH].reverse() },
	{ key: 'count', label: '分组数量', data: [3, 100, 1000].map(value => ({ value, label: `${value}` })) }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));

// 每个分组：一个有三级的子分组、一个叶子、一个有两级的子分组
const data = computed(() => Array.from({ length: controls.count }, (_, i) => {
	const id = `${i + 1}`;
	return {
		value: id,
		label: `分组 ${id}`,
		children: [
			{
				value: `${id}-1`,
				label: `分组 ${id}-1`,
				children: [
					{ value: `${id}-1-1`, label: `条目 ${id}-1-1` },
					{ value: `${id}-1-2`, label: `分组 ${id}-1-2`, children: [{ value: `${id}-1-2-1`, label: `条目 ${id}-1-2-1` }] },
					{ value: `${id}-1-3`, label: `条目 ${id}-1-3` }
				]
			},
			{ value: `${id}-2`, label: `条目 ${id}-2` },
			{
				value: `${id}-3`,
				label: `分组 ${id}-3`,
				children: [
					{ value: `${id}-3-1`, label: `条目 ${id}-3-1` },
					{ value: `${id}-3-2`, label: `条目 ${id}-3-2` }
				]
			}
		]
	};
}));
const value = ref(['1-1-1', '1-3-2']);

const tree = ref();
const keyword = ref('');
const filterNode = (text, row) => !text || row.label.includes(text);
watch(keyword, text => tree.value.filter(text));
</script>
<style lang="scss">
.tree-show-line {
	padding: 40px;

	// 右上角留给主题 / 变量 / 性能按钮
	&__controls {
		display: grid;
		max-width: 720px;
		margin-right: 220px;
		margin-bottom: 16px;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
	}

	&__scroller {
		max-width: 480px;
		border: 1px solid var(--vc-color-light-deeper);
	}

	&__select {
		width: 480px;
		margin-top: 16px;
	}
}
</style>
