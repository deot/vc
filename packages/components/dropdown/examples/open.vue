<!-- Dropdown.open：在鼠标位置打开，用于右键菜单 -->
<template>
	<div class="dropdown-open">
		<div class="dropdown-open__area" tabindex="0" @contextmenu="handleData">
			右键（或聚焦后按菜单键）
		</div>
		<div class="dropdown-open__area" @contextmenu="handleContent">
			自定义内容
		</div>
		<p>最近操作：{{ current || '-' }}</p>
	</div>
</template>
<script setup>
import { h, ref } from 'vue';
import { Dropdown, DropdownItem, DropdownMenu } from '..';

const current = ref('');
const handleData = event => Dropdown.open({
	event,
	data: [
		{ value: 'refresh', label: '刷新', icon: 'refresh' },
		{ value: 'copy', label: '复制链接', icon: 'link' },
		{ value: 'keep', label: '点击后不关闭', icon: 'success-fill', closable: false },
		{ value: 'none', label: '禁用', icon: 'invisible', disabled: true },
		{ value: 'del', label: '删除', icon: 'delete', divided: true }
	],
	onClick: ({ value }) => (current.value = value)
});
const handleContent = event => Dropdown.open({
	event,
	content: () => h('div', [
		h('div', { style: 'padding: 8px 16px; font-weight: 600' }, '标题'),
		h(DropdownMenu, () => [1, 2, 3].map(value => h(DropdownItem, { value }, () => `选项 ${value}`)))
	]),
	onClick: ({ value }) => (current.value = value)
});
</script>
<style scoped>
.dropdown-open {
	padding: 20px;
}

.dropdown-open__area {
	height: 160px;
	margin-bottom: 16px;
	line-height: 160px;
	text-align: center;
	background: var(--vc-background-color-light);
	border: 1px dashed var(--vc-color-neutral);
}
</style>
