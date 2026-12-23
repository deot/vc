<template>
	<div class="audit-stack">
		<div class="audit-chart"><Chart :options="options" /></div>
		<p class="audit-hint">图表颜色由 options 配置；此例将坐标轴、图例、提示层及系列映射到主题，hover 查看提示。</p>
	</div>
</template>
<script setup>
import { computed, inject } from 'vue';
import { Chart } from '@deot/vc';

// 图表画在 canvas 上，不能使用 CSS 变量，取当前主题的具体值
const { color } = inject('theme-audit');
const options = computed(() => ({
	color: [color('color-primary'), color('color-success')],
	textStyle: { color: color('foreground-color') },
	legend: { top: 0, textStyle: { color: color('foreground-color') } },
	tooltip: {
		trigger: 'axis', backgroundColor: color('background-color-lightest'), borderColor: color('color-neutral-light'),
		textStyle: { color: color('foreground-color') }
	},
	grid: { left: 36, right: 16, top: 40, bottom: 30 },
	xAxis: {
		type: 'category', data: ['周一', '周二', '周三', '周四'], axisLabel: { color: color('foreground-color-light') },
		axisLine: { lineStyle: { color: color('border-color') } }
	},
	yAxis: {
		type: 'value', axisLabel: { color: color('foreground-color-light') },
		splitLine: { lineStyle: { color: color('color-neutral-light') } }
	},
	series: [{ name: '访问', type: 'bar', data: [20, 35, 24, 48] }, { name: '完成', type: 'line', data: [15, 28, 18, 40] }]
}));
</script>
