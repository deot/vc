<template>
	<div class="theme-css-variables" :data-vc-theme="mode">
		<div class="theme-css-variables__toolbar">
			<RadioGroup v-model="mode" type="button" size="small">
				<RadioButton label="light">亮色</RadioButton>
				<RadioButton label="dark">暗色</RadioButton>
			</RadioGroup>
			<ThemeText color="demo-text">切换外层容器的 data-vc-theme，组件不重新渲染</ThemeText>
		</div>
		<ThemeView
			class="theme-css-variables__card has-bar"
			background-color="demo-surface"
			border-color="demo-border"
			:pseudo="{
				'before': { background: 'demo-accent' },
				':hover > span': { color: 'demo-accent' }
			}"
		>
			<ThemeText color="demo-text">自定义变量：由业务声明亮暗两套值；顶部色条为伪元素，悬停时文字变为强调色</ThemeText>
		</ThemeView>
		<Theme
			tag="section"
			class="theme-css-variables__card"
			color="vc-foreground-color"
			background-color="vc-background-color-primary-light"
			border-color="vc-color-primary"
		>
			组件库的变量：加上 vc- 前缀，亮暗值由组件库提供
		</Theme>
	</div>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { Theme, ThemeText, ThemeView } from '..';
import { RadioButton, RadioGroup } from '../../radio';

const mode = ref('light');
</script>

<style scoped lang="scss">
.theme-css-variables {
	--demo-text: #243247;
	--demo-surface: #F5F7FA;
	--demo-border: #B6C2D1;
	--demo-accent: #245AC2;

	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 16px;
	background: var(--demo-surface);

	&[data-vc-theme="dark"] {
		--demo-text: #E5EAF2;
		--demo-surface: #202938;
		--demo-border: #64748B;
		--demo-accent: #93C5FD;
	}

	&__toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}

	&__card {
		padding: 16px;
		border: 1px solid;
		border-radius: 8px;
	}

	&__card.has-bar::before {
		display: block;
		width: 32px;
		height: 4px;
		margin-bottom: 12px;
		border-radius: 2px;
		content: '';
	}
}
</style>
