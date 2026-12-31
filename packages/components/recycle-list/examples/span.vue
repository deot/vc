<!-- getSpan：图片墙里日期标题占满整行并吸顶，部分图片跨两列；可切换列数、跨列规则、方向与倒序 -->
<template>
	<div class="recycle-span">
		<div class="recycle-span__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
			<Button @click="handleRemove">删除第一组</Button>
			<span>{{ message }}</span>
		</div>
		<RecycleList
			:key="controls.direction"
			class="recycle-span__list"
			:class="{ 'is-horizontal': isHorizontal }"
			primary-key="id"
			:data="data"
			:columns="controls.columns"
			:gap="8"
			:vertical="!isHorizontal"
			:inverted="controls.direction === 'inverted'"
			:get-span="getSpan"
			:sticky="({ row }) => row.isTitle"
			disabled
		>
			<template #default="{ row }">
				<div v-if="row.isTitle" class="recycle-span__title">{{ row.label }}</div>
				<div
					v-else
					class="recycle-span__item"
					:style="{ [isHorizontal ? 'width' : 'height']: `${row.size}px`, background: row.color }"
					@click="message = `点击了 ${row.label}`"
				>
					{{ row.label }}
				</div>
			</template>
		</RecycleList>
	</div>
</template>
<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { RecycleList } from '..';
import { Button } from '../../button';
import { Select } from '../../select';

// 对照项：每项一个 Select
const CONTROLS = [
	{ key: 'columns', label: '列数', data: [{ value: 4, label: '4' }, { value: 3, label: '3' }, { value: 2, label: '2' }, { value: 1, label: '1' }] },
	{
		key: 'span',
		label: '跨列',
		data: [
			{ value: 'mixed', label: '标题整行，每 7 张有一张跨两列' },
			{ value: 'title', label: '只有标题整行' },
			{ value: 'none', label: '都不跨列' }
		]
	},
	{
		key: 'direction',
		label: '方向',
		data: [{ value: 'vertical', label: '纵向' }, { value: 'horizontal', label: '横向' }, { value: 'inverted', label: '倒序（inverted）' }]
	}
];

const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const isHorizontal = computed(() => controls.direction === 'horizontal');
const message = ref('');

const groups = ref(Array.from({ length: 24 }, (_, index) => index + 1));
const data = computed(() => groups.value.flatMap(group => [
	{ id: `title-${group}`, isTitle: true, label: `${group} 月` },
	...Array.from({ length: 10 + group % 5 * 3 }, (_, index) => ({
		id: `${group}-${index + 1}`,
		label: `${group}-${index + 1}`,
		isWide: index % 7 === 2,
		size: 90 + (group * 3 + index) % 5 * 24,
		color: `hsl(${(group * 47 + index * 13) % 360} 60% 80%)`
	}))
]));

// 模板里直接写内联函数也可以：占的列数没变时不会重排
const getSpan = computed(() => ({ row }) => {
	if (controls.span === 'none') return;
	if (row.isTitle) return [1, Infinity];
	return [1, controls.span === 'mixed' && row.isWide ? 2 : 1];
});

const handleRemove = () => groups.value.shift();

// 右下角的性能读数：切换对照项后清零
window.$perf?.observe();
watch(controls, () => window.$perf?.reset());
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.recycle-span {
	position: fixed;
	inset: 0;
	display: flex;
	flex-direction: column;

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		padding: 12px;
		align-items: center;

		.vc-select {
			width: 280px;
		}
	}

	&__list {
		min-height: 0;
		margin: 0 12px 12px;
		flex: 1;

		&.is-horizontal {
			max-height: 480px;
		}
	}

	&__title {
		padding: 8px 0;
		font-weight: 500;
		line-height: 24px;
		background: var(--vc-background-color-lightest);

		.is-horizontal & {
			height: 100%;
			padding: 0 8px;
			white-space: nowrap;
		}
	}

	// 下边距负责同列两项的间隔，计入测量的尺寸
	&__item {
		display: flex;
		margin-bottom: 8px;
		color: rgb(0 0 0 / 60%);
		cursor: pointer;
		border-radius: 4px;
		align-items: center;
		justify-content: center;

		.is-horizontal & {
			height: 100%;
			margin-right: 8px;
			margin-bottom: 0;
		}
	}
}
</style>
