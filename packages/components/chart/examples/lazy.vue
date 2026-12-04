<template>
	<div class="demo">
		<p>已创建 {{ count }} / {{ list.length }} 个图表，向下滚动查看</p>
		<div class="demo__scroller">
			<div v-for="(item, index) in list" :key="index" class="demo__canvas">
				<Chart :options="item" lazy @ready="handleReady" />
			</div>
		</div>
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { Chart } from '..';

const count = ref(0);
const list = Array.from({ length: 30 }, (_, index) => ({
	grid: { left: 40, right: 16, top: 16, bottom: 28 },
	xAxis: { type: 'category', data: ['A', 'B', 'C', 'D', 'E'] },
	yAxis: { type: 'value' },
	series: [{ type: index % 2 ? 'bar' : 'line', data: [32, 48, 24, 56, 40].map(v => v + index * 4) }]
}));

const handleReady = ({ instance }) => {
	instance && count.value++;
};
</script>
<style scoped>
.demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 16px;
}

.demo__scroller {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 480px;
	height: 400px;
	overflow: auto;
}

.demo__canvas {
	flex: none;
	height: 200px;
}
</style>
