<!-- 触底加载：load-data 逐页返回行，表体滚到底部时自动请求；固定高度、max-height、Window 与外层 VC Scroller 四种滚动方式，含失败重试、不足一屏续载、合并、树形、排序后 reset -->
<template>
	<main class="table-load-data">
		<section class="table-load-data__hero">
			<div class="table-load-data__controls">
				<Select
					v-for="item in CONTROLS"
					:key="item.key"
					v-model="controls[item.key]"
					:data="item.data"
					:label="item.label"
				/>
				<Button @click="tableRef.reset()">reset()</Button>
				<Button @click="tableRef.reset(true)">reset(true)</Button>
			</div>
			<p>
				请求 {{ requests }} 次，已加载 {{ rows.length }} 行，选中 {{ selection.length }} 行，
				{{ loadState.isError ? '加载失败' : loadState.isLoading ? '加载中' : loadState.isEnd ? '已结束' : '等待触底' }}
			</p>
		</section>

		<!-- 换对照项时整体重新挂载，从第 1 页开始 -->
		<component
			:is="controls.scroll === 'scroller' ? Scroller : 'div'"
			:key="JSON.stringify(controls)"
			class="table-load-data__viewport"
			v-bind="controls.scroll === 'scroller' ? { height: '480px', native: false, always: true } : {}"
		>
			<p v-if="isOuter" class="table-load-data__side">前置内容：滚动由{{ controls.scroll === 'scroller' ? '外层 Scroller' : '页面' }}承载</p>
			<Table
				ref="tableRef"
				v-model:data="rows"
				v-model:sort="sort"
				primary-key="id"
				border
				show-summary
				lazy-tail
				:height="controls.scroll === 'height' ? 400 : void 0"
				:max-height="controls.scroll === 'max-height' ? 400 : void 0"
				:affix="controls.scroll === 'window'"
				:load-data="loadData"
				:get-span="controls.rows === 'span' ? getSpan : void 0"
				@load-change="loadState = $event"
				@selection-change="selection = $event.selection"
				@sort-change="tableRef.reset()"
			>
				<TableColumn type="selection" fixed="left" :width="60" />
				<TableColumn prop="group" label="分组" fixed="left" :width="160" />
				<TableColumn prop="name" label="名称" :width="220" />
				<TableColumn prop="value" label="数值（后端排序）" sortable :width="200" />
				<TableColumn prop="date" label="日期" :width="240" />
				<TableColumn prop="description" label="说明" :min-width="480" />
				<template #append>
					<p class="table-load-data__side">append：lazy-tail 时等远程全部加载完再出现</p>
				</template>
			</Table>
			<p v-if="isOuter && loadState.isEnd" class="table-load-data__side">后置内容：加载结束后出现</p>
		</component>
	</main>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Scroller } from '../../scroller';
import { Select } from '../../select';

// 对照项：每项一个 Select
const CONTROLS = [
	{
		key: 'scroll',
		label: '滚动方式',
		data: [
			{ value: 'height', label: 'height' },
			{ value: 'max-height', label: 'max-height' },
			{ value: 'window', label: 'Window（页面滚动）' },
			{ value: 'scroller', label: '外层 Scroller' }
		]
	},
	{
		key: 'rows',
		label: '数据',
		data: [
			{ value: 'plain', label: '普通' },
			{ value: 'short', label: '每页 3 行（不足一屏）' },
			{ value: 'span', label: '每 3 行合并' },
			{ value: 'tree', label: '树形' },
			{ value: 'empty', label: '没有数据' }
		]
	},
	{
		key: 'result',
		label: '请求结果',
		data: [
			{ value: 'success', label: '成功' },
			{ value: 'error', label: '第 1、3 页首次失败' }
		]
	}
];
const TOTAL = 100;

const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const isOuter = computed(() => ['window', 'scroller'].includes(controls.scroll));

const tableRef = ref();
const rows = ref([]);
const sort = ref({});
const selection = ref([]);
const requests = ref(0);
const loadState = ref({});

// 模拟后端：排序由后端完成，前端只传条件
const query = (start, size) => {
	const direction = sort.value.order === 'descending' ? -1 : 1;
	return Array.from({ length: TOTAL }, (_, index) => ({ index, value: (index * 37) % 101 }))
		.sort((a, b) => (sort.value.order ? (a.value - b.value) * direction : a.index - b.index))
		.slice(start, start + size)
		.map(({ index, value }, i) => ({
			id: index + 1,
			group: `分组 ${Math.floor((start + i) / 3) + 1}`,
			name: `条目 ${index + 1}`,
			value,
			date: `2026-08-${String((index % 28) + 1).padStart(2, '0')}`,
			description: '横向滚动时，底部的加载提示始终停在可视区中间',
			children: controls.rows === 'tree'
				? [1, 2].map(child => ({ id: `${index + 1}-${child}`, group: '-', name: `子条目 ${index + 1}-${child}`, value: child }))
				: void 0
		}));
};

const failed = new Set();
const loadData = async ({ page, loaded }) => {
	requests.value++;
	await new Promise(resolve => setTimeout(resolve, 600));
	if (controls.result === 'error' && [1, 3].includes(page) && !failed.has(page)) {
		failed.add(page);
		throw new Error(`第 ${page} 页加载失败`);
	}
	if (controls.rows === 'empty') return [];
	const data = query(loaded, controls.rows === 'short' ? 3 : 20);
	return { data, finished: loaded + data.length >= TOTAL };
};

const getSpan = ({ rowIndex, columnIndex }) => {
	if (columnIndex !== 1) return;
	return rowIndex % 3 ? [0, 0] : [Math.min(3, rows.value.length - rowIndex), 1];
};

// 右下角的性能读数：切换对照项后清零
window.$perf?.observe();
watch(controls, () => {
	rows.value = [];
	sort.value = {};
	selection.value = [];
	requests.value = 0;
	failed.clear();
	window.$perf?.reset();
}, { flush: 'pre' });
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss" scoped>
.table-load-data {
	padding: 24px;

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;

		.vc-select {
			width: 260px;
		}
	}

	&__side {
		padding: 16px;
		margin: 0;
		color: var(--vc-color-dark-light);
	}
}
</style>
