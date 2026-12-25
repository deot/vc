<template>
	<div class="tag-demo">
		<div v-for="type in types" :key="type" class="tag-demo__row">
			<Tag v-for="item in colors" :key="item.value" :type="type" :color="item.value">
				{{ item.label }}
			</Tag>
		</div>

		<h4>可关闭</h4>
		<div class="tag-demo__row">
			<Tag v-for="(type, index) in types" :key="type" :type="type" :color="colors[index + 1].value" closable>
				{{ colors[index + 1].label }}
			</Tag>
		</div>

		<h4>可勾选</h4>
		<div class="tag-demo__row">
			<Tag v-for="(item, index) in colors" :key="item.value" :color="item.value" :checked="index % 2 === 0" checkable>
				{{ item.label }}
			</Tag>
		</div>

		<h4>增减</h4>
		<div class="tag-demo__row">
			<Tag v-for="item in count" :key="item" :value="item" closable @close="handleClose">
				标签{{ item + 1 }}
			</Tag>
			<Button size="small" @click="handleAdd">添加标签</Button>
		</div>
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { Tag } from '..';
import { Button } from '../../button';

const types = ['default', 'fill', 'border', 'dot'];
const colors = [
	{ value: 'default', label: '默认' },
	{ value: 'primary', label: '主要' },
	{ value: 'success', label: '成功' },
	{ value: 'warning', label: '提醒' },
	{ value: 'error', label: '错误' }
];

const count = ref([0, 1, 2]);
const handleAdd = () => {
	count.value.push((count.value.at(-1) ?? -1) + 1);
};
const handleClose = (event, value) => {
	count.value = count.value.filter(item => item !== value);
};
</script>
<style scoped>
.tag-demo {
	padding: 24px;
}

.tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
	margin-bottom: 12px;
}
</style>
