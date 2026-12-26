<!-- animated（默认开启）：展开、收起、过滤、增删、拖拽落下时，节点滑到新的位置；连续操作从当时的位置继续 -->
<template>
	<div class="tree-animated">
		<div class="tree-animated__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<div class="tree-animated__controls">
			<Button v-for="item in ACTIONS" :key="item.label" @click="item.run">{{ item.label }}</Button>
			<span>拖动节点可以换位</span>
		</div>
		<Scroller class="tree-animated__list">
			<Tree
				:key="`${controls.virtualized}-${controls.count}`"
				ref="treeRef"
				:data="data"
				:expanded-values="expandedValues"
				:virtualized="controls.virtualized === 'on'"
				:animated="controls.animated === 'on'"
				:filter-node="filterNode"
				show-line
				draggable
			/>
		</Scroller>
	</div>
</template>
<script setup>
import { onBeforeUnmount, reactive, ref, watch } from 'vue';
import { Tree } from '..';
import { Button } from '../../button';
import { Scroller } from '../../scroller';
import { Select } from '../../select';

// 对照项：每项一个 Select
const CONTROLS = [
	{ key: 'virtualized', label: 'virtualized', data: [{ value: 'off', label: 'false（默认）' }, { value: 'on', label: 'true' }] },
	{ key: 'count', label: '根节点数', data: [10, 100, 1000].map(value => ({ value, label: `${value}` })) },
	{ key: 'animated', label: 'animated', data: [{ value: 'on', label: 'true（默认）' }, { value: 'off', label: 'false' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data: options }) => [key, options[0].value])));

let count = 0;
const createNode = (level = 0) => {
	const value = ++count;
	return {
		value,
		label: `节点 ${value}`,
		...(level > 0 && { children: Array.from({ length: 4 }, (_, i) => createNode(i % 2 === 0 ? level - 1 : 0)) })
	};
};
const data = ref([]);
const expandedValues = ref([]);
const treeRef = ref();
let isFiltered = false;

const init = () => {
	count = 0;
	isFiltered = false;
	expandedValues.value = [];
	data.value = Array.from({ length: controls.count }, () => createNode(2));
};
watch(() => [controls.virtualized, controls.count], init, { immediate: true });

// expandedValues 只负责展开，收起经节点自身的方法
const toggleAll = () => {
	if (!expandedValues.value.length) {
		expandedValues.value = collectParents(data.value);
		return;
	}
	expandedValues.value = [];
	data.value.forEach(({ value }) => treeRef.value.getNode(value).collapse());
};
const filterNode = (keyword, item) => !keyword || item.label.includes(keyword);
const toggleFilter = () => {
	isFiltered = !isFiltered;
	treeRef.value.filter(isFiltered ? '1' : '');
};
const collectParents = nodes => nodes.flatMap(node => (node.children ? [node.value, ...collectParents(node.children)] : []));

const ACTIONS = [
	{ label: '展开 / 收起全部', run: toggleAll },
	{ label: '过滤 / 取消', run: toggleFilter },
	{ label: '在首位插入', run: () => (data.value = [createNode(1), ...data.value]) },
	{ label: '删除第 2 个', run: () => (data.value = data.value.toSpliced(1, 1)) },
	{ label: '倒序', run: () => (data.value = data.value.toReversed()) },
	{ label: '定位到最后一个节点', run: () => treeRef.value.scrollToNode(count, { align: 'center' }) }
];

// 右下角的性能读数：切换对照项或数据变化后清零
window.$perf?.observe();
watch([controls, data, expandedValues], () => window.$perf?.reset());
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.tree-animated {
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

	&__list {
		max-width: 480px;
		max-height: 520px;
		padding: 8px;
		border: 1px solid var(--vc-border-color);
		border-radius: 4px;
	}
}
</style>
