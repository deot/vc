<!-- 图标侧栏 + 二级导航：顶栏第一行为标签页（右键菜单）与用户操作，第二行为面包屑；外观由 --vc-layout-*、--vc-menu-* 变量改为卡片式 -->
<template>
	<Layout class="layout-rail" fullscreen>
		<LayoutSidebar :width="48" class="layout-rail__side">
			<!-- 点一级打开它的第一个页面，悬停弹出全部下级 -->
			<Menu :data="rail" :model-value="value" type="popover" collapsed />
		</LayoutSidebar>
		<LayoutSidebar v-if="children.length" :width="160">
			<template #header>
				<b class="layout-rail__title">{{ path[0].label }}</b>
			</template>
			<Menu :data="children" :model-value="value" :collapsible="false" :flush="flush" @change="open" />
		</LayoutSidebar>
		<Layout>
			<LayoutHeader class="layout-rail__header">
				<LayoutTabs
					ref="tabsRef"
					:data="tabs"
					:model-value="value"
					@change="open"
					@close="handleClose"
					@item-contextmenu="handleContextmenu"
				/>
				<Actions v-model:flush="flush" />
			</LayoutHeader>
			<LayoutHeader tag="div" class="layout-rail__path">
				<Breadcrumb :data="path" />
			</LayoutHeader>
			<LayoutContent>
				<Page :key="refreshes" class="layout-rail__page" :title="path.at(-1).label" />
			</LayoutContent>
		</Layout>
	</Layout>
</template>
<script setup>
import { computed, ref } from 'vue';
import { Breadcrumb } from '../../breadcrumb';
import { Dropdown } from '../../dropdown';
import { Menu } from '../../menu';
import { Layout, LayoutContent, LayoutHeader, LayoutSidebar, LayoutTabs } from '..';
import { getPath, menus } from './data';
import Actions from './shared/actions.vue';
import Page from './shared/page.vue';

const value = ref('goods-list');
const flush = ref(false);
const refreshes = ref(0);
const tabs = ref(['overview', 'order-list', 'goods-list', 'goods-brand'].map((it) => {
	return { value: it, label: getPath(it).at(-1).label, closable: it !== 'overview' };
}));

const open = (next) => {
	if (next === undefined) return;
	value.value = next;
	if (tabs.value.some(it => it.value === next)) return;
	tabs.value = [...tabs.value, { value: next, label: getPath(next).at(-1).label }];
};

const getFirst = item => (item.children ? getFirst(item.children[0]) : item.value);
const rail = menus.map(item => ({ ...item, to: () => open(getFirst(item)) }));
const path = computed(() => getPath(value.value).map((item, index) => {
	return { ...item, children: undefined, to: index ? undefined : () => open(getFirst(item)) };
}));
const children = computed(() => getPath(value.value)[0]?.children || []);

const tabsRef = ref();
const handleClose = ({ items, value: next }) => {
	tabs.value = tabs.value.filter(it => !items.some(item => item.value === it.value));
	value.value = next;
};
const handleContextmenu = ({ item, event }) => {
	Dropdown.open({
		event,
		data: [
			{ value: 'refresh', label: '刷新', icon: 'refresh' },
			{ value: 'closeOthers', label: '关闭其他', icon: 'close', divided: true },
			{ value: 'closeRight', label: '关闭右侧', icon: 'right', disabled: tabs.value.at(-1).value === item.value }
		],
		onClick: ({ value: action }) => {
			action === 'refresh' ? (refreshes.value += 1) : tabsRef.value[action](item.value);
		}
	});
};
</script>
<style scoped>
/* 卡片式外观：图标侧栏直接放在页面底色上，其余分区为圆角卡片，不要分割线 */
.layout-rail {
	--vc-layout-gap: 8px;
	--vc-layout-radius: 10px;
	--vc-layout-divider-color: transparent;

	padding: 8px;
}

.layout-rail__side {
	--vc-layout-sidebar-background: transparent;
	--vc-menu-item-active-background: var(--vc-background-color-lightest);

	/* 选中的白色块已足够，选中线留给旁边的二级菜单 */
	--vc-menu-line-size: 0px;
}

.layout-rail__title {
	padding-left: 4px;

	/* 与菜单文字对齐 */
	font-size: 14px;
}

/* 两行同高；标签页高 32，四周各留 8 */
.layout-rail__header,
.layout-rail__path {
	--vc-layout-header-height: 48px;
}

.layout-rail__header {
	--vc-layout-header-padding: 0 16px 0 8px;
}

/* 内容卡片与上方的顶栏对齐 */
.layout-rail__page {
	--vc-card-radius: 10px;

	padding: 0;
	gap: 8px;
}
</style>
