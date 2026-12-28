<template>
	<div class="m-virtual-keyboard-demo">
		<div class="m-virtual-keyboard-demo__log">
			{{ log }}
		</div>

		<div class="m-virtual-keyboard-demo__title">
			默认插槽放输入框：聚焦时弹出，按键在光标处输入，多个输入框共用一个键盘
		</div>
		<MVirtualKeyboard :extra-keys="['.']" confirm="right" @press="handlePress" @ok="handleOk" @visible-change="handleVisible">
			<MInputNumber v-model="amount" :step="0" :precision="2" separator="," clearable placeholder="两位小数" />
			<MInput v-model="code" :maxlength="6" clearable placeholder="最多 6 位" />
			<MInput model-value="只读，不弹出键盘" readonly />
		</MVirtualKeyboard>

		<div class="m-virtual-keyboard-demo__title">
			extraKeys：0 左侧的按键；title、closable：顶部标题与收起按钮
		</div>
		<MVirtualKeyboard :extra-keys="['X']" title="输入编号" closable>
			<MInput v-model="serial" :maxlength="18" placeholder="数字或 X" />
		</MVirtualKeyboard>

		<div class="m-virtual-keyboard-demo__title">
			没有默认插槽：v-model 与 v-model:visible，shuffle 打乱数字
		</div>
		<div class="m-virtual-keyboard-demo__cells" @click="visible = true">
			<span v-for="i in 6" :key="i" :class="{ 'is-active': visible && i === password.length + 1 }">
				{{ password[i - 1] ? '●' : '' }}
			</span>
		</div>
		<MVirtualKeyboard v-model="password" v-model:visible="visible" :maxlength="6" shuffle title="安全键盘" @change="handleChange" />

		<div class="m-virtual-keyboard-demo__title">
			sideKeys：右侧一列按键；confirm 为 top 时「确定」在顶部
		</div>
		<MVirtualKeyboard :extra-keys="['.']" :side-keys="['+', '-', '×', '÷']" confirm="top" title="计算">
			<MInput v-model="expression" placeholder="算式" />
		</MVirtualKeyboard>

		<div class="m-virtual-keyboard-demo__title">
			MVirtualKeyboardView：嵌在页面里；没有输入时「确定」禁用，key 插槽替换按键内容
		</div>
		<MInput :model-value="embedded" readonly placeholder="在下面输入" />
		<MVirtualKeyboardView v-model="embedded" confirm="right" :extra-keys="['00', '.']" :ok-disabled="!embedded" @ok="handleOk">
			<template #key="{ type }">
				<span v-if="type === 'ok'">提交</span>
			</template>
		</MVirtualKeyboardView>

		<div class="m-virtual-keyboard-demo__title">
			页面最下面的输入框：键盘弹出后滚动到键盘上方
		</div>
		<MVirtualKeyboard>
			<MInput v-model="last" placeholder="点击后不被挡住" />
		</MVirtualKeyboard>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MInput, MInputNumber } from '../../input/index.m';
import { MVirtualKeyboard, MVirtualKeyboardView } from '../index.m';

const log = ref('点击输入框弹出键盘');
const amount = ref();
const code = ref('');
const serial = ref('');
const password = ref('');
const visible = ref(false);
const expression = ref('');
const embedded = ref('');
const last = ref('');

const handlePress = (key) => {
	log.value = `按下：${key}`;
};
const handleOk = (value) => {
	log.value = `确定：${value}`;
};
const handleVisible = (v) => {
	log.value = v ? '键盘弹出' : '键盘收起';
};
const handleChange = (value) => {
	if (value.length < 6) return;
	visible.value = false;
	log.value = '6 位已输满';
};
</script>

<style lang="scss">
.m-virtual-keyboard-demo {
	min-height: 100vh;
	background: var(--vc-background-color);

	&__title {
		padding: calc(var(--vc-rem) * 32) calc(var(--vc-rem) * 32) calc(var(--vc-rem) * 16);
		font-size: calc(var(--vc-rem) * 28);
		color: var(--vc-color-dark-extralight);
	}

	&__log {
		padding: calc(var(--vc-rem) * 32) calc(var(--vc-rem) * 32) 0;
		font-size: calc(var(--vc-rem) * 28);
		color: var(--vc-color-dark-light);
	}

	&__cells {
		display: flex;
		gap: calc(var(--vc-rem) * 16);
		padding: calc(var(--vc-rem) * 24) calc(var(--vc-rem) * 32);
		cursor: pointer;
		background: var(--vc-background-color-lightest);

		span {
			display: flex;
			height: calc(var(--vc-rem) * 96);
			font-size: calc(var(--vc-rem) * 28);
			border: 1px solid var(--vc-border-color);
			border-radius: calc(var(--vc-rem) * 16);
			flex: 1;
			align-items: center;
			justify-content: center;

			&.is-active {
				border-color: var(--vc-color-primary);
			}
		}
	}
}
</style>
