<template>
	<div class="m-menu-example">
		<p>贴边（flush），当前：{{ value }}</p>
		<MMenu v-model="value" :data="data" flush />
		<p>分组标题（collapsible 为 false）</p>
		<MMenu v-model="value" :data="groups" :collapsible="false" />
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { MMenu } from '../index.m';
import { createData, createGroups } from './data';

const value = ref('service-list');
const data = createData();
const groups = createGroups();
</script>
<style>
.m-menu-example {
	min-height: 100vh;
	background: var(--vc-background-color-lightest);
}

.m-menu-example p {
	padding: 12px 16px;
	margin: 0;
	color: var(--vc-color-dark-lightest);
}
</style>
