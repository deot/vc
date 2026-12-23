<template>
	<div class="theme-js-variables">
		<RadioGroup v-model="mode" type="button" size="small">
			<RadioButton label="light">亮色</RadioButton>
			<RadioButton label="dark">暗色</RadioButton>
		</RadioGroup>
		<ThemeView
			class="theme-js-variables__card"
			background-color="demo-surface"
			border-color="demo-border"
			:pseudo="{ ':hover > span': { color: 'demo-accent' } }"
		>
			<ThemeText color="demo-text">全局变量表：VcInstance.configure 设置，悬停时文字变为强调色</ThemeText>
			<ThemeImage src="demo-image" alt="主题色块" width="48" height="48" />
		</ThemeView>
		<ThemeView
			class="theme-js-variables__card"
			:variables="VARIABLES[mode]"
			background-color="demo-surface"
			border-color="demo-border"
		>
			<ThemeText :variables="VARIABLES[mode]" color="demo-text">局部变量表：variables 传入，直接响应切换</ThemeText>
			<ThemeImage :variables="VARIABLES[mode]" src="demo-image" alt="主题色块" width="48" height="48" />
		</ThemeView>
	</div>
</template>

<script lang="ts" setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { ThemeImage, ThemeText, ThemeView } from '..';
import { RadioButton, RadioGroup } from '../../radio';
import { VcInstance } from '../../vc';

const createImage = (fill: string) => `data:image/svg+xml,${encodeURIComponent(
	`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" rx="8" fill="${fill}"/></svg>`
)}`;

const VARIABLES: Record<string, Record<string, string>> = {
	light: {
		'demo-text': '#243247',
		'demo-surface': '#F5F7FA',
		'demo-border': '#B6C2D1',
		'demo-accent': '#245AC2',
		'demo-image': createImage('#245AC2')
	},
	dark: {
		'demo-text': '#E5EAF2',
		'demo-surface': '#202938',
		'demo-border': '#64748B',
		'demo-accent': '#93C5FD',
		'demo-image': createImage('#93C5FD')
	}
};

const mode = ref('light');
const original = VcInstance.options.Theme;

watch(mode, value => VcInstance.configure({ Theme: { variables: VARIABLES[value] } }), { immediate: true });

onBeforeUnmount(() => VcInstance.configure({ Theme: original }));
</script>

<style scoped lang="scss">
.theme-js-variables {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
	padding: 16px;

	&__card {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 16px;
		border: 1px solid;
		border-radius: 8px;
	}
}
</style>
