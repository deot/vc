<!-- 按下反馈：加深并缩到 0.97，占位不变，周边元素不动；长按确认：按满时长才触发 click -->
<template>
	<div class="button-feedback">
		<div class="button-feedback__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>

		<h3>按下（可用 Tab 查看聚焦轮廓）</h3>
		<div v-for="style in STYLES" :key="style.label" class="button-feedback__row">
			<code>{{ style.label }}</code>
			<Button v-for="type in TYPES" :key="type" :type="type" :size="controls.size" v-bind="style.props">
				{{ type }}
			</Button>
		</div>
		<Button :size="controls.size" long>
			long：只加深，不缩放
		</Button>

		<h3>长按确认</h3>
		<div class="button-feedback__row">
			<code>触发 {{ count }} 次</code>
			<Button
				v-for="type in TYPES"
				:key="type"
				:type="type"
				:size="controls.size"
				:hold="controls.hold"
				@click="count++"
			>
				按住 {{ type }}
			</Button>
			<Button type="error" :size="controls.size" :hold="controls.hold" @click="handleHoldAsync">
				按满后加载
			</Button>
		</div>

		<h3>加载中（再次点击不触发）</h3>
		<div class="button-feedback__row">
			<code>触发 {{ asyncCount }} 次</code>
			<Button type="primary" :size="controls.size" :wait="0" @click="handleAsync">
				返回 Promise
			</Button>
			<Button type="primary" :size="controls.size" :wait="0" :loading="controls.loading" @click="asyncCount++">
				loading 属性
			</Button>
		</div>
	</div>
</template>
<script setup>
import { reactive, ref } from 'vue';
import { Button } from '..';
import { Select } from '../../select';

const TYPES = ['default', 'primary', 'text', 'success', 'error', 'warning'];
const STYLES = [
	{ label: '填充', props: {} },
	{ label: 'solid', props: { solid: true } },
	{ label: 'dashed', props: { dashed: true } },
	{ label: 'disabled', props: { disabled: true } }
];

const toData = values => values.map(value => ({ value, label: String(value) }));
const CONTROLS = [
	{ key: 'size', label: 'size', data: toData(['mini', 'small', 'medium', 'large']) },
	{ key: 'hold', label: 'hold（毫秒）', data: toData([500, 1000, 1500, 3000]) },
	{ key: 'loading', label: 'loading', data: toData([true, false]) }
];
const controls = reactive({ size: 'medium', hold: 1500, loading: true });

const count = ref(0);
const asyncCount = ref(0);
const load = () => new Promise(resolve => setTimeout(resolve, 2000));
const handleHoldAsync = () => {
	count.value++;
	return load();
};
const handleAsync = () => {
	asyncCount.value++;
	return load();
};
</script>

<style lang="scss">
.button-feedback {
	padding: 20px;

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;

		.vc-select {
			width: 240px;
		}
	}

	&__row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		margin-bottom: 12px;
		gap: 12px;

		> code {
			width: 80px;
			font-size: 12px;
		}
	}
}
</style>
