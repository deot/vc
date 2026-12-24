<template>
	<Breadcrumb :data="data" :max="4" />
</template>
<script setup>
import { Breadcrumb } from '@deot/vc';

defineProps({ mobile: Boolean, overlayGeneration: Number });

const data = [
	{ label: '首页', icon: 'grid', to: () => {} },
	{ label: '收起', to: () => {} },
	{ label: '收起', to: () => {} },
	{ label: '禁用', to: () => {}, disabled: true },
	{ label: '可点', to: () => {} },
	{ label: '当前页' }
];
</script>
