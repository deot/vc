<template>
	<div class="async-content-demo">
		<p class="async-content-demo__tip">
			用 Portal 打开的弹窗，在 onMounted 里请求数据。先加载再打开：数据已经在弹窗里，但图片、虚拟列表要显示后才定下高度；
			先打开再加载：耗时比动画短（80ms）时，内容在展开的途中变高。
			展开的窗口应始终跟着弹窗的高度，不裁掉内容，结束时不跳变。慢放只影响打开。
		</p>
		<div class="async-content-demo__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>
		<Button type="primary" @click="handleOpen">
			打开
		</Button>
	</div>
</template>

<script setup lang="jsx">
import { defineComponent, nextTick, onMounted, reactive, ref } from 'vue';
import { Modal } from '..';
import { Button } from '../../button';
import { Form, FormItem } from '../../form';
import { Image } from '../../image';
import { Input } from '../../input';
import { Portal } from '../../portal';
import { RecycleList } from '../../recycle-list';
import { Select } from '../../select';

const CONTROLS = [
	{
		key: 'order',
		label: '顺序',
		data: [{ value: 'load', label: '先加载再打开' }, { value: 'open', label: '先打开再加载' }]
	},
	{
		key: 'content',
		label: '内容',
		data: [
			{ value: 'list', label: '虚拟列表' },
			{ value: 'image', label: '图片' },
			{ value: 'form', label: '表单' },
			{ value: 'text', label: '文本（高度固定，对照）' }
		]
	},
	{
		key: 'delay',
		label: '请求耗时',
		data: [{ value: 300, label: '300ms' }, { value: 80, label: '80ms' }, { value: 1000, label: '1000ms' }]
	},
	{
		key: 'speed',
		label: '打开速度',
		data: [{ value: 1, label: '正常' }, { value: 0.1, label: '慢放 10 倍' }]
	}
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// 每次地址不同，不命中缓存
const createImage = () => `data:image/svg+xml,${encodeURIComponent(`
	<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400">
		<!-- ${Math.random()} -->
		<rect width="300" height="400" fill="#5495f6" />
		<rect y="360" width="300" height="40" fill="#f5a623" />
	</svg>
`)}`;

const fetchData = async (delay) => {
	await sleep(delay);
	return {
		image: createImage(),
		rows: Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: `条目 ${i + 1}` }))
	};
};

const CONTENTS = {
	list: ({ rows }) => (
		<RecycleList data={rows} disabled style="height: auto">
			{{ default: ({ row }) => <div style="height: 40px; line-height: 40px">{row.name}</div> }}
		</RecycleList>
	),
	image: ({ image }) => <Image src={image} style="width: 300px" />,
	form: ({ rows }) => (
		<Form model={{}} labelWidth="auto">
			{rows.slice(0, 7).map(row => <FormItem key={row.id} label={row.name}><Input /></FormItem>)}
		</Form>
	),
	text: ({ rows }) => rows.map(row => <div key={row.id} style="height: 40px; line-height: 40px">{row.name}</div>)
};

const Wrapper = defineComponent({
	props: { order: String, content: String, delay: Number, speed: Number },
	emits: ['portal-fulfilled'],
	setup(props, { emit }) {
		const isActive = ref(false);
		const data = ref(null);

		const load = async () => {
			data.value = await fetchData(props.delay);
		};
		const open = async () => {
			isActive.value = true;
			await nextTick();
			document.getAnimations().forEach(item => (item.playbackRate = props.speed));
		};

		onMounted(async () => {
			const steps = props.order === 'load' ? [load, open] : [open, load];
			for (const step of steps) await step();
		});

		return () => (
			<Modal v-model={isActive.value} title="标题" size="small" onClose={() => emit('portal-fulfilled')}>
				{data.value && CONTENTS[props.content](data.value)}
			</Modal>
		);
	}
});

const AsyncModal = new Portal(Wrapper);

// 不返回弹层：它可以被 await，Button 会一直显示加载中直到弹窗关闭
const handleOpen = () => {
	AsyncModal.popup({ ...controls });
};
</script>

<style lang="scss">
.async-content-demo {
	padding: 40px;

	&__tip {
		max-width: 900px;
		color: #666;
	}

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 24px;

		.vc-select {
			width: 240px;
		}
	}
}
</style>
