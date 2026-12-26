<template>
	<div class="tag-trend">
		<h4>方向：数值按正负判断，也可直接指定</h4>
		<div class="tag-trend__row">
			<Tag v-for="item in data" :key="item.text" :trend="item.ratio" :label="item.text" />
			<Tag trend="up" label="上升" />
			<Tag trend="down" label="下降" />
			<Tag trend="flat" label="持平" />
			<Tag :trend="null" label="无数据" />
		</div>

		<h4>反转颜色：红涨绿跌</h4>
		<div class="tag-trend__row">
			<Tag v-for="item in data" :key="item.text" :trend="item.ratio" :color="inverted" :label="item.text" />
		</div>

		<h4>type</h4>
		<div v-for="type in types" :key="type" class="tag-trend__row">
			<Tag v-for="item in data" :key="item.text" :type="type" :trend="item.ratio" :label="item.text" />
		</div>

		<h4>size</h4>
		<div class="tag-trend__row">
			<Tag v-for="size in sizes" :key="size" :size="size" :trend="1" :label="size" />
		</div>

		<h4>隐藏或替换箭头</h4>
		<div class="tag-trend__row">
			<Tag v-for="item in data" :key="item.text" :trend="item.ratio" :icon="false" :label="item.text" />
			<Tag v-for="item in data" :key="item.text" :trend="item.ratio" :icon="icon" :label="item.text" />
		</div>

		<h4>附加说明</h4>
		<div class="tag-trend__row">
			<Tag v-for="item in data" :key="item.text" :trend="item.ratio">
				{{ item.text }} <span class="tag-trend__extra">较昨日</span>
			</Tag>
		</div>

		<h4>纵向对齐：数字等宽</h4>
		<div class="tag-trend__column">
			<Tag v-for="text in ['+11.1%', '+20.8%', '+34.6%']" :key="text" :trend="1" :label="text" />
		</div>
	</div>
</template>
<script setup>
import { Tag } from '..';

const types = ['default', 'fill', 'border', 'dot'];
const sizes = ['mini', 'small', 'medium', 'large'];
const data = [
	{ ratio: 0.033, text: '+3.3%' },
	{ ratio: -0.021, text: '-2.1%' },
	{ ratio: 0, text: '0.0%' }
];
const inverted = { up: 'error', down: 'success' };
const icon = { up: 'trending-up', down: 'trending-down', flat: 'trending-flat' };
</script>
<style scoped>
.tag-trend {
	padding: 24px;
}

.tag-trend__row {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
	margin-bottom: 8px;
}

.tag-trend__column {
	display: flex;
	flex-direction: column;
	gap: 8px;
	align-items: flex-start;
}

.tag-trend__extra {
	font-weight: 400;
	opacity: 0.65;
}
</style>
