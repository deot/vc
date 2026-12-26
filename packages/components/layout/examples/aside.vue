<!-- 右侧详情栏：由顶栏的按钮开关，完全隐藏、可拖动；另有第二行工具栏与底栏，内容区单独滚动 -->
<template>
	<Layout fullscreen>
		<LayoutSidebar collapsible shortcut="mod+b">
			<template #header>
				<b class="layout-aside__title">管理后台</b>
			</template>
			<Menu v-model="value" :data="menus" default-expand-all />
		</LayoutSidebar>
		<Layout>
			<LayoutHeader>
				<Breadcrumb :data="path" />
				<button
					type="button"
					class="layout-aside__toggle"
					:aria-label="collapsed ? '打开详情' : '关闭详情'"
					:aria-expanded="!collapsed"
					@click="collapsed = !collapsed"
				>
					<Icon :type="collapsed ? 'outdent' : 'indent'" />
				</button>
			</LayoutHeader>
			<LayoutHeader tag="div" class="layout-aside__toolbar">
				<RadioGroup v-model="status" type="capsule" size="small">
					<Radio v-for="it in ['全部', '处理中', '已完成']" :key="it" :value="it" :label="it" />
				</RadioGroup>
			</LayoutHeader>
			<LayoutContent>
				<Page :title="path.at(-1).label" />
			</LayoutContent>
			<LayoutFooter class="layout-aside__footer">
				<span>共 12 条</span><span>更新于 12:30</span>
			</LayoutFooter>
		</Layout>
		<LayoutSidebar
			v-model:collapsed="collapsed"
			:width="280"
			:collapsed-width="0"
			:min-width="240"
			placement="right"
			resizable
		>
			<template #header>
				<b class="layout-aside__title">详情</b>
			</template>
			<Descriptions :options="options" :data="detail" :columns="1" theme="plain" class="layout-aside__detail" />
			<template #footer>
				<div class="layout-aside__actions">
					<Button type="primary">处理完成</Button>
					<Button>稍后处理</Button>
				</div>
			</template>
		</LayoutSidebar>
	</Layout>
</template>
<script setup>
import { computed, ref } from 'vue';
import { Breadcrumb } from '../../breadcrumb';
import { Button } from '../../button';
import { Descriptions } from '../../descriptions';
import { Icon } from '../../icon';
import { Menu } from '../../menu';
import { Radio, RadioGroup } from '../../radio';
import { Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutSidebar } from '..';
import { getPath, menus, toCrumbs } from './data';
import Page from './shared/page.vue';

const value = ref('service-list');
const status = ref('全部');
const collapsed = ref(false);
const path = computed(() => toCrumbs(getPath(value.value)));

const options = [
	{ label: '编号', prop: 'id' },
	{ label: '名称', prop: 'name' },
	{ label: '状态', prop: 'status' },
	{ label: '负责人', prop: 'owner' },
	{ label: '更新时间', prop: 'time' },
	{ label: '备注', prop: 'remark' }
];
const detail = {
	id: 'A001',
	name: '示例记录 1',
	status: '处理中',
	owner: '用户',
	time: '10-01 12:30',
	remark: '拖动左侧的边可以调整宽度，内容随宽度换行'
};
</script>
<style scoped>
.layout-aside__title {
	padding-left: 4px;
	font-size: 14px;
}

.layout-aside__toggle {
	display: flex;
	padding: 4px;
	margin-left: auto;
	font-size: 16px;
	color: var(--vc-color-dark-lighter);
	cursor: pointer;
	background: none;
	border: 0;
}

.layout-aside__toolbar {
	--vc-layout-header-height: 48px;
}

.layout-aside__footer {
	font-size: 12px;
	color: var(--vc-color-neutral-deep);
	justify-content: space-between;
}

.layout-aside__detail {
	padding: 0 16px;
}

.layout-aside__actions {
	display: grid;
	padding: 16px;
	border-top: 1px solid var(--vc-color-neutral-light);
	gap: 8px;
}
</style>
