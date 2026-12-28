<template>
	<div class="vc-input-code-demo">
		<div class="vc-input-code-demo__controls">
			<Select
				v-for="control in CONTROLS"
				:key="control.key"
				v-model="controls[control.key]"
				:data="control.data"
				:label="control.label"
				style="width: 200px;"
			/>
		</div>

		<h3>受上方选项控制：填满时与 {{ answer }} 比较，不一致时显示错误态</h3>
		<InputCode
			v-model="value"
			v-bind="binds"
			:error="error"
			@change="handleChange"
			@complete="handleComplete"
		/>
		<p>值：{{ value || '（空）' }}；{{ status }}</p>

		<h3>尺寸</h3>
		<div class="vc-input-code-demo__stack">
			<InputCode v-for="size in ['small', 'medium', 'large']" :key="size" v-model="sized" :size="size" />
		</div>

		<h3>分组、圆点、占位</h3>
		<div class="vc-input-code-demo__stack">
			<InputCode v-model="grouped">
				<template #separator="{ index }">
					<span v-if="index === 2">-</span>
				</template>
			</InputCode>
			<InputCode v-model="password" type="password" />
			<InputCode v-model="placeholder" placeholder="0" />
		</div>

		<h3>按位置限制：首位为字母，其余为数字；输入后转为大写</h3>
		<InputCode
			:model-value="invite"
			:maxlength="4"
			:pattern="pattern"
			@update:model-value="v => (invite = v.toUpperCase())"
		/>

		<h3>禁用、只读、出错</h3>
		<div class="vc-input-code-demo__stack">
			<InputCode model-value="123" disabled />
			<InputCode model-value="123456" readonly />
			<InputCode model-value="123" error />
		</div>

		<h3>容器过窄时格子变窄</h3>
		<div class="vc-input-code-demo__narrow">
			<InputCode v-model="sized" size="large" />
		</div>

		<h3>表单中</h3>
		<Form ref="form" :model="model" :rules="rules" :label-width="80">
			<FormItem label="验证码" prop="code">
				<InputCode v-model="model.code" />
			</FormItem>
			<FormItem>
				<Button type="primary" @click="handleSubmit">
					提交
				</Button>
			</FormItem>
		</Form>
	</div>
</template>
<script setup>
import { computed, reactive, ref } from 'vue';
import { InputCode } from '..';
import { Button } from '../../button';
import { Form, FormItem } from '../../form';
import { Select } from '../../select';

const CONTROLS = [
	{ key: 'theme', label: 'theme', data: ['border', 'fill'].map(value => ({ value, label: value })) },
	{ key: 'maxlength', label: 'maxlength', data: [4, 6, 8].map(value => ({ value, label: String(value) })) },
	{
		key: 'pattern',
		label: 'pattern',
		data: [
			{ value: 'number', label: '数字' },
			{ value: 'any', label: '字母与数字' }
		]
	}
];
const PATTERNS = { number: /\d/, any: /[a-z\d]/i };

const controls = reactive({ theme: 'border', maxlength: 6, pattern: 'number' });
const binds = computed(() => ({
	theme: controls.theme,
	maxlength: controls.maxlength,
	pattern: PATTERNS[controls.pattern]
}));
const answer = computed(() => '12345678'.slice(0, controls.maxlength));

const value = ref('');
const error = ref(false);
const status = ref('等待输入');
const handleChange = () => {
	error.value = false;
	status.value = '等待输入';
};
const handleComplete = (v) => {
	error.value = v !== answer.value;
	status.value = error.value ? '不一致' : '一致';
};

const sized = ref('1234');
const grouped = ref('');
const password = ref('123');
const placeholder = ref('');
const invite = ref('');
const pattern = ({ value: char, index }) => (index ? /\d/ : /[a-z]/i).test(char);

const form = ref();
const model = reactive({ code: '' });
const rules = {
	code: [{ validate: v => v.length === 6 || '请输入 6 位验证码', trigger: 'change' }]
};
const handleSubmit = async () => {
	try {
		await form.value.validate({ scroll: false });
	} catch {
		// 错误信息由 FormItem 显示
	}
};
</script>

<style lang="scss">
.vc-input-code-demo {
	margin: 40px;

	h3 {
		margin: 32px 0 12px;
		font-size: 14px;
		font-weight: 500;
	}

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
	}

	&__stack {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 16px;
	}

	&__narrow {
		width: 180px;
	}
}
</style>
