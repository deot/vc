<!-- 多个列表共用一个滚动容器：前置内容 + 吸顶标签栏 + 每个面板各自的列表（fill=false），各列表自己持有 loadData 与数据 -->
<template>
	<div class="recycle-shared">
		<div class="recycle-shared__controls">
			<Select v-model="position" :data="POSITIONS" label="切换后的位置" />
			<Button @click="isExpanded = !isExpanded">{{ isExpanded ? '收起' : '展开' }}前置内容</Button>
		</div>
		<ul class="recycle-shared__note">
			<li>面板首次激活时才渲染、请求；切走后保留数据，隐藏期间不请求、不渲染，也不改动容器的滚动位置</li>
			<li>请求次数：{{ PANES.map(item => `${item.label} ${requests[item.value]}`).join('，') }}</li>
			<li>切换后停在哪里由使用方决定：标签栏吸顶后切换，可以回到该面板上次的位置，或从头开始</li>
		</ul>
		<Scroller ref="scrollerRef" class="recycle-shared__viewport" height="520px">
			<section ref="headerRef" class="recycle-shared__header">
				<h3>前置内容</h3>
				<p>随容器滚走，标签栏留在顶部</p>
				<p v-if="isExpanded">展开的内容：视口在列表里时，列表在视口中保持不动</p>
			</section>
			<!-- 内容区的最小高度：首次进入的面板还没有数据时，容器不会被夹回顶部 -->
			<Tabs
				v-model="current"
				:bar-style="BAR_STYLE"
				:content-style="{ minHeight: '468px' }"
			>
				<TabsPane v-for="item in PANES" :key="item.value" :value="item.value" :label="item.label">
					<Page :name="item.value" />
				</TabsPane>
			</Tabs>
		</Scroller>
	</div>
</template>
<script setup>
import { defineComponent, h, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { RecycleList } from '..';
import { Button } from '../../button';
import { Scroller } from '../../scroller';
import { Select } from '../../select';
import { Tabs, TabsPane } from '../../tabs';

const PANES = [
	{ value: 'a', label: '列表 A' },
	{ value: 'b', label: '列表 B' },
	{ value: 'c', label: '列表 C' }
];
const POSITIONS = [
	{ value: 'restore', label: '回到上次的位置' },
	{ value: 'start', label: '从头开始' }
];

// 标签栏吸附在滚动容器顶部；背景遮住从下方滚过的内容
const BAR_STYLE = { position: 'sticky', top: 0, zIndex: 1, background: '#fff' };

const current = ref('a');
const position = ref('restore');
const isExpanded = ref(false);
const requests = reactive(Object.fromEntries(PANES.map(item => [item.value, 0])));

// 一个独立的页面：只关心自己的数据，滚动交给外层最近的滚动容器
const Page = defineComponent({
	props: { name: String },
	setup(props) {
		const loadData = ({ page }) => new Promise((resolve) => {
			requests[props.name]++;
			setTimeout(() => {
				const data = Array.from({ length: 20 }, (_, index) => ({ id: (page - 1) * 20 + index + 1 }));
				resolve({ data, finished: page === 10 });
			}, 300);
		});
		return () => h(RecycleList, { fill: false, loadData }, {
			default: ({ row }) => h('div', {
				style: 'height: 56px; padding: 18px 16px; line-height: 20px; border-bottom: 1px solid #eee; box-sizing: border-box;'
			}, `${props.name.toUpperCase()} · 第 ${row.id} 项`)
		});
	}
});

const scrollerRef = ref();
const headerRef = ref();
// 各面板离开时的位置，相对标签栏的吸顶线（即前置内容的高度）：前置内容伸缩后仍然有效
let positions = {};

// 右下角的性能读数：切换面板后清零
window.$perf?.observe();
onBeforeUnmount(() => window.$perf?.disconnect());

watch(current, async (value, from) => {
	window.$perf?.reset();
	// 此时面板的 DOM 还没有切换，读到的是离开的面板的位置
	const offset = scrollerRef.value.scrollTop - headerRef.value.offsetHeight;
	// 标签栏还没有吸顶：不动滚动位置，各面板都从头看起
	if (offset <= 0) {
		positions = {};
		return;
	}
	positions[from] = offset;
	await nextTick();
	const target = (position.value === 'restore' && positions[value]) || 0;
	scrollerRef.value.scrollTo({ y: headerRef.value.offsetHeight + target });
});
</script>
<style lang="scss" scoped>
.recycle-shared {
	padding: 20px;

	&__controls {
		display: flex;
		gap: 8px;
		align-items: center;

		.vc-select {
			width: 260px;
		}
	}

	&__note {
		padding-left: 20px;
		line-height: 22px;
		color: #666;
	}

	&__viewport {
		max-width: 720px;
		background: #fff;
		border: 1px solid #eee;
	}

	&__header {
		padding: 24px 16px;
		background: #f6f8fb;

		h3,
		p {
			margin: 0;
			line-height: 24px;
		}
	}
}
</style>
