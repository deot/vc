<template>
	<div class="tag-status">
		<h4>按值匹配：options、label、icon</h4>
		<div class="tag-status__row">
			<Tag v-for="value in [0, '1', 2, 9]" :key="value" :value="value" :options="options" :label="label" :icon="icon" />
		</div>

		<h4>按函数匹配</h4>
		<div class="tag-status__row">
			<Tag v-for="score in [30, 60, 90]" :key="score" :value="score" :options="getLevel" :label="`${score} 分`" />
		</div>

		<h4>auto：同一编码始终得到同一颜色</h4>
		<div class="tag-status__row">
			<Tag v-for="code in codes" :key="code" color="auto" :value="code" :label="code" />
		</div>

		<h4>扩展颜色</h4>
		<div v-for="type in types" :key="type" class="tag-status__row">
			<Tag v-for="color in palette" :key="color" :type="type" :color="color" :label="color" />
		</div>

		<h4>任意颜色</h4>
		<div class="tag-status__row">
			<input v-model="custom" type="color" aria-label="选择颜色">
			<Tag v-for="type in types" :key="type" :type="type" :color="custom" :label="custom" />
			<Tag :color="['#222', '#ffd591', 'star']" icon label="背景、文字与图标" />
			<Tag color="not-a-color" label="无效颜色退回灰色" />
		</div>
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { Tag } from '..';

const types = ['default', 'fill', 'border', 'dot'];
const palette = ['blue', 'cyan', 'green', 'lime', 'yellow', 'orange', 'red', 'pink', 'purple'];
const codes = ['编码一', '编码二', '编码三', '编码四', '编码五', '编码六'];
const custom = ref('#d4380d');

const options = { warning: [0], success: [1], error: [2] };
const label = { warning: '待处理', success: '已通过', error: '已驳回', default: '未知' };
const icon = { success: 'success', error: 'error' };
const getLevel = score => (score >= 80 ? 'success' : (score >= 60 ? 'warning' : 'error'));
</script>
<style scoped>
.tag-status {
	padding: 24px;
}

.tag-status__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
	margin-bottom: 8px;
}
</style>
