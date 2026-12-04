<template>
	<div class="demo">
		<div class="demo__row">
			<Button @click="handleTogglePage">切换到{{ page === 'charts' ? '空白页' : '图表页' }}</Button>
			<Button @click="handleToggleTheme">{{ isDark ? '默认主题' : 'dark 主题' }}</Button>
			<Button @click="handleToggleVisible">{{ visible ? '隐藏' : '显示' }}（v-show）</Button>
		</div>
		<KeepAlive>
			<component :is="page === 'charts' ? PageCharts : PageBlank" :dark="isDark" />
		</KeepAlive>
		<div v-show="visible" class="demo__cell demo__hidden">
			<Chart :options="list[0]" :theme="isDark ? 'dark' : undefined" />
		</div>
	</div>
</template>
<script setup>
import { ref, h, defineComponent } from 'vue';
import { Chart } from '..';
import { Button } from '../../button';

const page = ref('charts');
const isDark = ref(false);
const visible = ref(false);
const list = Array.from({ length: 34 }, (_, index) => ({
	grid: { left: 32, right: 8, top: 8, bottom: 24 },
	xAxis: { type: 'category', data: ['A', 'B', 'C', 'D', 'E'] },
	yAxis: { type: 'value' },
	series: [{ type: index % 2 ? 'bar' : 'line', data: [32, 48, 24, 56, 40].map(v => v + index) }]
}));

// KeepAlive 只缓存组件，页面需包成组件
const PageCharts = defineComponent({
	name: 'PageCharts',
	props: { dark: Boolean },
	setup(props) {
		return () => h('div', { class: 'demo__grid' }, list.map(item => h('div', { class: 'demo__cell' }, [
			h(Chart, { options: item, theme: props.dark ? 'dark' : undefined })
		])));
	}
});

const PageBlank = defineComponent({
	name: 'PageBlank',
	setup() {
		return () => h('div', { class: 'demo__blank' }, '空白页');
	}
});

const handleTogglePage = () => {
	page.value = page.value === 'charts' ? 'blank' : 'charts';
};

const handleToggleTheme = () => {
	isDark.value = !isDark.value;
};

const handleToggleVisible = () => {
	visible.value = !visible.value;
};
</script>
<style>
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

.demo__grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
	gap: 8px;
}

.demo__cell {
	height: 120px;
}

.demo__hidden {
	width: 320px;
}

.demo__blank {
	display: flex;
	align-items: center;
	justify-content: center;
	height: 120px;
}
</style>
