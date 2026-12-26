<template>
	<Layout class="audit-shell">
		<LayoutSidebar collapsed collapsible resizable>
			<Menu model-value="home" :data="menus" />
		</LayoutSidebar>
		<Layout>
			<LayoutHeader>
				<LayoutTabs v-model="value" :data="tabs" />
			</LayoutHeader>
			<LayoutContent>
				<div class="audit-shell__cell">内容</div>
			</LayoutContent>
			<LayoutFooter>页脚</LayoutFooter>
		</Layout>
	</Layout>
</template>
<script setup>
import { ref } from 'vue';
import { Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutSidebar, LayoutTabs, Menu } from '@deot/vc';

defineProps({ mobile: Boolean, overlayGeneration: Number });

const value = ref(2);
const menus = [
	{ value: 'home', label: '首页', icon: 'grid' },
	{ value: 'order', label: '订单', icon: 'list' }
];
const tabs = [
	{ value: 1, label: '不可关闭', closable: false },
	{ value: 2, label: '选中' },
	{ value: 3, label: '默认' },
	{ value: 4, label: '禁用', disabled: true }
];
</script>
<style scoped>
.audit-shell {
	height: 220px;
	border: 1px solid var(--vc-color-neutral-light);
}

.audit-shell__cell {
	padding: 8px;
	color: var(--vc-color-dark-light);
}
</style>
