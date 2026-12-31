<!-- 聊天消息列表：打开停在最新一条，向上滚动加载历史；停在底部时列表自动跟随新消息，看历史时画面不动、只提示未读条数，当天的日期停在顶部 -->
<template>
	<div class="recycle-chat">
		<div class="recycle-chat__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<div class="recycle-chat__panel">
			<div class="recycle-chat__body">
				<!-- data 从旧到新排列，最新一条在底部；历史由 loadHistory 直接插到 data 的头部 -->
				<RecycleList
					ref="list"
					class="recycle-chat__list"
					inverted
					primary-key="id"
					:data="rows"
					:load-data="loadHistory"
					:sticky="isDate"
					@scroll="handleScroll"
				>
					<template #default="{ row }">
						<div v-if="isDate({ row })" class="recycle-chat__date"><span>{{ row.date }}</span></div>
						<div v-else class="recycle-chat__row">
							<div class="recycle-chat__message" :class="{ 'is-self': row.isSelf }">
								<div class="recycle-chat__avatar">{{ row.isSelf ? '我' : '友' }}</div>
								<div class="recycle-chat__bubble">
									<!-- 没有声明尺寸的图片：加载后才撑开 -->
									<img v-if="row.image" :src="row.image" alt="">
									<template v-else>{{ row.text }}</template>
								</div>
							</div>
						</div>
					</template>
					<template #complete>没有更早的消息</template>
				</RecycleList>
				<Button v-if="!isAtEnd" class="recycle-chat__latest" type="primary" size="small" @click="scrollToLatest">
					{{ unread ? `${unread} 条新消息` : '回到底部' }}
				</Button>
			</div>
			<div class="recycle-chat__footer">
				<Input v-model="draft" placeholder="输入消息，按回车发送" @keydown="handleKeydown" />
				<Button type="primary" :disabled="!draft.trim()" @click="handleSend">发送</Button>
			</div>
		</div>
	</div>
</template>
<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { RecycleList } from '..';
import { Button } from '../../button';
import { Input } from '../../input';
import { Select } from '../../select';

// 对照项：每项一个 Select
const CONTROLS = [
	{ key: 'reply', label: '回复方式', data: [{ value: 'stream', label: '逐字输出' }, { value: 'whole', label: '整条' }, { value: 'none', label: '不回复' }] },
	{ key: 'incoming', label: '对方来消息', data: [{ value: 0, label: '关闭' }, { value: 2000, label: '每 2 秒一条' }, { value: 300, label: '每 0.3 秒一条' }] }
];
const PAGE_SIZE = 20;
const PAGE_COUNT = 6;
const TEXTS = [
	'好的',
	'这是一条长一些的消息，用来观察不同高度的气泡在列表里的排布',
	'收到，稍后回复',
	'较长的一段内容：第一句说明背景，第二句补充细节，第三句给出结论。气泡会换行显示，每条消息的高度都不同，滚动时按实际高度定位',
	'第一行\n第二行\n第三行'
];

const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const list = ref();
const messages = ref([]);
const draft = ref('');
const isAtEnd = ref(true);
const unread = ref(0);

const wait = time => new Promise(resolve => setTimeout(resolve, time));

const createImage = (seed) => {
	const size = `width="${160 + (seed % 3) * 20}" height="${100 + (seed % 4) * 30}"`;
	const rect = `<rect width="100%" height="100%" fill="hsl(${seed * 47 % 360} 60% 70%)"/>`;
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${size}>${rect}</svg>`)}`;
};
// 每天 12 条消息
const getDate = (id) => {
	const date = new Date(2026, 0, 1 + Math.floor(id / 12));
	return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
};
// 序号由旧到新递增，历史消息为负数
const createMessage = (id) => {
	const seed = Math.abs(id);
	return {
		id,
		isSelf: seed % 3 === 0,
		text: TEXTS[seed % TEXTS.length],
		image: seed % 11 === 5 ? createImage(seed) : '',
		date: getDate(id)
	};
};

// 每天的第一条消息之前加一行日期
const isDate = ({ row }) => row.type === 'date';
const rows = computed(() => messages.value.flatMap((message, index) => {
	const { date } = message;
	const isFirst = date !== messages.value[index - 1]?.date;
	return isFirst ? [{ type: 'date', id: `date-${date}`, date }, message] : [message];
}));

let oldest = 0;
let newest = 0;
const loadHistory = async ({ page }) => {
	await wait(600);
	const history = Array.from({ length: PAGE_SIZE }, (_, index) => createMessage(oldest - PAGE_SIZE + index));
	oldest -= PAGE_SIZE;
	messages.value = [...history, ...messages.value];
	return { data: [], finished: page === PAGE_COUNT };
};

const append = (message) => {
	messages.value = [...messages.value, { ...createMessage(newest++), ...message }];
	!isAtEnd.value && unread.value++;
};

const handleScroll = ({ target: { scrollTop, scrollHeight, clientHeight } }) => {
	isAtEnd.value = scrollHeight - clientHeight - scrollTop <= 1;
	isAtEnd.value && (unread.value = 0);
};
// 到了底部，列表就会跟随之后的新消息
const scrollToLatest = () => list.value.scrollTo(list.value.scroller.wrapper.scrollHeight);

let isUnmounted = false;
const reply = async () => {
	if (controls.reply === 'none') return;
	await wait(500);
	const text = TEXTS[3];
	if (controls.reply === 'whole') return append({ isSelf: false, text, image: '' });

	append({ isSelf: false, text: '…', image: '' });
	const message = messages.value.at(-1);
	for (let i = 1; i <= text.length && !isUnmounted; i++) {
		message.text = text.slice(0, i);
		await wait(40);
	}
};
// 自己发送后总是回到底部
const handleSend = () => {
	const text = draft.value.trim();
	if (!text) return;
	draft.value = '';
	scrollToLatest();
	append({ isSelf: true, text, image: '' });
	reply();
};

// 用输入法时回车只是确认候选词，此时 keyCode 为 229
const handleKeydown = e => e.keyCode === 13 && handleSend();

let timer;
watch(() => controls.incoming, (interval) => {
	clearInterval(timer);
	timer = interval ? setInterval(() => append({ isSelf: false }), interval) : undefined;
});

// 右下角的性能读数：切换对照项后清零
window.$perf?.observe();
watch(controls, () => window.$perf?.reset());
onBeforeUnmount(() => {
	isUnmounted = true;
	clearInterval(timer);
	window.$perf?.disconnect();
});
</script>

<style lang="scss">
.recycle-chat {
	position: fixed;
	inset: 0;
	display: flex;
	flex-direction: column;

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		padding: 12px;

		.vc-select {
			width: 240px;
		}
	}

	&__panel {
		display: flex;
		width: calc(100% - 24px);
		max-width: 480px;
		min-height: 0;
		margin: 0 auto 12px;
		overflow: hidden;
		border: 1px solid var(--vc-border-color);
		border-radius: 12px;
		box-sizing: border-box;
		flex: 1;
		flex-direction: column;
	}

	&__body {
		position: relative;
		min-height: 0;
		background: var(--vc-background-color-light);
		flex: 1;
	}

	&__list {
		height: 100%;
	}

	&__row {
		padding: 8px 16px;
	}

	&__date {
		padding: 8px 0;
		text-align: center;

		span {
			display: inline-block;
			padding: 0 8px;
			font-size: 12px;
			line-height: 20px;
			color: var(--vc-color-dark-lighter);
			background: var(--vc-background-color-lightest);
			border-radius: 10px;
		}
	}

	&__message {
		display: flex;
		gap: 8px;

		&.is-self {
			flex-direction: row-reverse;
		}
	}

	&__avatar {
		width: 32px;
		height: 32px;
		font-size: 12px;
		line-height: 32px;
		text-align: center;
		background: var(--vc-background-color-lightest);
		border-radius: 50%;
		flex: none;
	}

	&__bubble {
		max-width: 70%;
		padding: 6px 12px;
		font-size: 14px;
		line-height: 20px;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
		background: var(--vc-background-color-lightest);
		border-radius: 8px;

		.is-self & {
			color: #fff;
			background: var(--vc-color-primary);
		}

		img {
			display: block;
			max-width: 100%;
			margin: 6px 0;
			border-radius: 4px;
		}
	}

	&__latest {
		position: absolute;
		bottom: 12px;
		left: 50%;
		transform: translateX(-50%);
	}

	&__footer {
		display: flex;
		gap: 8px;
		padding: 12px;
		background: var(--vc-background-color-lightest);
		border-top: 1px solid var(--vc-border-color);
	}
}
</style>
