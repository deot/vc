<template>
	<div class="vc-input-tag-demo">
		<div class="vc-input-tag-demo__controls">
			<Select
				v-for="(list, key) in CONTROLS"
				:key="key"
				v-model="controls[key]"
				:data="toData(list)"
				:label="key"
				style="width: 200px;"
			/>
		</div>

		<h3>受上方选项控制：回车、逗号、失焦时添加，可粘贴多行、拖拽排序</h3>
		<InputTag v-model="value" v-bind="controls" clearable placeholder="输入后按回车" />
		<p>值：{{ value }}</p>

		<h3>值为字符串，以 | 连接</h3>
		<InputTag v-model="text" separator="|" />
		<p>值：{{ text }}</p>

		<h3>添加前处理：只收字母与数字，转为大写</h3>
		<InputTag v-model="upper" :before-add="handleBeforeAdd" placeholder="a1,b2,?" />

		<h3>异步校验：500ms 后返回，x 开头的不通过</h3>
		<InputTag v-model="remote" :before-add="handleRemoteAdd" />

		<h3>标签样式、前后插槽</h3>
		<InputTag v-model="styled" :tag-options="({ value: v }) => ({ color: v.length > 2 ? 'success' : 'warning' })">
			<template #prepend>
				<span class="vc-input-tag-demo__addon">标签</span>
			</template>
			<template #append>
				<span class="vc-input-tag-demo__addon">{{ styled.length }} 个</span>
			</template>
		</InputTag>

		<h3>禁用、只读、只读文字</h3>
		<div class="vc-input-tag-demo__stack">
			<InputTag :model-value="['选项一', '选项二']" disabled />
			<InputTag :model-value="[]" disabled placeholder="禁用" />
			<InputTag :model-value="['选项一', '选项二']" readonly />
			<InputTag :model-value="['选项一', '选项二']" plaintext />
		</div>

		<h3>表单中</h3>
		<Form ref="form" :model="model" :rules="rules" :label-width="80">
			<FormItem label="标签" prop="tags">
				<InputTag v-model="model.tags" />
			</FormItem>
			<FormItem>
				<Button type="primary" @click="handleSubmit">
					提交
				</Button>
			</FormItem>
		</Form>
		<p>{{ status }}</p>
	</div>
</template>
<script setup>
import { reactive, ref } from 'vue';
import { InputTag } from '..';
import { Button } from '../../button';
import { Form, FormItem } from '../../form';
import { Select } from '../../select';

const CONTROLS = {
	maxTagLines: [0, 1, 2],
	max: [0, 1, 5],
	draggable: [true, false],
	addOnBlur: [true, false]
};
const toData = list => list.map(v => ({ value: v, label: String(v) }));
const controls = reactive({ maxTagLines: 0, max: 0, draggable: true, addOnBlur: true });

const value = ref(['选项一', '选项二', '一个比较长的选项']);
const text = ref('a|b');
const upper = ref([]);
const remote = ref([]);
const styled = ref(['ab', 'abcd']);

const handleBeforeAdd = ({ value: v }) => /^[a-z\d]+$/i.test(v) && v.toUpperCase();
const handleRemoteAdd = ({ value: v }) => new Promise((resolve) => {
	setTimeout(() => resolve(!v.startsWith('x')), 500);
});

const form = ref();
const status = ref('未提交');
const model = reactive({ tags: [] });
const rules = { tags: [{ required: true, trigger: 'change', message: '至少一个标签' }] };
const handleSubmit = async () => {
	try {
		await form.value.validate();
		status.value = `已提交：${model.tags.join('、')}`;
	} catch {
		status.value = '校验未通过';
	}
};
</script>
<style>
.vc-input-tag-demo {
	max-width: 480px;
	padding: 16px;
}

.vc-input-tag-demo__controls {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.vc-input-tag-demo__stack {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.vc-input-tag-demo__addon {
	padding: 0 8px;
}
</style>
