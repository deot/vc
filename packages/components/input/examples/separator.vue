<template>
	<div class="vc-input-separator-demo">
		<div class="vc-input-separator-demo__controls">
			<Select
				v-for="control in CONTROLS"
				:key="control.key"
				v-model="controls[control.key]"
				:data="control.data"
				:label="control.label"
				style="width: 200px;"
			/>
		</div>

		<div class="vc-input-separator-demo__row">
			<span class="vc-input-separator-demo__label">数值</span>
			<InputNumber
				v-model="value"
				v-bind="binds"
				clearable
				placeholder="请输入"
				style="width: 240px;"
			/>
			<code>{{ typeof value }} {{ value }}</code>
		</div>
		<div class="vc-input-separator-demo__row">
			<span class="vc-input-separator-demo__label">允许负数</span>
			<InputNumber v-model="negative" v-bind="binds" :min="-1e10" style="width: 240px;" />
			<code>{{ typeof negative }} {{ negative }}</code>
		</div>
		<div class="vc-input-separator-demo__row">
			<span class="vc-input-separator-demo__label">maxlength 7</span>
			<InputNumber v-model="limited" v-bind="binds" :maxlength="7" style="width: 240px;" />
			<code>{{ typeof limited }} {{ limited }}</code>
		</div>
		<div class="vc-input-separator-demo__row">
			<span class="vc-input-separator-demo__label">plaintext</span>
			<InputNumber :model-value="value" v-bind="binds" plaintext extra="-" />
		</div>
	</div>
</template>
<script setup>
import { computed, reactive, ref } from 'vue';
import { InputNumber } from '..';
import { Select } from '../../select';

const CONTROLS = [
	{
		key: 'separator',
		label: 'separator',
		data: [
			{ value: 'comma', label: '逗号' },
			{ value: 'space', label: '空格' },
			{ value: 'none', label: '不分组' }
		]
	},
	{
		key: 'precision',
		label: 'precision',
		data: [0, 2, 4].map(value => ({ value, label: String(value) }))
	},
	{
		key: 'step',
		label: 'step',
		data: [0, 1, 1000].map(value => ({ value, label: String(value) }))
	}
];
const SEPARATORS = { comma: ',', space: ' ', none: '' };

const controls = reactive({ separator: 'comma', precision: 2, step: 1 });
const binds = computed(() => ({
	separator: SEPARATORS[controls.separator],
	precision: controls.precision,
	step: controls.step
}));

const value = ref(1234567.89);
const negative = ref(-1234567);
const limited = ref(1234567);
</script>

<style lang="scss">
.vc-input-separator-demo {
	margin: 40px;

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
		margin-bottom: 32px;
	}

	&__row {
		display: flex;
		margin: 16px 0;
		align-items: center;
		gap: 16px;
	}

	&__label {
		width: 100px;
		flex: none;
	}
}
</style>
