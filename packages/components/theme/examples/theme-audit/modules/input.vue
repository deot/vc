<template>
	<div class="audit-stack">
		<div v-for="(item, index) in states" :key="index" class="audit-sample" :data-state="item.label">
			<div class="audit-sample__label">{{ item.label }}</div>
			<component :is="mobile ? MInput : Input"
				v-model="item.value" :disabled="index === 2 || index === 3" :readonly="index === 4"
				placeholder="点击观察 focus" clearable :maxlength="80" :rows="3" />
		</div>
		<div class="audit-sample" data-state="前后缀 · 搜索 · 数字">
			<div class="audit-sample__label">前后缀 · 搜索 · 数字</div>
			<div class="audit-stack">
				<component :is="mobile ? MInput : Input" v-model="prefix">
					<template #prepend><span class="audit-input__addon">https://</span></template>
					<template #append><span class="audit-input__addon">.com</span></template>
				</component>
				<component :is="mobile ? MInputSearch : InputSearch" v-model="search" placeholder="搜索" />
				<div class="audit-row">
					<component :is="mobile ? MInputNumber : InputNumber" v-model="number" />
					<component :is="mobile ? MInputNumber : InputNumber" v-model="disabledNumber" disabled />
				</div>
			</div>
		</div>
		<div class="audit-sample" data-state="验证码">
			<div class="audit-sample__label">验证码 · 描边 / 浅灰底 / 出错 / 禁用</div>
			<div class="audit-stack">
				<component :is="mobile ? MInputCode : InputCode" v-model="code" placeholder="0" />
				<component :is="mobile ? MInputCode : InputCode" v-model="code" theme="fill" type="password" />
				<component :is="mobile ? MInputCode : InputCode" v-model="code" error />
				<component :is="mobile ? MInputCode : InputCode" v-model="code" disabled />
			</div>
		</div>
		<div class="audit-sample" data-state="标签输入">
			<div class="audit-sample__label">标签输入 · 可拖拽 / 折叠 / 禁用</div>
			<div class="audit-stack">
				<component :is="mobile ? MInputTag : InputTag" v-model="tags" draggable clearable />
				<component :is="mobile ? MInputTag : InputTag" v-model="tags" v-bind="mobile ? {} : { maxTags: 1 }" />
				<component :is="mobile ? MInputTag : InputTag" v-model="tags" disabled />
			</div>
		</div>
		<p class="audit-hint">普通输入框可点击或 Tab 聚焦；禁用项不可交互。</p>
	</div>
</template>
<script setup>
import { reactive, ref } from 'vue';
import {
	Input, InputCode, InputNumber, InputSearch, InputTag,
	MInput, MInputCode, MInputNumber, MInputSearch, MInputTag
} from '@deot/vc';

defineProps({ mobile: Boolean, overlayGeneration: Number });
const states = reactive(['空值', '有值', '禁用空值', '禁用有值', '只读'].map((label, index) => ({
	label, value: index === 0 || index === 2 ? '' : '主题参数实时生效'
})));
const prefix = ref('example');
const search = ref('');
const code = ref('123');
const tags = ref(['标签一', '标签二', '标签三']);
const number = ref(4);
const disabledNumber = ref(4);
</script>
<style scoped>
.audit-input__addon {
	padding: 0 8px;
}
</style>
