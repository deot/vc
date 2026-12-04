<template>
	<div class="demo">
		<div class="demo__row">
			<Button @click="isDark = !isDark">{{ isDark ? 'light 主题' : 'dark 主题' }}</Button>
			<Button @click="isNarrow = !isNarrow">{{ isNarrow ? '恢复宽度' : '缩窄容器' }}</Button>
			<Button @click="handleReload">重新加载</Button>
			<Button @click="loading = !loading">{{ loading ? '隐藏' : '显示' }}加载态</Button>
			<Button @click="mounted = !mounted">{{ mounted ? '卸载' : '挂载' }}</Button>
		</div>
		<p class="demo__result">ready {{ readyCount }} 次；点击：{{ clicked || '-' }}</p>
		<div :class="['demo__canvas', { 'is-narrow': isNarrow }]">
			<Chart
				v-if="mounted"
				:provider="g2Provider"
				:options="options"
				:theme="isDark ? darkTheme : 'light'"
				:loading="loading"
				:loading-options="{ tip: '加载中' }"
				@ready="handleReady"
				@element:click="handleClick"
			/>
		</div>
	</div>
</template>
<script setup>
import { ref, shallowRef } from 'vue';
import { Chart } from '..';
import { Button } from '../../button';

let loader;
// 不进依赖：从 CDN 加载 UMD 包（固定版本），之后读取全局的 G2
const load = () => {
	if (window.G2) return window.G2;
	loader ||= import('https://unpkg.com/@antv/g2@5.4.9/dist/g2.min.js').then(() => window.G2);
	return loader;
};

const toTheme = value => (typeof value === 'object' ? value : { type: value || 'light' });

/**
 * G2 5 的 Provider：没有实现 setLoading，加载态由组件的 Spin 兜底
 * @param context ~
 * @param context.el 图表容器
 * @param context.width 容器宽度
 * @param context.height 容器高度
 * @param context.options G2 的 spec
 * @param context.theme 主题
 * @returns ~
 */
const g2Provider = async ({ el, width, height, options, theme }) => {
	const G2 = await load();
	const chart = new G2.Chart({ container: el, width, height });
	let current = toTheme(theme);

	chart.options(options);
	chart.theme(current);
	await chart.render();

	return {
		instance: chart,
		dependencies: { G2 },
		update: (value, { replace }) => {
			// options() 是合并：整体替换时先清空，再补回主题
			if (replace) {
				chart.clear();
				chart.theme(current);
			}
			chart.options(value);
			chart.render();
		},
		resize: size => chart.changeSize(size.width, size.height),
		on: (event, handler) => {
			chart.on(event, handler);
			return () => chart.off(event, handler);
		},
		destroy: () => chart.destroy(),
		setTheme: (value) => {
			current = toTheme(value);
			chart.theme(current);
			chart.render();
		}
	};
};

// G2 的 dark 主题不填充背景，补上画布底色；用常量，避免模板内联对象每次渲染都触发主题切换
const darkTheme = { type: 'dark', view: { viewFill: '#141414' } };

const createOptions = () => ({
	type: 'interval',
	data: ['A', 'B', 'C', 'D', 'E'].map(name => ({ name, value: Math.round(Math.random() * 60) + 20 })),
	encode: { x: 'name', y: 'value', color: 'name' }
});

const options = shallowRef(createOptions());
const isDark = ref(false);
const isNarrow = ref(false);
const loading = ref(false);
const mounted = ref(true);
const readyCount = ref(0);
const clicked = ref('');

const handleReady = () => {
	readyCount.value++;
};

const handleClick = (e) => {
	const datum = e.data?.data;
	clicked.value = datum ? `${datum.name}: ${datum.value}` : '';
};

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
	flex-wrap: wrap;
	gap: 8px;
}

.demo__result {
	margin: 0;
}

.demo__canvas {
	width: 480px;
	height: 280px;
	transition: width .3s;

	&.is-narrow {
		width: 320px;
	}
}
</style>
