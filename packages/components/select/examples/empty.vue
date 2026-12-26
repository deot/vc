<template>
	<div class="empty-example">
		<div class="empty-example__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>

		<p>
			没有数据时提示「暂无数据」，搜不到时提示「暂无匹配数据」（试试输入 zzz）；emptyText、empty 插槽替换这两处内容。
			远程搜索从输入到结果返回之间只显示加载图标。条目 2 为禁用项，移入时光标为 not-allowed，没有底色。
		</p>

		<div class="empty-example__row">
			<div>
				<h4>Select</h4>
				<Select
					:key="remountKey"
					v-model="value"
					:data="data"
					:searchable="controls.searchable"
					:load-data="controls.source === 'remote' ? loadData : undefined"
					:empty-text="controls.content === 'text' ? '没有可选的条目' : undefined"
				>
					<template v-if="controls.content === 'slot'" #empty>
						没有可选的条目，<a @click="handleCreate">新建一条</a>
					</template>
				</Select>
			</div>
			<div v-for="cascader in [false, true]" :key="`${cascader}`">
				<h4>{{ cascader ? 'TreeSelect 级联' : 'TreeSelect' }}</h4>
				<TreeSelect
					:key="remountKey"
					v-model="treeValue"
					:cascader="cascader"
					:data="data"
					:searchable="controls.searchable"
					:load-data="controls.source === 'remote' ? loadData : undefined"
				/>
			</div>
			<div v-if="controls.source !== 'remote'">
				<h4>Cascader</h4>
				<Cascader :key="remountKey" v-model="cascaderValue" :data="data" :searchable="controls.searchable" />
			</div>
		</div>
	</div>
</template>
<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { Select } from '..';
import { TreeSelect } from '../../tree';
import { Cascader } from '../../cascader';

// 对照项：每项一个 Select
const CONTROLS = [
	{
		key: 'source',
		label: '数据',
		data: [{ value: 'local', label: '本地' }, { value: 'none', label: '无数据' }, { value: 'remote', label: '远程搜索（loadData）' }]
	},
	{ key: 'searchable', label: '搜索方式', data: [{ value: 'inline', label: 'inline' }, { value: 'popover', label: 'popover' }] },
	{
		key: 'content',
		label: '空状态',
		data: [{ value: 'default', label: '默认' }, { value: 'text', label: 'emptyText' }, { value: 'slot', label: 'empty 插槽' }]
	}
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));

const source = Array.from({ length: 5 }, (_, index) => ({ value: index + 1, label: `条目 ${index + 1}`, disabled: index === 1 }));
const data = ref(source);
const value = ref();
const treeValue = ref();
const cascaderValue = ref([]);

// 数据来源、搜索方式变化时重新挂载，值与数据回到初始状态
const remountKey = computed(() => `${controls.source}-${controls.searchable}`);
watch(
	remountKey,
	() => {
		value.value = undefined;
		treeValue.value = undefined;
		cascaderValue.value = [];
		data.value = controls.source === 'local' ? source : [];
	},
	{ immediate: true }
);

const loadData = (keyword) => {
	return new Promise((resolve) => {
		setTimeout(() => {
			data.value = source.filter(item => item.label.includes(keyword));
			resolve();
		}, 1000);
	});
};

const handleCreate = () => {
	const next = data.value.length + 1;
	data.value = [...data.value, { value: next, label: `条目 ${next}` }];
};
</script>
<style lang="scss">
.empty-example {
	padding: 40px;

	&__controls {
		display: grid;
		max-width: 720px;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
	}

	&__row {
		display: grid;
		max-width: 960px;
		grid-template-columns: repeat(4, 1fr);
		gap: 20px;
	}

	a {
		color: var(--vc-color-primary, #456CF6);
		cursor: pointer;
	}
}
</style>
