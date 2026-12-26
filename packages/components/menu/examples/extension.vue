<!-- 只用公开的属性、插槽、事件与变量做出的扩展 -->
<template>
	<div class="menu-extension">
		<div>
			<h4>行尾收藏（悬停才显示）、替换箭头</h4>
			<Menu
				v-model="value"
				:data="data"
				default-expand-all
				show-extra="hover"
				class="menu-extension__side"
			>
				<template #arrow="{ expanded }">
					<Icon :type="expanded ? 'triangle-up' : 'triangle-down'" />
				</template>
				<template #extra="{ item, disabled }">
					<button
						v-if="item.to && !disabled"
						type="button"
						class="menu-extension__star"
						:class="{ 'is-active': stars.has(item.value) }"
						:aria-label="`收藏${item.label}`"
						@click="toggleStar(item.value)"
					>
						<Icon type="star-fill" />
					</button>
				</template>
			</Menu>
		</div>

		<div>
			<h4>自定义二级导航面板</h4>
			<Menu v-model="value" :data="data" type="popover" class="menu-extension__side">
				<template #popover="{ item, close }">
					<div class="menu-extension__panel">
						<b>{{ item.label }}</b>
						<div class="menu-extension__grid">
							<button
								v-for="child in flatten(item.children)"
								:key="child.value"
								type="button"
								@click="value = child.value, close()"
							>
								{{ child.label }}
							</button>
						</div>
					</div>
				</template>
			</Menu>
		</div>

		<div>
			<h4>跳转前异步确认</h4>
			<Menu :model-value="value" :data="data" class="menu-extension__side" @change="handleConfirm" />
			<p>{{ pending ? `正在确认 ${pending}…` : '点击后 1 秒才切换' }}</p>
		</div>

		<div>
			<h4>字段映射、渲染函数与右键菜单</h4>
			<Menu
				v-model="value"
				:data="nodes"
				:key-value="{ value: 'id', label: 'name', children: 'items' }"
				class="menu-extension__side"
				@item-contextmenu="handleContextmenu"
			/>
			<p>右键：{{ action || '-' }}</p>
		</div>

		<div class="menu-extension__tabs">
			<h4>标签页：未保存时先确认再关闭、拖动排序</h4>
			<LayoutTabs v-model="tab" :data="tabs" @close="handleClose">
				<template #label="{ item }">
					{{ item.label }}{{ item.unsaved ? ' *' : '' }}
				</template>
			</LayoutTabs>
		</div>
	</div>
</template>
<script setup>
import { computed, h, ref } from 'vue';
import { Dropdown } from '../../dropdown';
import { Icon } from '../../icon';
import { LayoutTabs } from '../../layout';
import { Modal } from '../../modal';
import { Menu } from '..';
import { createData } from './data';

const value = ref('order-list');
const data = createData();

const stars = ref(new Set(['order-list']));
const toggleStar = (id) => {
	const next = new Set(stars.value);
	next.delete(id) || next.add(id);
	stars.value = next;
};

const flatten = items => items.flatMap(it => (it.children ? flatten(it.children) : it));

const pending = ref('');
const handleConfirm = (next) => {
	pending.value = next;
	setTimeout(() => {
		pending.value = '';
		value.value = next;
	}, 1000);
};

const nodes = [
	{ id: 'a', name: '一级', icon: 'grid', items: [{ id: 'a-1', name: '二级' }, { id: 'a-2', name: ({ active }) => h('i', `渲染函数${active ? '（选中）' : ''}`) }] },
	{ id: 'b', name: '另一项', icon: 'list' }
];
const action = ref('');
const handleContextmenu = ({ value: id, event }) => {
	Dropdown.open({
		event,
		data: [
			{ value: 'open', label: '新窗口打开', icon: 'share' },
			{ value: 'copy', label: '复制链接', icon: 'link', disabled: id === 'b' },
			{ value: 'custom', label: () => h('b', '自定义行'), divider: true }
		],
		onClick: e => (action.value = `${id} ${e.value}`)
	});
};

const tab = ref(1);
const list = ref([1, 2, 3, 4].map(id => ({ value: id, label: `页面 ${id}`, unsaved: id === 2 })));
let dragging;
const tabs = computed(() => list.value.map(item => ({
	...item,
	attrs: {
		draggable: true,
		onDragstart: () => (dragging = item.value),
		onDragover: e => e.preventDefault(),
		onDrop: () => {
			const rest = list.value.filter(it => it.value !== dragging);
			const from = list.value.findIndex(it => it.value === dragging);
			const to = list.value.findIndex(it => it.value === item.value);
			rest.splice(to, 0, list.value[from]);
			list.value = rest;
		}
	}
})));
const handleClose = ({ items, value: next }) => {
	const remove = () => {
		list.value = list.value.filter(it => !items.some(item => item.value === it.value));
		tab.value = next;
	};
	if (!items.some(it => it.unsaved)) return remove();
	Modal.info({ title: '内容未保存', content: '确定关闭吗？', onOk: remove, cancelText: '取消' });
};
</script>
<style scoped>
.menu-extension {
	display: flex;
	min-height: 900px;
	padding: 20px;
	flex-wrap: wrap;
	gap: 24px;
}

.menu-extension__side {
	width: 240px;
	border: 1px solid var(--vc-color-neutral-light);
}

.menu-extension__star {
	padding: 4px 10px;
	color: var(--vc-color-neutral);
	cursor: pointer;
	background: none;
	border: 0;
}

.menu-extension__star.is-active {
	color: var(--vc-color-warning);
}

.menu-extension__panel {
	padding: 4px 8px;
}

.menu-extension__grid {
	display: grid;
	margin-top: 8px;
	grid-template-columns: repeat(3, 1fr);
	gap: 8px;
}

.menu-extension__grid button {
	padding: 8px 12px;
	cursor: pointer;
	background: var(--vc-background-color-light);
	border: 0;
	border-radius: 4px;
}

.menu-extension__tabs {
	width: 100%;
}
</style>
