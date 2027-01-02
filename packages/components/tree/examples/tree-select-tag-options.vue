<template>
	<div style="margin: 40px;">
		<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-right: 220px;">
			<Select v-model="mode" :data="MODES" label="tagOptions" style="width: 240px;" />
			<Select v-model="type" :data="TYPES" label="type" style="width: 160px;" />
			<Select v-model="width" :data="widths" label="容器宽度" style="width: 180px;" />
			<Checkbox v-model="isIcon">
				图标
			</Checkbox>
		</div>
		<p>折叠列表（悬停 +N）中的标签样式相同，+N 为默认样式；切换图标、类型后按新的宽度重新折叠</p>

		<div :style="{ width }">
			<p>单行</p>
			<TreeSelect
				v-model="value"
				:data="data"
				:max="0"
				:tag-options="tagOptions"
				clearable
			/>

			<p>级联模式，最多两行</p>
			<TreeSelect
				v-model="value"
				:data="data"
				:max="0"
				:max-tag-lines="2"
				cascader
				:tag-options="tagOptions"
			/>

			<p>禁用</p>
			<TreeSelect
				v-model="value"
				:data="data"
				:max="0"
				:tag-options="tagOptions"
				disabled
			/>
		</div>
		<div>value: {{ value }}</div>
	</div>
</template>
<script setup>
import { computed, ref } from 'vue';
import { TreeSelect } from '..';
import { Checkbox } from '../../checkbox';
import { Select } from '../../select';

const widths = ['120px', '200px', '320px', '100%'].map(value => ({ value, label: value }));
const MODES = [
	{ value: 'color', label: '统一颜色' },
	{ value: 'auto', label: '按值取色' },
	{ value: 'options', label: '按值匹配' },
	{ value: 'row', label: '函数：按数据' },
	{ value: 'none', label: '不设置' }
];
const TYPES = ['default', 'fill', 'border', 'dot'].map(value => ({ value, label: value }));
const width = ref('320px');
const mode = ref('row');
const type = ref('default');
const isIcon = ref(false);

const STATUS = ['done', 'failed', 'custom', ''];
const data = ['A', 'B', 'C'].map((group, i) => ({
	value: `${i}`,
	label: `分组 ${group}`,
	children: STATUS.map((status, j) => ({ value: `${i}-${j}`, label: `条目 ${j + 1}`, status }))
}));
const value = ref(['0-0', '0-1', '0-2', '1-3', '2-0']);

const COLORS = { done: 'success', failed: 'error', custom: ['#e8f3ff', '#165dff'] };
const tagOptions = computed(() => {
	const base = { type: type.value, icon: isIcon.value ? 'success' : void 0 };
	switch (mode.value) {
		case 'color':
			return { ...base, color: 'primary' };
		case 'auto':
			return { ...base, color: 'auto' };
		case 'options':
			return { ...base, options: { success: ['0-0', '0-2'], warning: ['0-1', '1-3'] } };
		case 'row':
			return ({ row }) => ({ ...base, color: COLORS[row?.status] });
		default:
			return void 0;
	}
});
</script>
