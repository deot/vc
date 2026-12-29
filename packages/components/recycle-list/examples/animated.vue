<!-- animated：增删、排序后行滑到新的位置，移除的淡出、新增的淡入；重新请求后对象全是新的，设置 primaryKey 才认得出同一条；没有设置时，同一位置换成新对象算作原地更新 -->
<template>
	<div class="recycle-animated">
		<div class="recycle-animated__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<div class="recycle-animated__controls">
			<Button v-for="item in ACTIONS" :key="item.label" @click="item.run">{{ item.label }}</Button>
			<span>共 {{ data.length }} 条，点击任意一条可删除</span>
		</div>
		<div class="recycle-animated__body" :class="`is-${controls.layout}`">
			<RecycleList
				:key="controls.layout"
				class="recycle-animated__list"
				:animated="controls.animated === 'on'"
				:primary-key="controls.primaryKey === 'on' ? 'id' : void 0"
				:data="data"
				:vertical="!isHorizontal"
				:inverted="controls.layout === 'inverted'"
				:columns="controls.layout === 'columns' ? 3 : 1"
				:fill="controls.layout !== 'external'"
				:gap="controls.layout === 'columns' ? 8 : 0"
				disabled
			>
				<template #default="{ row }">
					<div
						class="recycle-animated__item"
						:style="isHorizontal ? { width: `${row.size * 2}px` } : { height: `${row.size}px` }"
						@click="handleRemove(row)"
					>
						<b :style="{ background: row.color }" />
						{{ row.id }}
					</div>
				</template>
			</RecycleList>
		</div>
	</div>
</template>
<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { RecycleList } from '..';
import { Button } from '../../button';
import { Select } from '../../select';

// 对照项：每项一个 Select
const CONTROLS = [
	{
		key: 'layout',
		label: '形态',
		data: [
			{ value: 'single', label: '单列' },
			{ value: 'columns', label: '3 列（瀑布流）' },
			{ value: 'horizontal', label: '横向' },
			{ value: 'inverted', label: '倒序（inverted）' },
			{ value: 'external', label: '外部滚动（fill=false）' }
		]
	},
	{ key: 'animated', label: 'animated', data: [{ value: 'on', label: 'true' }, { value: 'off', label: 'false（默认）' }] },
	{ key: 'primaryKey', label: 'primaryKey', data: [{ value: 'on', label: 'id' }, { value: 'off', label: '不设置（按对象本身认）' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data: options }) => [key, options[0].value])));
const isHorizontal = computed(() => controls.layout === 'horizontal');

let count = 0;
const createItem = () => {
	const id = count++;
	return { id, size: 40 + (id * 7 % 5) * 12, color: `hsl(${id * 47 % 360}, 70%, 60%)` };
};
const source = ref(Array.from({ length: 500 }, createItem));
const isFiltered = ref(false);
const data = computed(() => (isFiltered.value ? source.value.filter(row => row.id % 3 === 0) : source.value));

const handleRemove = (row) => {
	source.value = source.value.filter(item => item.id !== row.id);
};

const ACTIONS = [
	{ label: '插入到第 3 条', run: () => (source.value = source.value.toSpliced(2, 0, createItem())) },
	{ label: '追加到末尾', run: () => (source.value = [...source.value, createItem()]) },
	{ label: '删除前 2 条', run: () => (source.value = source.value.slice(2)) },
	{ label: '前 10 条打乱', run: () => (source.value = [...source.value.slice(0, 10).sort(() => Math.random() - 0.5), ...source.value.slice(10)]) },
	{ label: '倒序', run: () => (source.value = source.value.toReversed()) },
	{ label: '过滤 / 取消', run: () => (isFiltered.value = !isFiltered.value) },
	{ label: '第 1 条换成新对象', run: () => (source.value = source.value.with(0, { ...source.value[0], color: `hsl(${Math.random() * 360}, 70%, 60%)` })) },
	{ label: '重新请求（对象全是新的，去掉第 2 条）', run: () => (source.value = source.value.toSpliced(1, 1).map(row => ({ ...row }))) }
];

// 右下角的性能读数：切换对照项或数据变化后清零
window.$perf?.observe();
watch([controls, data], () => window.$perf?.reset());
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.recycle-animated {
	&__controls {
		display: flex;
		padding: 12px 12px 0;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;

		.vc-select {
			width: 260px;
		}
	}

	&__body {
		height: 460px;
		margin: 12px;
		border: 1px solid var(--vc-border-color, #e5e6eb);

		&.is-horizontal {
			height: 90px;
		}

		&.is-external {
			overflow: auto;
		}
	}

	&__item {
		display: flex;
		height: 100%;
		padding: 0 12px;
		cursor: pointer;
		background: var(--vc-background-color-lightest, #fff);
		border: 1px solid var(--vc-border-color, #e5e6eb);
		align-items: center;
		box-sizing: border-box;
		gap: 8px;

		b {
			width: 12px;
			height: 12px;
			border-radius: 50%;
		}
	}
}
</style>
