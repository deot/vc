<template>
	<div class="vcm-input-tag-demo">
		<h3>回车、逗号、失焦时添加；长按标签可拖动排序</h3>
		<MInputTag v-model="value" draggable clearable placeholder="输入后按完成" />
		<p>值：{{ value }}</p>

		<h3>最多 3 个</h3>
		<MInputTag v-model="limited" :max="3" />

		<h3>异步校验：500ms 后返回，x 开头的不通过</h3>
		<MInputTag v-model="remote" :before-add="handleRemoteAdd" placeholder="请输入" />

		<h3>标签样式、前后插槽</h3>
		<MInputTag v-model="styled" :tag-options="({ value: v }) => ({ color: v.length > 2 ? 'success' : 'warning' })">
			<template #prepend>
				标签
			</template>
			<template #append>
				{{ styled.length }} 个
			</template>
		</MInputTag>

		<h3>禁用、只读</h3>
		<MInputTag :model-value="['选项一', '选项二']" disabled />
		<MInputTag :model-value="['选项一', '选项二']" readonly />

		<h3>表单中</h3>
		<MForm :model="model" :label-width="160" border>
			<MFormItem label="名称">
				<MInput v-model="model.name" placeholder="请输入" />
			</MFormItem>
			<MFormItem label="标签">
				<MInputTag v-model="model.tags" placeholder="请输入" />
			</MFormItem>
			<MFormItem label="空值">
				<MInputTag v-model="model.empty" placeholder="请输入" />
			</MFormItem>
		</MForm>
	</div>
</template>
<script setup>
import { reactive, ref } from 'vue';
import { MInput, MInputTag } from '../index.m';
import { MForm, MFormItem } from '../../form/index.m';

const value = ref(['选项一', '选项二', '一个比较长的选项']);
const limited = ref(['选项一', '选项二']);
const remote = ref([]);
const styled = ref(['ab', 'abcd']);
const model = reactive({ name: '名称', tags: ['选项一'], empty: [] });

const handleRemoteAdd = ({ value: v }) => new Promise((resolve) => {
	setTimeout(() => resolve(!v.startsWith('x')), 500);
});
</script>

<style lang="scss">
.vcm-input-tag-demo {
	padding-bottom: calc(var(--vc-rem) * 600);

	h3,
	p {
		padding: 0 calc(var(--vc-rem) * 32);
		margin: calc(var(--vc-rem) * 32) 0 calc(var(--vc-rem) * 16);
		font-size: calc(var(--vc-rem) * 28);
		font-weight: 500;
	}
}
</style>
