<template>
	<div class="size-demo">
		<p class="size-demo__tip">
			cover 铺满视口、四周保留边距；full 铺满视口，没有边距、圆角和阴影，也不可拖动。
			width、height 仍可单独覆盖。边距由 --vc-modal-margin 控制，对 full 以外的尺寸生效。
		</p>
		<div class="size-demo__options">
			<span>size</span>
			<Select v-model="size" :data="sizeOptions" style="width: 120px;" />
			<span>width</span>
			<Select v-model="width" :data="widthOptions" style="width: 120px;" />
			<span>height</span>
			<Select v-model="height" :data="heightOptions" style="width: 120px;" />
			<span>边距</span>
			<Select v-model="margin" :data="marginOptions" style="width: 120px;" />
			<span>行数</span>
			<Select v-model="rows" :data="rowOptions" style="width: 120px;" />
			<span>border</span>
			<Select v-model="border" :data="switchOptions" style="width: 100px;" />
			<span>draggable</span>
			<Select v-model="draggable" :data="switchOptions" style="width: 100px;" />
		</div>
		<Button type="primary" @click="isVisible = true">
			打开
		</Button>

		<Modal
			:key="`${size}-${draggable}`"
			v-model="isVisible"
			title="标题"
			:size="size"
			:width="width || undefined"
			:height="height || undefined"
			:border="border === 'on'"
			:draggable="draggable === 'on'"
			:wrapper-style="margin === 'default' ? undefined : { '--vc-modal-margin': margin }"
		>
			<div v-for="i in rows" :key="i">
				第 {{ i }} 行内容
			</div>
		</Modal>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Modal } from '..';
import { Button } from '../../button';
import { Select } from '../../select';

const isVisible = ref(false);
const size = ref('cover');
const sizeOptions = ['small', 'medium', 'large', 'cover', 'full'].map(value => ({ value, label: value }));
const width = ref(0);
const widthOptions = [{ value: 0, label: '不传' }, { value: 900, label: '900' }];
const height = ref(0);
const heightOptions = [{ value: 0, label: '不传' }, { value: 'auto', label: 'auto' }, { value: 400, label: '400' }];
const margin = ref('default');
const marginOptions = [{ value: 'default', label: '默认' }, { value: '10px', label: '10px' }, { value: '80px', label: '80px' }];
const rows = ref(2);
const rowOptions = [2, 10, 80].map(value => ({ value, label: `${value} 行` }));
const switchOptions = [{ value: 'off', label: '关' }, { value: 'on', label: '开' }];
const border = ref('off');
const draggable = ref('off');
</script>

<style lang="scss">
.size-demo {
	padding: 40px;

	&__tip {
		color: #666;
	}

	&__options {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		margin-bottom: 24px;
	}
}
</style>
