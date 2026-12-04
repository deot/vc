<template>
	<div style="margin: 50px">
		<h2>全局快捷项</h2>
		<p>本页配置了 VcInstance.options.DatePicker.shortcuts（函数，按 type 返回）。组件传了 shortcuts 只用组件的，传 [] 关闭，不传读取全局。</p>
		<div class="toolbar">
			<span>全局配置</span>
			<Select v-model="mode" :data="MODE_OPTIONS" style="width: 200px;" />
		</div>

		<div class="list">
			<div v-for="type in TYPES" :key="type" class="item">
				<h3>{{ type }}（读取全局）</h3>
				<DatePicker v-model="values[type]" :type="type" clearable style="width: 360px" />
				<span>{{ values[type] }}</span>
			</div>
			<div class="item">
				<h3>daterange（组件传 shortcuts）</h3>
				<DatePicker v-model="own" type="daterange" :shortcuts="ownShortcuts" clearable style="width: 360px" />
				<span>{{ own }}</span>
			</div>
			<div class="item">
				<h3>daterange（组件传 []，关闭）</h3>
				<DatePicker v-model="none" type="daterange" :shortcuts="[]" clearable style="width: 360px" />
				<span>{{ none }}</span>
			</div>
		</div>
	</div>
</template>
<script setup>
import { reactive, ref, watch, onBeforeUnmount } from 'vue';
import { DatePicker } from '..';
import { Select } from '../../select';
import { VcInstance } from '../../vc';

const DAY = 24 * 60 * 60 * 1000;
const TYPES = ['date', 'daterange', 'datetimerange', 'month', 'monthrange', 'quarterrange'];
const MODE_OPTIONS = [
	{ label: '函数（按 type）', value: 'function' },
	{ label: '数组（所有 type 共用）', value: 'array' },
	{ label: '不配置', value: 'none' }
];

const startOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const endOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);
const month = (offset) => {
	const now = new Date();
	return new Date(now.getFullYear(), now.getMonth() + offset, 1);
};
const year = (offset) => {
	const now = new Date();
	return [new Date(now.getFullYear() + offset, 0, 1), new Date(now.getFullYear() + offset, 11, 31)];
};

// 口径由业务决定，这里只是演示
const byType = ({ type }) => {
	switch (type) {
		case 'date':
			return [
				{ text: '今天', value: () => new Date() },
				{ text: '昨天', value: () => new Date(Date.now() - DAY) }
			];
		case 'daterange':
			return [
				{ text: '最近 7 天', value: () => [new Date(Date.now() - 6 * DAY), new Date()] },
				{ text: '本月', value: () => [month(0), new Date(month(1).getTime() - DAY)] },
				{ text: '上月', value: () => [month(-1), new Date(month(0).getTime() - DAY)] }
			];
		case 'datetimerange':
			return [
				{ text: '今天', value: () => [startOfDay(new Date()), endOfDay(new Date())] },
				{ text: '最近 7 天', value: () => [startOfDay(new Date(Date.now() - 6 * DAY)), endOfDay(new Date())] }
			];
		case 'month':
			return [
				{ text: '本月', value: () => month(0) },
				{ text: '上月', value: () => month(-1) }
			];
		case 'monthrange':
			return [
				{ text: '本月', value: () => [month(0), month(0)] },
				{ text: '上月', value: () => [month(-1), month(-1)] },
				{ text: '今年', value: () => [year(0)[0], month(0)] }
			];
		case 'quarterrange':
			return [
				{ text: '今年', value: () => year(0) },
				{ text: '去年', value: () => year(-1) }
			];
		default:
			return undefined;
	}
};
const shared = [
	{ text: '今天', value: () => new Date() },
	{ text: '一周前', value: () => new Date(Date.now() - 7 * DAY) }
];

const original = VcInstance.options.DatePicker;
const mode = ref('function');
watch(mode, (v) => {
	const shortcuts = v === 'function' ? byType : v === 'array' ? shared : undefined;
	VcInstance.options.DatePicker = { ...original, shortcuts };
}, { immediate: true });
onBeforeUnmount(() => {
	VcInstance.options.DatePicker = original;
});

const values = reactive(Object.fromEntries(TYPES.map(type => [type, type.includes('range') ? [] : ''])));
const own = ref([]);
const none = ref([]);
const ownShortcuts = [
	{ text: '组件自己的', value: () => [new Date(Date.now() - 2 * DAY), new Date()] }
];
</script>

<style scoped>
.toolbar {
	display: flex;
	gap: 8px;
	align-items: center;
	margin-bottom: 16px;
}

.list {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.item {
	display: flex;
	gap: 12px;
	align-items: center;
}

.item h3 {
	flex-shrink: 0;
	width: 260px;
	margin: 0;
	font-size: 14px;
	font-weight: normal;
}
</style>
