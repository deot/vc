<!-- 增删行时画面不动：停在列表中间，在视口上方插入、删除、展开，正在看的行留在原处；每次操作后显示它的偏移与滚动位置的变化 -->
<template>
	<div class="recycle-keep">
		<div class="recycle-keep__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<div class="recycle-keep__controls">
			<Button v-for="item in ACTIONS" :key="item.label" @click="item.run">{{ item.label }}</Button>
		</div>
		<p class="recycle-keep__message">{{ message || '蓝色的是压在视口起点的行，以它为准；先滚动到任意位置，再点上面的按钮' }}</p>
		<!-- scroll 不冒泡，用 capture 同时接住列表自身与外部容器的滚动 -->
		<div
			:key="listKey"
			ref="body"
			class="recycle-keep__body"
			:class="{ 'is-external': isExternal, 'is-horizontal': isHorizontal }"
			@scroll.capture="handleScroll"
		>
			<div v-if="isExternal" class="recycle-keep__before">列表之前的内容</div>
			<RecycleList
				ref="list"
				class="recycle-keep__list"
				primary-key="id"
				:data="data"
				:fill="!isExternal"
				:vertical="!isHorizontal"
				disabled
				@load-change="handleLoadChange"
			>
				<template #default="{ row }">
					<div
						class="recycle-keep__item"
						:class="{ 'is-marked': row.id === marked, 'is-added': row.isAdded, 'is-child': row.parent }"
						:style="isHorizontal ? { width: `${row.size + 60}px` } : { height: `${row.size}px` }"
						:data-id="row.id"
					>
						{{ row.label }}
					</div>
				</template>
			</RecycleList>
			<div v-if="isExternal" class="recycle-keep__before">列表之后的内容</div>
		</div>
	</div>
</template>
<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { RecycleList } from '..';
import { Button } from '../../button';
import { Select } from '../../select';

// 对照项：每项一个 Select
const CONTROLS = [
	{
		key: 'scroll',
		label: '滚动方式',
		data: [{ value: 'inner', label: '列表自身滚动' }, { value: 'external', label: '外部容器滚动（fill=false）' }]
	},
	{ key: 'direction', label: '方向', data: [{ value: 'vertical', label: '纵向' }, { value: 'horizontal', label: '横向' }] },
	{ key: 'interval', label: '上方自动增删', data: [{ value: 0, label: '关闭' }, { value: 1000, label: '每秒一次' }] }
];
const ROW_COUNT = 400;
const STEP = 5;

const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const isExternal = computed(() => controls.scroll === 'external');
const isHorizontal = computed(() => controls.direction === 'horizontal');
const listKey = computed(() => `${controls.scroll}-${controls.direction}`);

const body = ref();
const list = ref();
const marked = ref('');
const message = ref('');

// 每行尺寸不同，增删的总尺寸不是行数的整数倍
let count = 0;
const createRow = (isAdded = false) => {
	const id = String(++count);
	return { id, label: isAdded ? `新增 ${id}` : `第 ${id} 行`, size: 44 + count % 5 * 14, isExpanded: false, isAdded };
};
const createChildren = ({ id, label }) => Array.from({ length: 3 }, (_, index) => ({
	id: `${id}-${index + 1}`,
	label: `${label} · 子行 ${index + 1}`,
	size: 36,
	parent: id
}));
const rows = ref(Array.from({ length: ROW_COUNT }, () => createRow()));
const data = computed(() => rows.value.flatMap(row => (row.isExpanded ? [row, ...createChildren(row)] : [row])));

// 视口内的行，按位置排列；start 为行与视口起点的距离
const getVisibleRows = () => {
	const [start, size, end] = isHorizontal.value ? ['left', 'clientWidth', 'right'] : ['top', 'clientHeight', 'bottom'];
	const origin = body.value.getBoundingClientRect()[start] + body.value[isHorizontal.value ? 'clientLeft' : 'clientTop'];
	return [...body.value.querySelectorAll('.vc-recycle-list__column [data-id]')]
		.map((el) => {
			const rect = el.getBoundingClientRect();
			return { id: el.dataset.id, start: rect[start] - origin, end: rect[end] - origin };
		})
		.filter(item => item.end > 0.5 && item.start < body.value[size])
		.sort((a, b) => a.start - b.start);
};

let scroller;
const getScrollPosition = () => Math.round(scroller?.[isHorizontal.value ? 'scrollLeft' : 'scrollTop'] || 0);
const refreshMarked = () => (marked.value = getVisibleRows()[0]?.id || '');
const handleScroll = (e) => {
	scroller = e.target;
	refreshMarked();
};

// 首次构建完停到中间
let isLocated = false;
const handleLoadChange = ({ isEnd }) => {
	if (isLocated || !isEnd) return;
	isLocated = true;
	list.value.scrollToIndex(Math.floor(data.value.length / 2));
};

// 标记的行在 rows 里的下标；标记的是子行时取它所属的行
const getMarkedIndex = () => {
	const { id, parent } = data.value.find(row => row.id === marked.value) || data.value[0];
	return rows.value.findIndex(row => row.id === (parent || id));
};
const insert = (index, length) => rows.value.splice(index, 0, ...Array.from({ length }, () => createRow(true)));

const waitForFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
/**
 * 改数据，显示操作前后同一行的偏移
 * @param label 操作的名称
 * @param update 改数据
 */
const change = async (label, update) => {
	const before = getVisibleRows();
	const from = getScrollPosition();
	update();
	await nextTick();
	await waitForFrame();
	await waitForFrame();
	if (!body.value) return;

	refreshMarked();
	// 操作前看得见的第一行；它被删掉时取后面第一个还在的
	const row = before.find(({ id }) => data.value.some(item => item.id === id));
	if (!row) {
		message.value = `${label}：原来看得见的行都不在了`;
		return;
	}
	const current = getVisibleRows().find(({ id }) => id === row.id);
	const name = data.value.find(({ id }) => id === row.id).label;
	const offset = current ? `偏移 ${Math.round(Math.abs(current.start - row.start))}px` : '已不在视口内';
	message.value = `${label}：${name} ${offset}，滚动位置 ${from} → ${getScrollPosition()}`;
};

const ACTIONS = [
	{ label: `上方插入 ${STEP} 行`, run: () => change(`插入 ${STEP} 行`, () => insert(getMarkedIndex(), STEP)) },
	{
		label: `上方删除 ${STEP} 行`,
		run: () => {
			const index = getMarkedIndex();
			const length = Math.min(STEP, index);
			change(`删除 ${length} 行`, () => rows.value.splice(index - length, length));
		}
	},
	{ label: '删除蓝色的行', run: () => change('删除蓝色的行', () => rows.value.splice(getMarkedIndex(), 1)) },
	{
		label: '展开 / 收起蓝色的行',
		run: () => {
			const row = rows.value[getMarkedIndex()];
			change(row.isExpanded ? '收起' : '展开', () => (row.isExpanded = !row.isExpanded));
		}
	},
	{ label: '倒序排列（不补偿）', run: () => change('倒序排列', () => rows.value.reverse()) },
	{ label: '回到顶部（插入的行直接露出来）', run: () => list.value.scrollTo(0) }
];

// 自动增删：在标记的行之前随机插入或删除，可以一边滚动一边观察
let timer;
const updateRandomly = () => {
	const index = Math.floor(Math.random() * getMarkedIndex());
	const length = 1 + Math.floor(Math.random() * 3);
	if (rows.value.length < ROW_COUNT || Math.random() > 0.5) {
		insert(index, length);
	} else {
		rows.value.splice(index, Math.min(length, getMarkedIndex() - index));
	}
};
watch(() => controls.interval, (interval) => {
	clearInterval(timer);
	timer = interval ? setInterval(updateRandomly, interval) : undefined;
});
watch(listKey, () => {
	isLocated = false;
	scroller = undefined;
	message.value = '';
});

// 右下角的性能读数：切换对照项后清零
window.$perf?.observe();
watch(controls, () => window.$perf?.reset());
onBeforeUnmount(() => {
	clearInterval(timer);
	window.$perf?.disconnect();
});
</script>

<style lang="scss">
.recycle-keep {
	position: fixed;
	inset: 0;
	display: flex;
	flex-direction: column;

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		padding: 12px 12px 0;
		align-items: center;

		.vc-select {
			width: 280px;
		}
	}

	&__message {
		margin: 12px 12px 0;
		line-height: 20px;
	}

	&__body {
		min-height: 0;
		margin: 12px;
		border: 1px solid var(--vc-border-color);
		flex: 1;

		&.is-external {
			overflow: auto;
		}

		&.is-horizontal {
			flex: none;
			height: 240px;
			white-space: nowrap;
		}

		&.is-external.is-horizontal {
			display: flex;
		}
	}

	&__list {
		height: 100%;
	}

	&__before {
		padding: 48px 16px;
		color: var(--vc-color-dark-lighter);
		flex: none;
	}

	&__item {
		padding: 8px 16px;
		line-height: 20px;
		border-bottom: 1px solid var(--vc-border-color);
		box-sizing: border-box;

		&.is-child {
			padding-left: 40px;
			color: var(--vc-color-dark-lighter);
		}

		&.is-added {
			background: var(--vc-background-color-primary-light);
		}

		&.is-marked {
			color: var(--vc-color-primary);
			box-shadow: inset 3px 0 var(--vc-color-primary);
		}

		.is-horizontal & {
			height: 100%;
			padding: 8px;
			white-space: normal;
			border-right: 1px solid var(--vc-border-color);
			border-bottom: 0;
		}
	}
}
</style>
