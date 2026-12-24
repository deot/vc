<template>
	<div class="menu-example">
		<div class="menu-example__controls">
			<label>collapsed <Switch v-model="collapsed" /></label>
			<label>accordion <Switch v-model="accordion" /></label>
			<label>columns <Switch v-model="isColumns" /></label>
			<label>flush <Switch v-model="flush" /></label>
			<label>showLine <Switch v-model="showLine" /></label>
			<span>选中：{{ value || '-' }} · 展开：{{ expanded.join('、') || '-' }}</span>
		</div>

		<h4>horizontal</h4>
		<div class="menu-example__box" :style="{ width: `${width}%` }">
			<Menu v-model="value" :data="data" :columns="columns" :flush="flush" type="horizontal" />
		</div>
		<Slider v-model="width" :min="20" :max="100" />

		<div class="menu-example__columns">
			<div>
				<h4>inline</h4>
				<div class="menu-example__side" :class="{ 'is-collapsed': collapsed }">
					<Menu
						v-model="value"
						v-model:expanded-values="expanded"
						:data="data"
						:collapsed="collapsed"
						:accordion="accordion"
						:columns="columns"
						:flush="flush"
						:show-line="showLine"
					/>
				</div>
			</div>
			<div>
				<h4>popover</h4>
				<div class="menu-example__side" :class="{ 'is-collapsed': collapsed }">
					<Menu v-model="value" :data="data" :collapsed="collapsed" :columns="columns" :flush="flush" type="popover" />
				</div>
			</div>
			<div>
				<h4>分组标题（collapsible 为 false）</h4>
				<div class="menu-example__side" :class="{ 'is-collapsed': collapsed }">
					<Menu v-model="value" :data="groups" :collapsed="collapsed" :collapsible="false" :columns="columns" :flush="flush" />
				</div>
			</div>
			<div>
				<h4>没有图标</h4>
				<div class="menu-example__side" :class="{ 'is-collapsed': collapsed }">
					<Menu v-model="value" :data="texts" :collapsed="collapsed" :columns="columns" :flush="flush" :show-line="showLine" />
				</div>
			</div>
		</div>
	</div>
</template>
<script setup>
import { computed, ref } from 'vue';
import { Slider } from '../../slider';
import { Switch } from '../../switch';
import { Menu } from '..';
import { createData, createGroups } from './data';

const value = ref('service-list');
const expanded = ref(['order']);
const collapsed = ref(false);
const accordion = ref(false);
const isColumns = ref(false);
const flush = ref(false);
const showLine = ref(false);
const width = ref(100);
const columns = computed(() => (isColumns.value ? 2 : 1));

const data = createData();
const groups = createGroups();
const texts = data.map(item => ({ ...item, icon: undefined }));
</script>
<style scoped>
.menu-example {
	min-height: 900px;
	padding: 20px;
}

.menu-example__controls {
	display: flex;
	flex-wrap: wrap;
	gap: 16px;
	align-items: center;
}

.menu-example__box {
	border-bottom: 1px solid var(--vc-color-neutral-light);
}

.menu-example__columns {
	display: flex;
	flex-wrap: wrap;
	gap: 24px;
}

.menu-example__side {
	width: 200px;
	overflow: hidden;
	border: 1px solid var(--vc-color-neutral-light);
	transition: width .2s cubic-bezier(.34, .69, .1, 1);
}

.menu-example__side.is-collapsed {
	width: 48px;
}
</style>
