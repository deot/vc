<!-- sticky：滚过去的标题停在顶部，下一个标题到来时把它顶出；可切换滚动方式、方向、吸顶位置，跳转到任意一行时让出标题 -->
<template>
	<div class="recycle-sticky">
		<div class="recycle-sticky__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<div class="recycle-sticky__controls">
			<Button v-for="item in ACTIONS" :key="item.label" @click="item.run">{{ item.label }}</Button>
			<span>{{ message }}</span>
		</div>
		<div :key="listKey" class="recycle-sticky__body" :class="{ 'is-external': isExternal, 'is-horizontal': isHorizontal }">
			<div v-if="isExternal" class="recycle-sticky__before">列表之前的内容</div>
			<RecycleList
				ref="list"
				class="recycle-sticky__list"
				primary-key="id"
				:data="data"
				:fill="!isExternal"
				:vertical="!isHorizontal"
				:sticky="isTitle"
				:sticky-offset="controls.offset"
				disabled
			>
				<template #default="{ row }">
					<div v-if="isTitle({ row })" class="recycle-sticky__title" :class="{ 'is-large': row.section % 3 === 0 }" @click="toggle(row)">
						<b>第 {{ row.section }} 组</b>
						<span>{{ row.collapsed ? '展开' : '收起' }}</span>
					</div>
					<div
						v-else
						class="recycle-sticky__item"
						:class="{ 'is-target': row.id === target }"
						:style="{ [isHorizontal ? 'width' : 'height']: `${row.size}px` }"
					>
						第 {{ row.section }} 组 · {{ row.order }}
					</div>
				</template>
			</RecycleList>
			<div v-if="isExternal" class="recycle-sticky__before">列表之后的内容</div>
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
		key: 'scroll',
		label: '滚动方式',
		data: [{ value: 'inner', label: '列表自身滚动' }, { value: 'external', label: '外部容器滚动（fill=false）' }]
	},
	{ key: 'direction', label: '方向', data: [{ value: 'vertical', label: '纵向' }, { value: 'horizontal', label: '横向' }] },
	{ key: 'offset', label: 'stickyOffset', data: [{ value: 0, label: '0' }, { value: 24, label: '24' }] }
];
const SECTION_COUNT = 60;

const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const isExternal = computed(() => controls.scroll === 'external');
const isHorizontal = computed(() => controls.direction === 'horizontal');
const listKey = computed(() => `${controls.scroll}-${controls.direction}`);

const list = ref();
const target = ref();
const message = ref('');

const sections = ref(Array.from({ length: SECTION_COUNT }, (_, index) => ({ id: `title-${index + 1}`, section: index + 1, collapsed: false })));
const createItems = ({ section }) => Array.from({ length: 6 + section % 9 }, (_, index) => ({
	id: `${section}-${index + 1}`,
	section,
	order: index + 1,
	size: (isHorizontal.value ? 120 : 40) + (section + index) % 4 * 14
}));
const data = computed(() => sections.value.flatMap(title => (title.collapsed ? [title] : [title, ...createItems(title)])));
const isTitle = ({ row }) => !row.order;

const toggle = (row) => {
	const title = sections.value.find(item => item.id === row.id);
	title.collapsed = !title.collapsed;
};

const jump = (options) => {
	const index = Math.floor(Math.random() * data.value.length);
	const row = data.value[index];
	target.value = row.id;
	message.value = `定位到第 ${row.section} 组${row.order ? ` · ${row.order}` : '的标题'}`;
	list.value.scrollToIndex(index, options);
};
const ACTIONS = [
	{ label: '跳到随机一行', run: () => jump() },
	{ label: '跳到随机一行（居中）', run: () => jump({ align: 'center' }) },
	{ label: '全部收起 / 展开', run: () => {
		const collapsed = !sections.value.every(item => item.collapsed);
		sections.value.forEach(item => (item.collapsed = collapsed));
	} }
];

// 右下角的性能读数：切换对照项后清零
window.$perf?.observe();
watch(controls, () => window.$perf?.reset());
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.recycle-sticky {
	position: fixed;
	inset: 0;
	display: flex;
	flex-direction: column;

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		padding: 12px 12px 0;
		align-items: center;

		.vc-select {
			width: 280px;
		}
	}

	&__body {
		min-height: 0;
		margin: 12px;
		border: 1px solid var(--vc-border-color);
		flex: 1;

		&.is-external {
			overflow: auto;
		}

		&.is-horizontal {
			flex: none;
			height: 240px;
			white-space: nowrap;
		}

		&.is-external.is-horizontal {
			display: flex;
		}
	}

	&__list {
		height: 100%;
	}

	&__before {
		padding: 48px 16px;
		color: var(--vc-color-dark-lighter);
		flex: none;
	}

	&__title {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 8px 16px;
		line-height: 20px;
		cursor: pointer;
		background: var(--vc-background-color-light);
		border-bottom: 1px solid var(--vc-border-color);

		&.is-large {
			padding-block: 18px;
		}

		.is-horizontal & {
			height: 100%;
			border-right: 1px solid var(--vc-border-color);
			border-bottom: 0;
			box-sizing: border-box;
			flex-direction: column;
		}
	}

	&__item {
		padding: 8px 16px;
		border-bottom: 1px solid var(--vc-border-color);
		box-sizing: border-box;

		&.is-target {
			color: var(--vc-color-primary);
		}

		.is-horizontal & {
			height: 100%;
			border-right: 1px solid var(--vc-border-color);
			border-bottom: 0;
		}
	}
}
</style>
