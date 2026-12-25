<template>
	<div class="tag-size">
		<div v-for="type in types" :key="type" class="tag-size__row">
			<Tag v-for="size in sizes" :key="size" :type="type" :size="size" color="primary" closable>
				标签 {{ size }}
			</Tag>
		</div>

		<h4>超出可用宽度时省略</h4>
		<div style="width: 160px;">
			<Tag closable color="success">这是一段很长的标签文字，放不下时省略</Tag>
		</div>
	</div>
</template>
<script setup>
import { Tag } from '..';

const types = ['default', 'fill', 'border', 'dot'];
const sizes = ['mini', 'small', 'medium', 'large'];
</script>
<style scoped>
.tag-size {
	padding: 24px;
}

.tag-size__row {
	display: flex;
	gap: 8px;
	align-items: center;
	margin-bottom: 12px;
}
</style>
