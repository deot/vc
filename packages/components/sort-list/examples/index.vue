<!-- 拖拽、悬停操作、原地增删与乱序：各项滑到新的位置，删除的淡出、新增的淡入；下方隐藏了操作遮罩 -->
<template>
	<div class="v-sort-list-example">
		<div class="v-sort-list-example__panel">
			<SortList v-model="dataSource">
				<template #default="{ row, index }">
					<div
						class="v-sort-list-example__item"
						:style="{ background: colors[index % colors.length] }"
					>
						{{ row.label }}
					</div>
				</template>
			</SortList>
		</div>
		<div class="v-sort-list-example__tools">
			<Button @click="handleAdd">
				添加
			</Button>
			<Button @click="handleInsert">
				插入到第 2 个
			</Button>
			<Button @click="handleDel">
				删除第一个
			</Button>
			<Button @click="handleShuffle">
				乱序
			</Button>
		</div>
		<div class="v-sort-list-example__panel">
			<SortList v-model="dataSource" :mask="false">
				<template #default="{ row, index }">
					<div
						class="v-sort-list-example__item"
						:style="{ background: colors[(index + 2) % colors.length] }"
					>
						{{ row.label }}
					</div>
				</template>
			</SortList>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { SortList } from '..';
import { Button } from '../../button';

let count = 0;
const createRow = () => {
	const id = count++;
	return { id, label: `条目 ${id}` };
};
const colors = ['#2f75ef', '#27ae60', '#f59f00', '#7c3aed', '#d9480f'];
const dataSource = ref(Array.from({ length: 5 }, createRow));

const handleAdd = () => {
	dataSource.value.push(createRow());
};

const handleInsert = () => {
	dataSource.value.splice(1, 0, createRow());
};

const handleDel = () => {
	dataSource.value.shift();
};

const handleShuffle = () => {
	dataSource.value = [...dataSource.value].sort(() => Math.random() - 0.5);
};
</script>

<style lang="scss">
.v-sort-list-example {
	&__panel {
		margin-bottom: 16px;
	}

	&__tools {
		display: flex;
		gap: 8px;
		margin-bottom: 16px;
	}

	&__item {
		width: 160px;
		height: 80px;
		line-height: 80px;
		color: #fff;
		text-align: center;
	}
}
</style>
