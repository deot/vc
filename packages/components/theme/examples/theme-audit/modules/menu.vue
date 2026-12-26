<template>
	<MMenu v-if="mobile" v-model="value" :data="data" default-expand-all />
	<div v-else class="audit-stack">
		<Menu v-model="value" :data="data" default-expand-all />
		<Menu v-model="value" :data="data" type="horizontal" />
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { Menu, MMenu } from '@deot/vc';

defineProps({ mobile: Boolean, overlayGeneration: Number });

const value = ref('list');
const data = [
	{ value: 'home', label: '首页', icon: 'grid', badge: 8 },
	{ value: 'order', label: '订单', icon: 'list', children: [{ value: 'list', label: '全部' }, { value: 'export', label: '导出' }] },
	{ value: 'setting', label: '禁用', icon: 'setting', disabled: true, divider: true }
];
</script>
