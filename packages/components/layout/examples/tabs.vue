<!-- 标签页的各种状态：放在顶栏里，自动占满剩余宽度 -->
<template>
	<Layout fullscreen>
		<LayoutHeader>
			<LayoutTabs
				ref="tabs"
				v-model="value"
				:data="data"
				@close="handleClose"
			>
				<template #extra>
					<Button size="small" @click="add">
						新增
					</Button>
				</template>
			</LayoutTabs>
		</LayoutHeader>
		<LayoutContent>
			<Card :border="false" class="layout-tabs-example__content">
				<p>当前：{{ value }} · 最近一次关闭：{{ source || '-' }}</p>
				<Button size="small" @click="tabs.closeOthers(value)">
					关闭其他
				</Button>
				<Button size="small" @click="tabs.closeRight(value)">
					关闭右侧
				</Button>
				<Button size="small" @click="tabs.scrollToItem(data.at(-1).value)">
					滚动到最后一项
				</Button>
			</Card>
		</LayoutContent>
	</Layout>
</template>
<script setup>
import { ref } from 'vue';
import { Button } from '../../button';
import { Card } from '../../card';
import { Layout, LayoutContent, LayoutHeader, LayoutTabs } from '..';

const tabs = ref();
const value = ref(3);
const source = ref('');
let count = 0;
const create = () => {
	count += 1;
	return { value: count, label: count % 4 ? `页面 ${count}` : `名称很长的页面 ${count}，放不下时省略`, icon: count % 3 ? undefined : 'edit' };
};
const data = ref([
	{ ...create(), label: '首页', closable: false },
	...Array.from({ length: 5 }, create),
	{ ...create(), label: '禁用', disabled: true }
]);
const add = () => {
	const item = create();
	data.value = [...data.value, item];
	value.value = item.value;
};
const handleClose = (e) => {
	data.value = data.value.filter(it => !e.items.includes(it));
	value.value = e.value;
	source.value = e.source;
};
</script>
<style scoped>
.layout-tabs-example__content {
	margin: 16px;
	flex: 1;
}

.layout-tabs-example__content p {
	margin: 0 0 16px;
}

.layout-tabs-example__content .vc-btn {
	margin-right: 8px;
}
</style>
