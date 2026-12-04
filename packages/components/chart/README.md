## 图表（Chart）

通过 Provider 接入图表库（内置 ECharts），负责实例的创建、配置更新、容器尺寸监听、事件绑定与销毁。

移动端入口导出的 `MChart` 与 `Chart` 是同一实现。

### 何时使用

需要在 Vue 页面中展示数据可视化内容时使用。通过 `options` 提供图表配置，默认由内置的 ECharts Provider 渲染；也可以通过 `provider` 接入其它图表库，见[接入其它图表库](#接入其它图表库)。图表根元素宽高均为 `100%`，父容器需要具有明确尺寸。

### 基础用法

默认深度监听 `options`：修改对象内部字段时合并配置，替换整个对象时以新配置覆盖。点击柱形时，`click` 事件收到对应的 ECharts 事件参数。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<div class="chart-demo__row">
			<Button @click="handleUpdate">更新数据</Button>
		</div>
		<p class="chart-demo__result">{{ selected }}</p>
		<div class="chart-demo__canvas">
			<Chart :options="options" @click="handleSelect" />
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Chart, Button } from '@deot/vc';

const selected = ref('点击柱形查看数据');
const options = ref({
	tooltip: { trigger: 'axis' },
	grid: { left: 48, right: 20, top: 24, bottom: 32 },
	xAxis: { type: 'category', data: ['周一', '周二', '周三', '周四', '周五'] },
	yAxis: { type: 'value' },
	series: [{ name: '数值', type: 'bar', data: [120, 200, 150, 80, 170] }]
});

const handleUpdate = () => {
	options.value.series[0].data = options.value.series[0].data.map(value => (value >= 240 ? 80 : value + 20));
};

const handleSelect = ({ name, value }) => {
	selected.value = `${name}：${value}`;
};
</script>

<style scoped>
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.chart-demo__result {
	margin: 0;
}

.chart-demo__canvas {
	height: 300px;
}
</style>
```
:::

### 自适应容器大小

`resize` 默认为 `100`，使用 100 毫秒防抖处理容器尺寸变化，并在首次调用时立即执行。设为 `true` 或 `0` 时不防抖，设为 `false` 时关闭自动调整。

容器尺寸为 0（如所在页面被 `<KeepAlive>` 停用、祖先 `display: none`）时忽略；尺寸恢复后只有与实例当前尺寸不同时才调用 `chart.resize()`，因此切回缓存页面不会重新渲染。挂载时容器为 0 尺寸的图表会等到首次有尺寸时再创建实例，入场动画在可见后正常播放；`resize` 为 `false` 时无法感知尺寸，直接创建。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<div class="chart-demo__row">
			<Button @click="handleResize">切换容器尺寸</Button>
		</div>
		<p class="chart-demo__result">当前高度：{{ isExpanded ? 360 : 240 }}px</p>
		<div class="chart-demo__canvas" :class="{ 'is-expanded': isExpanded }">
			<Chart :options="options" :resize="true" />
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Chart, Button } from '@deot/vc';

const isExpanded = ref(false);
const options = {
	tooltip: { trigger: 'item' },
	series: [{
		type: 'pie',
		radius: ['35%', '65%'],
		label: { position: 'inside' },
		data: [
			{ name: '分类 A', value: 48 },
			{ name: '分类 B', value: 32 },
			{ name: '分类 C', value: 20 }
		]
	}]
};

const handleResize = () => {
	isExpanded.value = !isExpanded.value;
};
</script>

<style scoped>
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.chart-demo__result {
	margin: 0;
}

.chart-demo__canvas {
	height: 240px;
}

.chart-demo__canvas.is-expanded {
	height: 360px;
}
</style>
```
:::

### 手动更新

在挂载时设置 `manual-update`，通过组件 ref 的 `chart.setOption()` 更新实例。仍需传入初始 `options` 以创建实例；`ready` 在每次创建实例时触发。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<div class="chart-demo__row">
			<Button :disabled="!isReady" @click="handleUpdate">手动更新数据</Button>
		</div>
		<p class="chart-demo__result">更新次数：{{ count }}</p>
		<div class="chart-demo__canvas">
			<Chart
				ref="chartRef"
				:options="options"
				manual-update
				@ready="handleReady"
			/>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Chart, Button } from '@deot/vc';

const chartRef = ref();
const isReady = ref(false);
const count = ref(0);
const options = {
	grid: { left: 48, right: 20, top: 24, bottom: 32 },
	xAxis: { type: 'category', data: ['一月', '二月', '三月'] },
	yAxis: { type: 'value' },
	series: [{ type: 'line', data: [30, 50, 40] }]
};

const handleReady = ({ instance }) => {
	isReady.value = !!instance;
};

const handleUpdate = () => {
	count.value += 1;
	chartRef.value.chart.setOption({
		series: [{ data: [30 + count.value * 5, 50 + count.value * 3, 40 + count.value * 4] }]
	});
};
</script>

<style scoped>
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.chart-demo__result {
	margin: 0;
}

.chart-demo__canvas {
	height: 280px;
}
</style>
```
:::

### 浅监听与图例事件

`watch-shallow` 只监听 `options` 的引用：修改内部字段不会更新图表，替换整个对象才会生效。图例、数据区域等 ECharts 事件同样以同名组件事件转发，例如 `legendselectchanged`。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<div class="chart-demo__row">
			<Button @click="handleMutate">只改内部字段</Button>
			<Button type="primary" @click="handleReplace">替换整个对象</Button>
		</div>
		<p class="chart-demo__result">{{ legendText }}</p>
		<div class="chart-demo__canvas">
			<Chart :options="options" watch-shallow @legendselectchanged="handleLegendChange" />
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Chart, Button } from '@deot/vc';

const createOptions = data => ({
	legend: { top: 0 },
	tooltip: { trigger: 'axis' },
	grid: { left: 48, right: 20, top: 40, bottom: 32 },
	xAxis: { type: 'category', data: ['第一季', '第二季', '第三季', '第四季'] },
	yAxis: { type: 'value' },
	series: [
		{ name: '系列 A', type: 'line', data },
		{ name: '系列 B', type: 'line', data: data.map(value => value / 2) }
	]
});

const options = ref(createOptions([40, 60, 50, 80]));
const legendText = ref('点击图例切换系列');

const handleMutate = () => {
	options.value.series[0].data = options.value.series[0].data.map(value => value + 10);
};

const handleReplace = () => {
	options.value = createOptions(options.value.series[0].data);
};

const handleLegendChange = ({ name, selected }) => {
	legendText.value = `${name}：${selected[name] ? '显示' : '隐藏'}`;
};
</script>

<style scoped>
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.chart-demo__result {
	margin: 0;
}

.chart-demo__canvas {
	height: 280px;
}
</style>
```
:::

### 主题与初始化选项

`theme` 和 `initOptions` 在创建实例时交给 Provider，内置的 ECharts Provider 分别作为 `echarts.init` 的第二、三个参数。`theme` 变化时由 Provider 原地切换（ECharts 6 起为 `chart.setTheme()`；Provider 不支持时重建实例），与 `options` 同时变化时只渲染一次；`initOptions` 的值变化时重建实例（模板里内联的对象值不变时不会重建）。默认插槽渲染在图表根容器内，适合放置叠加层；`refresh` 销毁并重建当前实例。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<div class="chart-demo__row">
			<Button @click="handleToggleTheme">{{ isDark ? '默认主题' : 'dark 主题' }}</Button>
			<Button @click="handleToggleRenderer">切换为 {{ renderer === 'canvas' ? 'svg' : 'canvas' }}</Button>
			<Button @click="handleRefresh">重建实例</Button>
		</div>
		<p class="chart-demo__result">渲染器：{{ renderer }}，手动重建 {{ refreshCount }} 次</p>
		<div class="chart-demo__canvas">
			<Chart
				ref="chartRef"
				:options="options"
				:theme="isDark ? 'dark' : undefined"
				:init-options="{ renderer }"
			>
				<span class="chart-demo__badge">{{ renderer }}</span>
			</Chart>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Chart, Button } from '@deot/vc';

const chartRef = ref();
const isDark = ref(false);
const renderer = ref('canvas');
const refreshCount = ref(0);
const options = {
	grid: { left: 48, right: 20, top: 24, bottom: 32 },
	xAxis: { type: 'category', data: ['A', 'B', 'C', 'D', 'E'] },
	yAxis: { type: 'value' },
	series: [{ type: 'bar', data: [32, 48, 24, 56, 40] }]
};

const handleToggleTheme = () => {
	isDark.value = !isDark.value;
};

const handleToggleRenderer = () => {
	renderer.value = renderer.value === 'canvas' ? 'svg' : 'canvas';
};

const handleRefresh = () => {
	chartRef.value.refresh();
	refreshCount.value++;
};
</script>

<style scoped>
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.chart-demo__result {
	margin: 0;
}

.chart-demo__canvas {
	position: relative;
	height: 280px;
}

.chart-demo__badge {
	position: absolute;
	top: 0;
	right: 0;
	z-index: 1;
	font-size: 12px;
	color: var(--vc-color-dark-lighter, #515151);
}
</style>
```
:::

### 加载状态

`loading` 交给 Provider 显示 / 隐藏加载态，实例创建或重建时按当前值同步；Provider 没有实现时，组件用 `Spin` 盖住图表，效果与 `Spin` 包裹内容时一致（图表变淡并模糊），`loadingOptions` 作为它的属性，如 `tip`、`delay`、`mask`。内置的 ECharts Provider 调用 `showLoading` / `hideLoading`，`loadingOptions` 作为 `showLoading('default', loadingOptions)` 的第二个参数，传入的是副本，不会改动外部对象。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<div class="chart-demo__row">
			<Button @click="handleReload">重新加载</Button>
		</div>
		<div class="chart-demo__canvas">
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
import { Chart, Button } from '@deot/vc';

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
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.chart-demo__canvas {
	height: 280px;
}
</style>
```
:::

### 懒加载

设置 `lazy` 后，图表进入所在滚动容器的可视区（含 200px 预加载距离）时才加载图表库并创建实例，适合长页面中的大量图表；进入可视区一次后即不再监听。滚动容器自动查找：从图表向上最近的滚动容器（包括 vc Scroller），都没有时为浏览器视口。不支持 `IntersectionObserver` 的环境直接加载。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<p class="chart-demo__result">已创建 {{ count }} / {{ list.length }} 个图表，向下滚动查看</p>
		<div class="chart-demo__scroller">
			<div v-for="(item, index) in list" :key="index" class="chart-demo__canvas">
				<Chart :options="item" lazy @ready="handleReady" />
			</div>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Chart } from '@deot/vc';

const count = ref(0);
const list = Array.from({ length: 12 }, (_, index) => ({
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
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__result {
	margin: 0;
}

.chart-demo__scroller {
	display: flex;
	flex-direction: column;
	gap: 16px;
	height: 320px;
	overflow: auto;
}

.chart-demo__canvas {
	flex: none;
	height: 200px;
}
</style>
```
:::

### 缓存页面中的图表

页面被 `<KeepAlive>` 停用时容器尺寸为 0，组件会忽略这次变化；切回页面时尺寸未变，不会重新 `setOption` 或 `resize`，也不会重播入场动画。切换主题时实例原地更新，不会重建。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<div class="chart-demo__row">
			<Button @click="handleTogglePage">切换到{{ page === 'charts' ? '空白页' : '图表页' }}</Button>
			<Button @click="handleToggleTheme">{{ isDark ? '默认主题' : 'dark 主题' }}</Button>
		</div>
		<KeepAlive>
			<component :is="page === 'charts' ? PageCharts : PageBlank" :dark="isDark" />
		</KeepAlive>
	</div>
</template>

<script setup>
import { ref, h, defineComponent } from 'vue';
import { Chart, Button } from '@deot/vc';

const page = ref('charts');
const isDark = ref(false);
const list = Array.from({ length: 32 }, (_, index) => ({
	grid: { left: 32, right: 8, top: 8, bottom: 24 },
	xAxis: { type: 'category', data: ['A', 'B', 'C', 'D', 'E'] },
	yAxis: { type: 'value' },
	series: [{ type: index % 2 ? 'bar' : 'line', data: [32, 48, 24, 56, 40].map(v => v + index) }]
}));

// KeepAlive 只缓存组件，页面需包成组件
const PageCharts = defineComponent({
	props: { dark: Boolean },
	setup(props) {
		return () => h(
			'div',
			{ style: 'display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px;' },
			list.map(item => h('div', { style: 'height: 120px;' }, [
				h(Chart, { options: item, theme: props.dark ? 'dark' : undefined })
			]))
		);
	}
});

const PageBlank = defineComponent({
	setup() {
		return () => h('div', { style: 'height: 120px; line-height: 120px; text-align: center;' }, '空白页');
	}
});

const handleTogglePage = () => {
	page.value = page.value === 'charts' ? 'blank' : 'charts';
};

const handleToggleTheme = () => {
	isDark.value = !isDark.value;
};
</script>

<style scoped>
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 接入其它图表库

`provider` 是一个函数：拿到容器、尺寸与当前配置，加载图表库并创建实例，返回操作句柄（见 [Provider 协议](#provider-协议)）。组件只通过句柄操作图表，懒加载、0 尺寸延迟创建、尺寸比较与防抖、`KeepAlive`、卸载竞态、`options` 监听策略、`ready` 与 `refresh` 对任何图表库都一样生效。

下面以 G2 5 为例：图表库从 CDN 加载，不进依赖；没有实现 `setLoading`，加载态由组件用 `Spin` 兜底。需要全局替换时设置 `VcInstance.options.Chart.provider`。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="chart-demo">
		<div class="chart-demo__row">
			<Button @click="isDark = !isDark">{{ isDark ? 'light 主题' : 'dark 主题' }}</Button>
			<Button @click="handleReload">重新加载</Button>
		</div>
		<p class="chart-demo__result">{{ selected }}</p>
		<div class="chart-demo__canvas">
			<Chart
				:provider="g2Provider"
				:options="options"
				:theme="isDark ? darkTheme : 'light'"
				:loading="loading"
				:loading-options="{ tip: '加载中' }"
				@element:click="handleSelect"
			/>
		</div>
	</div>
</template>

<script setup>
import { ref, shallowRef } from 'vue';
import { Chart, Button } from '@deot/vc';

let loader;
const load = () => {
	if (window.G2) return window.G2;
	loader ||= import('https://unpkg.com/@antv/g2@5.4.9/dist/g2.min.js').then(() => window.G2);
	return loader;
};

const toTheme = value => (typeof value === 'object' ? value : { type: value || 'light' });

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

// G2 的 dark 主题不填充背景，补上画布底色
const darkTheme = { type: 'dark', view: { viewFill: '#141414' } };
const createOptions = () => ({
	type: 'interval',
	data: ['A', 'B', 'C', 'D', 'E'].map(name => ({ name, value: Math.round(Math.random() * 60) + 20 })),
	encode: { x: 'name', y: 'value', color: 'name' }
});

const options = shallowRef(createOptions());
const isDark = ref(false);
const loading = ref(false);
const selected = ref('点击柱形查看数据');

const handleSelect = (e) => {
	const datum = e.data?.data;
	datum && (selected.value = `${datum.name}：${datum.value}`);
};

const handleReload = async () => {
	loading.value = true;
	await new Promise(resolve => setTimeout(resolve, 1000));
	options.value = createOptions();
	loading.value = false;
};
</script>

<style scoped>
.chart-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.chart-demo__row {
	display: flex;
	gap: 8px;
}

.chart-demo__result {
	margin: 0;
}

.chart-demo__canvas {
	height: 280px;
}
</style>
```
:::

## API

### 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| provider | 图表库接入；不传时为 `VcInstance.options.Chart.provider`，再缺省为内置的 `echartsProvider` | `ChartProvider` | - | - |
| options | 图表配置，由 Provider 解释（ECharts 为 `setOption` 的配置）；未提供时不创建图表实例，已创建后置空等同于清空图表 | `object` | - | - |
| initOptions | 创建实例时交给 Provider；ECharts 为 `echarts.init` 的第三个参数，如渲染器和像素比 | `object` | - | - |
| theme | 主题，创建时交给 Provider；ECharts 为 `echarts.init` 的第二个参数 | `string \| object` | ECharts 内置或已注册主题、主题对象 | - |
| resize | 自动调整尺寸；数字表示防抖间隔（毫秒），`true` / `0` 不防抖，`false` 关闭 | `boolean \| number` | - | `100` |
| watchShallow | 是否仅监听 `options` 引用变化；数据量大时建议开启，避免每次深度遍历 | `boolean` | - | `false` |
| loading | 是否显示加载态；Provider 没有实现时显示 `Spin` 遮罩 | `boolean` | - | `false` |
| loadingOptions | 交给 Provider 的加载态参数（ECharts 为 `showLoading('default', loadingOptions)` 的第二个参数，如 `text`、`maskColor`）；Provider 没有实现时作为 `Spin` 的属性 | `object` | - | - |
| lazy | 是否在进入所在滚动容器的可视区（含 200px 预加载距离）时才加载图表库并创建实例 | `boolean` | - | `false` |
| manualUpdate | 是否关闭 `options` 自动监听 | `boolean` | - | `false` |

`manualUpdate` 和 `watchShallow` 可在运行时切换，只调整 `options` 的监听方式，不重建实例；`manualUpdate` 切回 `false` 时会以当前 `options` 同步一次。

只有 `initOptions` 的值变化时会重建已有实例；`provider` 变化同样重建；`theme` 变化原地切换主题（Provider 不支持时重建），`resize` 变化只重新绑定尺寸监听。ECharts 下 `options` 变化时以 `lazyUpdate` 调用 `setOption`，在下一帧渲染。重建可能清除通过实例直接设置的配置和交互状态，应保留完整的 `options`。`manualUpdate` 为 `true` 时，后续仅提供 `options` 不会触发初始化。

### 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| ready | 每次创建实例时触发（含 `options` 晚到、`refresh` 与重建） | `{ instance, dependencies }` | `instance` 为新创建的图表实例；`dependencies` 为 Provider 用到的图表库，ECharts 为 `{ echarts }` |
| 其余事件 | 组件上监听的其余事件按原名交给 Provider 绑定到图表实例，不绑定在 DOM 上 | 由图表库决定 | 原始事件参数 |

内置 ECharts Provider 支持的事件见[内置 ECharts Provider](#内置-echarts-provider)。

### 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 渲染在图表根容器内；布局需避免影响图表画布 | - |

### 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| refresh | 销毁并重建已有实例；尚未初始化时无操作 | - | `void` |

组件 ref 同时暴露 `chart`，其值为 Provider 返回的 `instance`（内置 Provider 为 ECharts 实例），尚未初始化或销毁后为 `null`。ECharts 下可调用 `chart.setOption()`、`chart.resize()` 等实例方法。实例重建后应重新读取 `chart`，避免持有已销毁的实例。

### Provider 协议

```ts
type ChartProvider = (context: ChartProviderContext) => ChartHandle | Promise<ChartHandle>;
```

`ChartProviderContext`：

| 属性 | 说明 | 类型 |
| --- | --- | --- |
| el | 图表容器，即组件根节点 | `HTMLElement` |
| width / height | 创建时的容器尺寸；`resize` 为 `false` 且容器为 0 尺寸时可能为 `0` | `number` |
| options | 当前配置，已取原始对象 | `object` |
| theme | 当前主题 | `string \| object` |
| initOptions | 初始化选项 | `object` |

`ChartHandle`：

| 成员 | 说明 | 类型 |
| --- | --- | --- |
| instance | 图表库的实例，作为组件 ref 的 `chart` 和 `ready` 的 `instance` | `any` |
| dependencies | 用到的图表库，按名称索引，原样作为 `ready` 的 `dependencies` | `Record<string, any>` |
| update | 更新配置；`replace` 为 `true` 时整体替换（`options` 引用变化），否则合并（同一对象的深层变化） | `(options: object, context: { replace: boolean }) => void` |
| resize | 容器尺寸变化；组件已忽略 0 尺寸，并只在与上次不同时调用 | `(size: { width: number; height: number }) => void` |
| on | 绑定事件，返回解绑函数；事件名为组件上监听的原名，如 `@element:click` 为 `element:click` | `(event: string, handler: Function) => () => void` |
| destroy | 销毁实例 | `() => void` |
| setTheme | 可选，原地切换主题；不实现时组件销毁并重建实例 | `(theme?: string \| object) => void` |
| setLoading | 可选，显示 / 隐藏加载态；不实现时组件用 `Spin` 兜底，`loadingOptions` 作为它的属性 | `(loading: boolean, options?: object) => void` |

调用顺序由组件保证：同一轮里 `options` 与 `theme` 同时变化时先 `update` 再 `setTheme`；创建是异步的，期间组件卸载或重建时，返回的句柄会立即 `destroy`；创建期间发生的配置和主题变化，在创建完成后补一次。

全局替换默认 Provider：

```js
import { VcInstance } from '@deot/vc';
// 项目里实现的 Provider，写法见 Chart 的「接入其它图表库」
import { g2Provider } from './g2-provider';

VcInstance.configure({
	Chart: {
		provider: g2Provider
	}
});
```

### 内置 ECharts Provider

`echartsProvider` 从 `@deot/vc` 导出，是 `provider` 的缺省值。各属性的对应关系：`options` → `setOption`（引用变化时 `notMerge`，均为 `lazyUpdate`），`theme` / `initOptions` → `echarts.init` 的第二、三个参数，`theme` 变化 → `chart.setTheme()`（ECharts 6 起；更早的版本重建实例），`loading` / `loadingOptions` → `showLoading('default', loadingOptions)` / `hideLoading()`，`ready` 的 `dependencies` 为 `{ echarts }`。

图表颜色和内置提示由 ECharts 的配置与主题决定；组件不会自动将 `@deot/vc` 的亮暗主题或 locale 同步给 ECharts，可通过 `theme` 和 `options` 显式配置。使用已注册的自定义主题时，需在初始化前向实际使用的 ECharts 模块注册。

优先使用 `window.echarts`，否则动态导入完整的 `echarts`。需要按需引入以减小体积时，在图表挂载前把按需构建的模块赋给 `window.echarts`，此时不会再加载完整包：

```js
import * as echarts from 'echarts/core';
import { LineChart, BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, CanvasRenderer]);
window.echarts = echarts;
```

事件名原样交给 `chart.on`；以 `zr:` 开头的交给 zrender，如 `@zr:click` 监听空白处点击。ECharts 6 派发的事件：

- 鼠标事件：`click`、`dblclick`、`mousedown`、`mousemove`、`mouseup`、`mouseover`、`mouseout`、`globalout`、`contextmenu`。
- 图例事件：`legendselectchanged`、`legendselected`、`legendunselected`、`legendselectall`、`legendinverseselect`、`legendscroll`。
- 选中与高亮：`selectchanged`、`highlight`、`downplay`；已废弃的 `pieselectchanged`、`pieselected`、`pieunselected`、`mapselectchanged`、`mapselected`、`mapunselected` 仍会派发，推荐改用 `selectchanged`。
- 组件事件：`datazoom`、`datarangeselected`、`timelinechanged`、`timelineplaychanged`、`restore`、`dataviewchanged`、`magictypechanged`、`geoselectchanged`、`geoselected`、`geounselected`、`georoam`、`axisareaselected`、`focusnodeadjacency`、`unfocusnodeadjacency`、`treeexpandandcollapse`、`brush`、`brushend`、`brushselected`、`globalcursortaken`、`showtip`、`hidetip`、`updateaxispointer`。
- 渲染事件：`rendered`、`finished`。

实际是否触发取决于图表配置。初次渲染早于事件绑定，不应依赖首次渲染事件判定组件就绪。

多个图表联动：在 `ready` 里设置分组并调用 `connect`，如 `({ instance, dependencies }) => { instance.group = 'x'; dependencies.echarts.connect('x'); }`。

### 避免内存泄漏

- 组件卸载时会销毁实例（ECharts 为 `dispose`）并移除尺寸监听；图表库尚未加载完成就卸载时，Provider 返回的实例会立即销毁。
- 读取实例时使用组件 ref 的 `chart`，或在每次 `ready` 时更新引用；不要长期保存旧实例，实例重建后旧实例已销毁。
- 数据量大的 `options` 建议用 `shallowRef` 或 `computed` 提供，并开启 `watchShallow`，避免 `ref()` 为整份数据创建深层代理以及每次变化时的深度遍历；组件会以原始对象调用 `setOption`。
- 被 `<KeepAlive>` 缓存的页面中，图表实例随页面一起保留；页面很多时可通过 `KeepAlive` 的 `max` 限制缓存数量。
