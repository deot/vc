<!-- 侧栏里的子页面：主菜单与设置左右滑动切换，由两个 Menu 与 TransitionSlide 组合；各自保留展开与滚动状态 -->
<template>
	<Layout type="inset" fullscreen>
		<LayoutSidebar collapsible resizable shortcut="mod+b" :scrollable="false">
			<template #header="{ collapsed }">
				<b v-if="!collapsed" class="layout-pages__title">管理后台</b>
			</template>
			<div ref="panels" class="layout-pages">
				<!-- 每一页从自己的一侧进出：主菜单在左，设置在右 -->
				<TransitionSlide v-for="page in pages" :key="page.value" :mode="page.mode" :duration="200" @after-enter="handleEnter">
					<Scroller v-show="current === page.value" axis="y" :native="false" fade class="layout-pages__panel">
						<Menu v-model="value" :data="page.data" />
					</Scroller>
				</TransitionSlide>
			</div>
		</LayoutSidebar>
		<Layout>
			<LayoutHeader>
				<Breadcrumb :data="path" />
			</LayoutHeader>
			<LayoutContent>
				<Page :title="path.at(-1).label" class="layout-pages__page" />
			</LayoutContent>
		</Layout>
	</Layout>
</template>
<script setup>
import { computed, ref } from 'vue';
import { Breadcrumb } from '../../breadcrumb';
import { Menu } from '../../menu';
import { Scroller } from '../../scroller';
import { TransitionSlide } from '../../transition';
import { Layout, LayoutContent, LayoutHeader, LayoutSidebar } from '..';
import { getPath, menus, toCrumbs } from './data';
import Page from './shared/page.vue';

const current = ref('main');
const value = ref('order-list');
const panels = ref();

const settings = [
	{ value: 'account', label: '账号', icon: 'user' },
	{ value: 'notice', label: '通知', icon: 'bell' },
	{ value: 'security', label: '安全', icon: 'lock' }
];
// 没有 value 的叶子可以点，但不会选中
const pages = [
	{
		value: 'main',
		mode: 'left',
		data: [...menus, { label: '设置', icon: 'setting', divider: true, to: () => (current.value = 'settings') }]
	},
	{
		value: 'settings',
		mode: 'right',
		data: [{ label: '返回', icon: 'left', to: () => (current.value = 'main') }, { label: '设置', collapsible: false, children: settings }]
	}
];

// 焦点跟到进入的那一页：设置页在“返回”上，主菜单在“设置”上
const handleEnter = (el) => {
	const isFocused = panels.value.contains(document.activeElement) || document.activeElement === document.body;
	const items = el.querySelectorAll('.vc-menu__trigger');
	isFocused && items[current.value === 'main' ? items.length - 1 : 0].focus({ preventScroll: true });
};

const path = computed(() => {
	const main = getPath(value.value);
	return toCrumbs(main.length ? main : [{ label: '设置', icon: 'setting' }, ...getPath(value.value, settings)]);
});
</script>
<style scoped>
.layout-pages__title {
	padding-left: 4px;
	font-size: 14px;
}

.layout-pages {
	position: relative;
	height: 100%;
	overflow: hidden;
}

/* 两页重叠，切换时一进一出 */
.layout-pages__panel {
	position: absolute;
	inset: 0;
}

/* 顶栏没有底色，内容紧接着它 */
.layout-pages__page {
	padding-top: 0;
}
</style>
