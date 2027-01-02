<template>
	<div class="vc-input-precision-demo">
		<section v-for="item in items" :key="item.label">
			<p>{{ item.label }}</p>
			<div class="vc-input-precision-demo__row">
				<InputNumber v-model="item.value" v-bind="item.binds" style="width: 280px;" />
				<MInputNumber v-model="item.value" v-bind="item.binds" />
				<code>{{ typeof item.value }} {{ item.value }}</code>
			</div>
		</section>
	</div>
</template>
<script setup>
import { reactive } from 'vue';
import { InputNumber } from '..';
import { MInputNumber } from '../index.m';

const items = reactive([
	{ label: '数字输出，按 precision 补零', value: 10.9, binds: { precision: 2 } },
	{ label: '字符串输出，按 precision 补零', value: '10.90', binds: { output: 'string', precision: 2 } },
	{ label: '字符串输出，trimZeros 去掉末尾的 0', value: '10.90', binds: { output: 'string', precision: 2, trimZeros: true } },
	{ label: '数字输出，步长 0.1', value: 0.1, binds: { step: 0.1, precision: 2, min: -10 } },
	{ label: '数字输出，很小的数字不显示为指数形式', value: 0.0000001, binds: { step: 0.0000001, precision: 7 } },
	{ label: '字符串输出，超出安全整数', value: '12345678901234567891', binds: { output: 'string', separator: ',' } },
	{
		label: '字符串输出，min、max、step 也为字符串',
		value: '12345678901234567891',
		binds: { output: 'string', min: '12345678901234567890', max: '12345678901234567893', step: '1' }
	},
	{ label: '字符串输出，20 位小数', value: '0.12345678901234567891', binds: { output: 'string', precision: 20 } }
]);
</script>
<style>
.vc-input-precision-demo {
	display: grid;
	gap: 16px;
	padding: 16px;
}

.vc-input-precision-demo__row {
	display: flex;
	gap: 16px;
	align-items: center;
	margin-top: 8px;
}
</style>
