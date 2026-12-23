<template>
	<div class="theme-inputs">
		<div class="theme-inputs__toolbar">
			<Button v-for="item in presets" :key="item.label" size="small" @click="values = { ...item.values }">
				{{ item.label }}
			</Button>
		</div>
		<div class="theme-inputs__toolbar">
			<label v-for="item in inputs" :key="item.name" class="theme-inputs__field">
				{{ item.label }}
				<ColorPicker v-model="values[item.name]" clearable />
			</label>
		</div>
		<div class="theme-inputs__areas">
			<section
				v-for="mode in ['light', 'dark']" :key="mode"
				class="theme-inputs__area" :data-vc-theme="mode" :style="variables"
			>
				<div class="theme-inputs__swatches">
					<span v-for="name in names" :key="name" :title="name" :style="{ background: `var(--vc-${name})` }" />
				</div>
				<div class="theme-inputs__content">
					<Button type="primary">主要</Button>
					<Button type="success">成功</Button>
					<Button type="warning">警告</Button>
					<Button type="error">错误</Button>
					<Button>默认</Button>
				</div>
				<div class="theme-inputs__content">
					<Input v-model="text" style="width: 120px;" />
					<Input model-value="禁用" disabled style="width: 120px;" />
					<Checkbox v-model="checked">选中</Checkbox>
					<Switch v-model="checked" />
				</div>
				<Alert type="error" title="错误提示" />
				<Tabs v-model="tab" type="card">
					<TabsPane label="标签一" value="1">内容一</TabsPane>
					<TabsPane label="标签二" value="2">内容二</TabsPane>
				</Tabs>
				<Pagination :count="30" :show-sizer="false" />
			</section>
		</div>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
	Alert, Button, Checkbox, ColorPicker, Input, Pagination, Switch, Tabs, TabsPane
} from '../../index';

const inputs = [
	{ name: 'primary', label: '主色' },
	{ name: 'success', label: '成功色' },
	{ name: 'warning', label: '警告色' },
	{ name: 'error', label: '错误色' },
	{ name: 'black', label: '暗色底色' }
];
const presets: { label: string; values: Record<string, string> }[] = [
	{ label: '默认', values: {} },
	{ label: '绿色', values: { primary: '#12A150', black: '#071410' } },
	{ label: '紫色', values: { primary: '#7A5AF8', black: '#080216' } },
	{ label: '橙色', values: { primary: '#F2711C', error: '#D92D20', black: '#17110D' } }
];
// 由输入派生的部分变量
const names = [
	'color-primary', 'color-primary-light', 'background-color-primary-light',
	'color-success', 'color-warning', 'color-error',
	'background-color', 'background-color-light', 'color-disabled', 'border-color', 'color-neutral'
];

const values = ref({ ...presets[1].values });
const text = ref('文本');
const checked = ref(true);
const tab = ref('1');

// 没有设置的不输出，使用默认配色
const variables = computed(() => Object.fromEntries(
	Object.entries(values.value).filter(([, value]) => value).map(([name, value]) => [`--vc-theme-${name}`, value])
));
</script>

<style scoped lang="scss">
.theme-inputs {
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 16px;
}

.theme-inputs__toolbar,
.theme-inputs__content {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 12px;
}

.theme-inputs__field {
	display: flex;
	align-items: center;
	gap: 8px;
}

.theme-inputs__areas {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
	gap: 16px;
}

.theme-inputs__area {
	display: flex;
	flex-direction: column;
	gap: 16px;
	min-width: 0;
	padding: 16px;
	color: var(--vc-foreground-color);
	background: var(--vc-background-color-lightest);
	border: 1px solid var(--vc-border-color);
	border-radius: 8px;
}

.theme-inputs__swatches {
	display: flex;
	gap: 4px;
}

.theme-inputs__swatches > span {
	flex: 1;
	height: 24px;
	border: 1px solid var(--vc-border-color);
	border-radius: 4px;
}
</style>
