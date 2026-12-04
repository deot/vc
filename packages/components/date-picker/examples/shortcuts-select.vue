<template>
	<div style="margin: 50px">
		<h2>快捷项</h2>
		<p>不带确定按钮时，点快捷项直接提交并关闭；带确定按钮时只填值，点确定才提交。快捷项给出的日期被 disabledDate 命中时显示为禁用。</p>
		<div class="toolbar">
			<span>确定按钮</span>
			<Select v-model="confirm" :data="CONFIRM_OPTIONS" style="width: 160px;" />
			<span>快捷栏宽度</span>
			<Select v-model="width" :data="WIDTH_OPTIONS" style="width: 160px;" />
		</div>

		<!-- 面板挂在 body 上，宽度变量经 portal-style 传给弹层 -->
		<div class="list">
			<div class="item">
				<h3>date</h3>
				<DatePicker
					v-model="date"
					:shortcuts="dateShortcuts"
					:confirm="confirm"
					:disabled-date="disabledDate"
					:portal-style="portalStyle"
					clearable
					style="width: 240px"
				/>
				<span>{{ date }}</span>
			</div>
			<div class="item">
				<h3>daterange（起点在可见月份之外、跨月）</h3>
				<DatePicker
					v-model="daterange"
					type="daterange"
					:shortcuts="daterangeShortcuts"
					:confirm="confirm"
					:disabled-date="disabledDate"
					:portal-style="portalStyle"
					clearable
					style="width: 280px"
				/>
				<span>{{ daterange }}</span>
			</div>
			<div class="item">
				<h3>datetimerange（时间原样保留）</h3>
				<DatePicker
					v-model="datetimerange"
					type="datetimerange"
					:shortcuts="datetimerangeShortcuts"
					:portal-style="portalStyle"
					clearable
					style="width: 380px"
				/>
				<span>{{ datetimerange }}</span>
			</div>
			<div class="item">
				<h3>monthrange</h3>
				<DatePicker
					v-model="monthrange"
					type="monthrange"
					:shortcuts="monthrangeShortcuts"
					:confirm="confirm"
					:portal-style="portalStyle"
					clearable
					style="width: 240px"
				/>
				<span>{{ monthrange }}</span>
			</div>
			<div class="item">
				<h3>quarterrange</h3>
				<DatePicker
					v-model="quarterrange"
					type="quarterrange"
					:shortcuts="quarterrangeShortcuts"
					:confirm="confirm"
					:portal-style="portalStyle"
					clearable
					style="width: 240px"
				/>
				<span>{{ quarterrange }}</span>
			</div>
			<div class="item">
				<h3>onClick（不给 value，自行处理）</h3>
				<DatePicker
					v-model="custom"
					:shortcuts="customShortcuts"
					:portal-style="portalStyle"
					clearable
					style="width: 240px"
				/>
				<span>{{ custom }}</span>
			</div>
		</div>
	</div>
</template>
<script setup>
import { computed, ref } from 'vue';
import { DatePicker } from '..';
import { Select } from '../../select';

const CONFIRM_OPTIONS = [
	{ label: '不带', value: false },
	{ label: '带', value: true }
];
const WIDTH_OPTIONS = [
	{ label: '100px（默认）', value: '100px' },
	{ label: '140px', value: '140px' }
];

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const endOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);
const startOfMonth = (offset = 0) => {
	const now = new Date();
	return new Date(now.getFullYear(), now.getMonth() + offset, 1);
};
const endOfMonth = (offset = 0) => {
	const now = new Date();
	return new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
};

const confirm = ref(false);
const width = ref('100px');
const portalStyle = computed(() => ({ '--vc-date-picker-shortcuts-width': width.value }));
const date = ref('');
const daterange = ref([]);
const datetimerange = ref([]);
const monthrange = ref([]);
const quarterrange = ref([]);
const custom = ref('');

// 明天以后不可选
const disabledDate = date => date.getTime() > startOfDay(new Date()).getTime() + DAY - 1;

const dateShortcuts = [
	{ text: '今天', value: () => new Date() },
	{ text: '昨天', value: () => new Date(Date.now() - DAY) },
	{ text: '一周前', value: () => new Date(Date.now() - 7 * DAY) },
	{ text: '明天（禁用）', value: () => new Date(Date.now() + DAY) }
];
const daterangeShortcuts = [
	{ text: '最近 7 天', value: () => [new Date(Date.now() - 6 * DAY), new Date()] },
	{ text: '最近 30 天', value: () => [new Date(Date.now() - 29 * DAY), new Date()] },
	{ text: '本月至今', value: () => [startOfMonth(), new Date()] },
	{ text: '上月', value: () => [startOfMonth(-1), endOfMonth(-1)] },
	{ text: '三个月前', value: () => [startOfMonth(-3), endOfMonth(-3)] },
	{ text: '下月（禁用）', value: () => [startOfMonth(1), endOfMonth(1)] }
];
const datetimerangeShortcuts = [
	{ text: '今天', value: () => [startOfDay(new Date()), endOfDay(new Date())] },
	{ text: '最近 7 天', value: () => [startOfDay(new Date(Date.now() - 6 * DAY)), endOfDay(new Date())] },
	{ text: '上月', value: () => [startOfMonth(-1), endOfDay(endOfMonth(-1))] }
];
const monthrangeShortcuts = [
	{ text: '本月', value: () => [startOfMonth(), startOfMonth()] },
	{ text: '最近 3 个月', value: () => [startOfMonth(-2), startOfMonth()] },
	{ text: '今年', value: () => [new Date(new Date().getFullYear(), 0, 1), new Date(new Date().getFullYear(), 11, 1)] },
	{ text: '去年', value: () => [new Date(new Date().getFullYear() - 1, 0, 1), new Date(new Date().getFullYear() - 1, 11, 1)] }
];
const quarterrangeShortcuts = [
	{ text: '今年', value: () => [new Date(new Date().getFullYear(), 0, 1), new Date(new Date().getFullYear(), 11, 31)] },
	{ text: '去年', value: () => [new Date(new Date().getFullYear() - 1, 0, 1), new Date(new Date().getFullYear() - 1, 11, 31)] }
];
const customShortcuts = [
	{
		text: '随机一天',
		onClick: () => {
			custom.value = new Date(Date.now() - Math.floor(Math.random() * 30) * DAY);
		}
	}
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
	width: 280px;
	margin: 0;
	font-size: 14px;
	font-weight: normal;
}
</style>
