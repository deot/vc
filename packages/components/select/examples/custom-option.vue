<template>
	<div class="v-select-custom-option">
		<h3>Select：自定义选项</h3>
		<p class="v-select-custom-option__tip">
			默认的选项四周留白、底色为圆角；整行自定义时没有留白，内容占满面板的宽度。
			自带底色的首、末项设 border-radius: inherit 可贴合面板的圆角。
		</p>
		<div class="v-select-custom-option__controls">
			<Select v-model="kind" :data="KINDS" label="内容" />
		</div>
		<div :key="kind" class="v-select-custom-option__stage">
			<Select v-model="current" :data="data" v-bind="options" />
		</div>
	</div>
</template>

<script setup>
import { computed, h, ref } from 'vue';
import { Select } from '..';

const KINDS = [
	{ value: 'default', label: '默认' },
	{ value: 'all', label: '全部自定义（占满宽度）' },
	{ value: 'one', label: '其中一项自定义' },
	{ value: 'class', label: '自定义内容，沿用选项样式' },
	{ value: 'label', label: '只自定义文字' },
	{ value: 'group', label: '自定义分组标题' }
];
const kind = ref('all');
const current = ref('1');

const OPTIONS = Array.from({ length: 8 }, (_, index) => ({
	value: `${index + 1}`,
	label: `选项 ${index + 1}`,
	disabled: index === 2
}));
const GROUPS = ['A', 'B'].map(i => ({
	value: i,
	label: `分组 ${i}`,
	children: OPTIONS.slice(0, 3).map(item => ({ ...item, value: `${i}-${item.value}` }))
}));
const data = computed(() => (kind.value === 'group' ? GROUPS : OPTIONS));

const renderCard = ({ row, store }) => h('div', {
	class: ['v-select-custom-option__card', { 'is-checked': store.checked, 'is-disabled': row.disabled }],
	onClick: store.click
}, [
	h('strong', row.label),
	h('span', '说明文字，整行占满面板的宽度')
]);
const renderOption = ({ row, store }) => h('div', {
	class: ['vc-select-option', { 'is-select': store.checked }],
	disabled: row.disabled ? 'disabled' : undefined,
	onClick: store.click
}, [row.label, h('em', '附加')]);

const options = computed(() => ({
	default: {},
	all: { renderOption: renderCard },
	one: { renderOption: e => (e.row.value === '2' ? renderCard(e) : renderOption(e)) },
	class: { renderOption },
	label: { renderLabel: ({ row }) => h('span', [row.label, h('em', { style: 'margin-left: 8px' }, '附加')]) },
	group: { renderOptionGroup: ({ row }) => h('div', { class: 'v-select-custom-option__group' }, row.label) }
}[kind.value]));
</script>

<style lang="scss">
.v-select-custom-option {
	padding: 20px 20px 320px;
	line-height: 22px;

	&__tip {
		margin: 8px 0 16px;
		color: var(--vc-foreground-color-light);
	}

	&__controls,
	&__stage {
		width: 280px;
		margin-bottom: 16px;
	}

	&__card {
		display: flex;
		padding: 8px 16px;
		cursor: pointer;
		background: var(--vc-background-color-light);
		flex-direction: column;

		> span {
			color: var(--vc-foreground-color-light);
		}

		&.is-checked,
		&.is-checked > span {
			color: var(--vc-color-primary);
		}

		&.is-disabled {
			cursor: not-allowed;
			opacity: .5;
		}

		&[data-active],
		&:hover {
			background: var(--vc-color-neutral-light);
		}

		&:first-child {
			border-top-right-radius: inherit;
			border-top-left-radius: inherit;
		}

		&:last-child {
			border-bottom-right-radius: inherit;
			border-bottom-left-radius: inherit;
		}
	}

	&__group {
		padding: 6px 16px;
		font-weight: 600;
		background: var(--vc-background-color-light);
	}
}
</style>
