<!-- 顶部横向：放不下的一级菜单收进“更多” -->
<template>
	<Layout fullscreen>
		<LayoutHeader>
			<b>管理后台</b>
			<Menu v-model="value" :data="menus" :flush="flush" type="horizontal" />
			<Actions v-model:flush="flush" />
		</LayoutHeader>
		<LayoutContent>
			<Page :title="getPath(value).at(-1).label" />
		</LayoutContent>
		<LayoutFooter class="layout-horizontal__footer">
			示例页脚
		</LayoutFooter>
	</Layout>
</template>
<script setup>
import { ref } from 'vue';
import { Menu } from '../../menu';
import { Layout, LayoutContent, LayoutFooter, LayoutHeader } from '..';
import { getPath, menus } from './data';
import Actions from './shared/actions.vue';
import Page from './shared/page.vue';

const value = ref('goods-list');
const flush = ref(false);
</script>
<style scoped>
.layout-horizontal__footer {
	font-size: 12px;
	color: var(--vc-color-neutral-deep);
	justify-content: center;
}
</style>
