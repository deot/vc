<template>
	<div class="m-tag-demo">
		<template v-for="type in types" :key="type">
			<h3>{{ type }}</h3>
			<div class="m-tag-demo__row">
				<MTag v-for="color in colors" :key="color" :type="type" :color="color">
					{{ color }}
				</MTag>
			</div>
		</template>

		<h3>closable</h3>
		<div class="m-tag-demo__row">
			<MTag
				v-for="item in tags"
				:key="item"
				:value="item"
				type="border"
				color="primary"
				closable
				@close="handleClose"
			>
				{{ item }}
			</MTag>
			<MTag type="dot" color="success" closable>
				dot
			</MTag>
			<MTag color="warning" closable>
				default
			</MTag>
		</div>

		<h3>checkable</h3>
		<div class="m-tag-demo__row">
			<MTag
				v-for="(color, index) in colors.slice(1)"
				:key="color"
				:checked="index % 2 === 0"
				:color="color"
				checkable
			>
				选项 {{ index + 1 }}
			</MTag>
		</div>

		<h3>size</h3>
		<div class="m-tag-demo__row">
			<MTag v-for="size in ['mini', 'small', 'medium', 'large']" :key="size" :size="size" color="primary" closable>
				标签 {{ size }}
			</MTag>
		</div>

		<h3>按值匹配</h3>
		<div class="m-tag-demo__row">
			<MTag v-for="value in [0, 1, 2]" :key="value" :value="value" :options="options" :label="label" />
		</div>

		<h3>trend</h3>
		<div class="m-tag-demo__row">
			<MTag :trend="0.033" label="+3.3%" />
			<MTag :trend="-0.021" label="-2.1%" />
			<MTag :trend="0" label="0.0%" />
			<MTag :trend="0.033" :color="{ up: 'error', down: 'success' }" label="+3.3%" />
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MTag } from '../index.m';

const types = ['default', 'fill', 'border', 'dot'];
const colors = ['default', 'primary', 'success', 'warning', 'error'];
const options = { warning: [0], success: [1], error: [2] };
const label = { warning: '待处理', success: '已通过', error: '已驳回' };
const tags = ref(['标签一', '标签二', '标签三']);

const handleClose = (e, value) => {
	tags.value = tags.value.filter(item => item !== value);
};
</script>

<style>
.m-tag-demo {
	padding: 16px;
}

.m-tag-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: calc(var(--vc-rem) * 16);
	margin-bottom: 16px;
}
</style>
