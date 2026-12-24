<!-- 内嵌侧栏：菜单原地展开，收起后只剩图标；窄于 breakpoint 时自动收起；底部固定用户入口 -->
<template>
	<Layout fullscreen>
		<LayoutSidebar v-model:collapsed="collapsed" :breakpoint="1000" collapsible>
			<template #header="{ collapsed: isCollapsed }">
				<div class="layout-example__logo">
					<i /><b v-show="!isCollapsed">管理后台</b>
				</div>
			</template>
			<Menu v-model="value" v-model:expanded-values="expanded" :data="menus" :flush="flush" />
			<template #footer="{ collapsed: isCollapsed }">
				<User card :collapsed="isCollapsed" />
			</template>
		</LayoutSidebar>
		<Layout>
			<LayoutHeader>
				<Breadcrumb :data="path" />
				<Actions v-model:flush="flush" :user="false" />
			</LayoutHeader>
			<LayoutContent>
				<Page :title="path.at(-1).label" />
			</LayoutContent>
		</Layout>
	</Layout>
</template>
<script setup>
import { computed, ref } from 'vue';
import { Breadcrumb } from '../../breadcrumb';
import { Menu } from '../../menu';
import { Layout, LayoutContent, LayoutHeader, LayoutSidebar } from '..';
import { getPath, menus } from './data';
import Actions from './shared/actions.vue';
import Page from './shared/page.vue';
import User from './shared/user.vue';

const collapsed = ref(false);
const flush = ref(false);
const value = ref('service-list');
const expanded = ref(['order', 'service']);
const path = computed(() => getPath(value.value).map(({ label, icon }) => ({ label, icon })));
</script>
<style scoped>
.layout-example__logo {
	display: flex;
	font-size: 14px;
	align-items: center;

	/* 与菜单文字对齐：左侧 12 + 24 + 8 = 菜单的 8 + 8 + 16 + 12 */
	gap: 8px;
}

.layout-example__logo i {
	width: 24px;
	height: 24px;
	background: linear-gradient(135deg, var(--vc-color-primary-light), var(--vc-color-primary));
	border-radius: 6px;
	flex: none;
}
</style>
