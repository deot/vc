<template>
	<div class="breadcrumb-example">
		<p>最近点击：{{ current || '-' }}</p>
		<h4>基础</h4>
		<Breadcrumb :data="data.slice(-3)" @item-click="handleClick" />
		<h4>图标、禁用与同级页面</h4>
		<Breadcrumb :data="rich" @item-click="handleClick" />
		<h4>max = 3</h4>
		<Breadcrumb :data="data" :max="3" @item-click="handleClick" />
		<h4>分隔符</h4>
		<Breadcrumb :data="data" separator="/" @item-click="handleClick" />
		<h4>宽度不够</h4>
		<div class="breadcrumb-example__narrow">
			<Breadcrumb :data="long" @item-click="handleClick" />
		</div>
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { Breadcrumb } from '..';

const current = ref('');
const handleClick = ({ item, index, event }) => {
	event.preventDefault();
	current.value = `${index} ${item.label}`;
};

const data = [
	{ label: '首页', to: '/' },
	{ label: '订单', href: '/order' },
	{ label: '售后', to: '/service' },
	{ label: '售后单', to: '/service/list' },
	{ label: '售后详情' }
];
const rich = [
	{ label: '首页', icon: 'grid', to: '/' },
	{ label: '没有权限', to: '/none', disabled: true },
	{ label: '商品', to: '/goods', children: [{ label: '商品列表', to: '/goods/list' }, { label: '商品分类', href: '/goods/category' }] },
	{ label: '详情', children: [{ label: '基本信息', to: '/goods/base' }, { label: '图文详情', to: '/goods/detail' }] }
];
const long = [...data.slice(0, 2), { label: '名称很长很长的当前页面，放不下时显示省略号' }];
</script>
<style scoped>
.breadcrumb-example {
	min-height: 600px;
	padding: 20px;
}

.breadcrumb-example__narrow {
	width: 240px;
}
</style>
