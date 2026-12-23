<template>
	<MList border>
		<MSwipeAction
			v-model="open"
			:left-actions="[{ content: '已读', type: 'primary' }]"
			:right-actions="[{ content: '置顶' }, { content: '删除', type: 'error' }]"
		>
			<MListItem label="滑动操作" extra="向左或向右滑动" :arrow="false" />
		</MSwipeAction>
	</MList>
</template>
<script setup>
import { ref } from 'vue';
import { MList, MListItem, MSwipeAction } from '@deot/vc';

defineProps({ mobile: Boolean, overlayGeneration: Number });

const open = ref('right');
</script>
