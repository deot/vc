<!-- 布局示例共用的页面内容：概况卡片与列表；card 用于卡片式外观，内容卡片与上方的顶栏对齐 -->
<template>
	<div :class="{ 'layout-page': true, 'is-card': card }">
		<div class="layout-page__stats">
			<Card v-for="item in stats" :key="item.label" :border="false">
				<div class="layout-page__label">
					{{ item.label }}
				</div>
				<div class="layout-page__value">
					{{ item.value }}
					<span :class="{ 'is-up': item.change > 0 }">较昨日 {{ item.change > 0 ? '+' : '' }}{{ item.change }}%</span>
				</div>
			</Card>
		</div>
		<Card :border="false" :title="title" class="layout-page__main">
			<template #extra>
				<Button type="primary" size="small">
					新建
				</Button>
			</template>
			<Table :data="rows" primary-key="id">
				<TableColumn prop="id" label="编号" :min-width="100" />
				<TableColumn prop="name" label="名称" :min-width="140" />
				<TableColumn label="状态" :min-width="100">
					<template #default="{ row }">
						<Badge :status="row.done ? 'success' : 'pending'" :label="row.done ? '已完成' : '处理中'" />
					</template>
				</TableColumn>
				<TableColumn prop="time" label="更新时间" :min-width="140" />
			</Table>
		</Card>
	</div>
</template>
<script setup>
import { Badge } from '../../../badge';
import { Button } from '../../../button';
import { Card } from '../../../card';
import { Table, TableColumn } from '../../../table';

defineProps({ title: String, card: Boolean });

const stats = [
	{ label: '待处理', value: 18, change: -12 },
	{ label: '处理中', value: 6, change: 20 },
	{ label: '今日完成', value: 42, change: 8 },
	{ label: '本月完成', value: 342, change: 3 }
];
const rows = Array.from({ length: 12 }, (_, index) => ({
	id: `A${String(index + 1).padStart(3, '0')}`,
	name: `示例记录 ${index + 1}`,
	done: index % 3 === 2,
	time: `10-${String(index + 1).padStart(2, '0')} 12:30`
}));
</script>
<style scoped>
.layout-page {
	--vc-card-radius: 8px;
	--vc-card-title-font-size: 14px;
	--vc-badge-label-font-size: 13px;

	display: flex;
	padding: 16px;
	flex: 1;
	flex-direction: column;
	gap: 16px;
}

.layout-page.is-card {
	--vc-card-radius: 10px;

	padding: 0;
	gap: 8px;
}

/* 数据少时也铺满到底部 */
.layout-page__main {
	flex: 1;
}

.layout-page__stats {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
	gap: inherit;
}

.layout-page__label {
	font-size: 13px;
	color: var(--vc-color-neutral-deep);
}

.layout-page__value {
	display: flex;
	margin-top: 4px;
	font-size: 24px;
	font-weight: 600;
	line-height: 32px;
	color: var(--vc-color-dark-light);
	align-items: baseline;
	gap: 8px;
}

.layout-page__value span {
	font-size: 12px;
	font-weight: 400;
	line-height: 1;
	color: var(--vc-color-neutral-deep);
}

.layout-page__value .is-up {
	color: var(--vc-color-success);
}
</style>
