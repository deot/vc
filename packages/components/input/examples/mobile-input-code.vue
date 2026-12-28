<template>
	<div class="vcm-input-code-demo">
		<h3>基础用法：填满时与 123456 比较，不一致时显示错误态</h3>
		<MInputCode v-model="value" :error="error" @change="error = false" @complete="handleComplete" />

		<h3>浅灰底</h3>
		<MInputCode v-model="filled" theme="fill" />

		<h3>尺寸</h3>
		<MInputCode v-for="size in ['small', 'medium', 'large']" :key="size" v-model="sized" :size="size" />

		<h3>分组</h3>
		<MInputCode v-model="grouped" size="small">
			<template #separator="{ index }">
				<span v-if="index === 2">-</span>
			</template>
		</MInputCode>

		<h3>字母与数字</h3>
		<MInputCode v-model="mixed" :maxlength="4" :pattern="/[a-z\d]/i" />

		<h3>配合虚拟键盘：数字乱序，填满后收起</h3>
		<MVirtualKeyboard title="安全键盘" shuffle>
			<MInputCode ref="code" v-model="password" type="password" @complete="code.blur()" />
		</MVirtualKeyboard>

		<h3>禁用</h3>
		<MInputCode model-value="123" disabled />
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { MInputCode } from '../index.m';
import { MVirtualKeyboard } from '../../virtual-keyboard/index.m';

const value = ref('');
const error = ref(false);
const filled = ref('');
const sized = ref('1234');
const grouped = ref('');
const mixed = ref('');
const password = ref('');
const code = ref();

const handleComplete = (v) => {
	error.value = v !== '123456';
};
</script>

<style lang="scss">
.vcm-input-code-demo {
	display: flex;
	padding: calc(var(--vc-rem) * 32);
	flex-direction: column;
	align-items: flex-start;
	gap: calc(var(--vc-rem) * 24);

	h3 {
		margin: calc(var(--vc-rem) * 16) 0 0;
		font-size: calc(var(--vc-rem) * 28);
		font-weight: 500;
	}
}
</style>
