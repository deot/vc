<template>
	<div class="audit-stack">
		<div v-for="type in types" :key="type" class="audit-sample" :data-state="type">
			<div class="audit-sample__label">{{ type }}</div>
			<Result :type="type" size="small" :title="titles[type]" description="圆底、图形、标题与说明文字" />
		</div>
	</div>
</template>
<script setup>
import { Result } from '@deot/vc';

defineProps({ mobile: Boolean, overlayGeneration: Number });
// 其余类型取语言包的默认标题
const titles = { info: '普通信息', success: '操作成功', warning: '需要注意', error: '操作失败' };
const types = ['info', 'success', 'warning', 'error', 'empty', '403', '404', '500'];
</script>
