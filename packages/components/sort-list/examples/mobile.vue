<!-- 移动端：每一项没有外边距，不渲染操作遮罩；触屏上通过 getSortList 计算新的顺序，换位、增删时各项滑到新的位置 -->
<template>
	<div class="sort-list-mobile">
		<div class="sort-list-mobile__tools">
			<MButton size="small" @click="handleAction('right')">首项右移</MButton>
			<MButton size="small" @click="handleAction('delete')">删除首项</MButton>
			<MButton size="small" @click="dataSource.push(createRow())">添加</MButton>
			<MButton size="small" @click="dataSource = dataSource.toReversed()">倒序</MButton>
		</div>
		<MSortList ref="listRef" v-model="dataSource" class="sort-list-mobile__list">
			<template #default="{ row }">
				<div class="sort-list-mobile__item" :style="{ background: colors[row.id % colors.length] }">
					{{ row.label }}
				</div>
			</template>
		</MSortList>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MButton } from '../../button/index.m';
import { MSortList } from '../index.m';

const colors = ['#2f75ef', '#27ae60', '#f59f00', '#7c3aed', '#d9480f'];
let count = 0;
const createRow = () => {
	const id = count++;
	return { id, label: `条目 ${id}` };
};
const listRef = ref();
const dataSource = ref(Array.from({ length: 8 }, createRow));

const handleAction = (type) => {
	const [row] = dataSource.value;
	if (!row) return;
	dataSource.value = listRef.value.getSortList({ row, index: 0, type });
};
</script>

<style lang="scss">
.sort-list-mobile {
	padding: calc(var(--vc-rem) * 24) calc(var(--vc-rem) * 32);

	&__tools {
		display: flex;
		margin-bottom: calc(var(--vc-rem) * 24);
		flex-wrap: wrap;
		gap: calc(var(--vc-rem) * 16);
	}

	&__list {
		gap: calc(var(--vc-rem) * 16);
	}

	&__item {
		width: calc(var(--vc-rem) * 200);
		font-size: calc(var(--vc-rem) * 28);
		line-height: calc(var(--vc-rem) * 120);
		color: #fff;
		text-align: center;
	}
}
</style>
