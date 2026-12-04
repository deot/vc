<template>
	<div class="demo">
		<div class="demo__row">
			<Button @click="handleReload">重新加载</Button>
			<Button @click="loading = !loading">{{ loading ? '隐藏' : '显示' }}加载态</Button>
		</div>
		<div class="demo__canvas">
			<Chart
				:options="options"
				:loading="loading"
				:loading-options="{ text: '加载中', maskColor: 'rgba(255, 255, 255, 0.6)' }"
			/>
		</div>
	</div>
</template>
<script setup>
import { ref, shallowRef } from 'vue';
import { Chart } from '..';
import { Button } from '../../button';

const loading = ref(false);
const createOptions = () => ({
	grid: { left: 48, right: 20, top: 24, bottom: 32 },
	xAxis: { type: 'category', data: ['A', 'B', 'C', 'D', 'E'] },
	yAxis: { type: 'value' },
	series: [{ type: 'bar', data: Array.from({ length: 5 }, () => Math.round(Math.random() * 60) + 20) }]
});
const options = shallowRef(createOptions());

const handleReload = async () => {
	loading.value = true;
	await new Promise(resolve => setTimeout(resolve, 1000));
	options.value = createOptions();
	loading.value = false;
};
</script>
<style scoped>
.demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 16px;
}

.demo__row {
	display: flex;
	gap: 8px;
}

.demo__canvas {
	width: 480px;
	height: 280px;
}
</style>
