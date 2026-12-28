<template>
	<div class="audit-stack">
		<div class="audit-sample" data-state="右侧确定">
			<div class="audit-sample__label">右侧确定</div>
			<MVirtualKeyboardView v-model="value" confirm="right" :extra-keys="['.']" />
		</div>
		<div class="audit-sample" data-state="顶部确定 · 禁用">
			<div class="audit-sample__label">顶部确定 · 禁用</div>
			<MVirtualKeyboardView v-model="value" confirm="top" title="标题" ok-disabled :side-keys="['+', '-', '×', '÷']" />
		</div>
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { MVirtualKeyboardView } from '@deot/vc';

defineProps({ mobile: Boolean, overlayGeneration: Number });

const value = ref('');
</script>
