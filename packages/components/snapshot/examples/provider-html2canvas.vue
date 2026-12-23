<template>
	<div class="demo">
		<div class="demo__row">
			<Button @click="isCanvas = !isCanvas">引擎：{{ isCanvas ? 'html2canvas' : 'snapdom' }}</Button>
			<Button @click="handleGenerate()">默认格式</Button>
			<Button @click="handleGenerate('png')">PNG</Button>
			<Button @click="handleGenerate('jpg')">JPG</Button>
			<Button @click="handleGenerate('svg')">SVG</Button>
			<Button @click="handleDownload">下载 PNG</Button>
		</div>
		<p class="demo__result">{{ status }}</p>
		<Snapshot
			ref="target"
			:provider="isCanvas ? html2canvasProvider : snapdomProvider"
			@ready="handleReady"
		>
			<div class="demo__card">
				<strong>条目统计</strong>
				<p class="demo__text">已完成 3 项，共 12 条记录。</p>
				<div class="demo__row">
					<Button type="primary">主要按钮</Button>
					<Tag>标签</Tag>
					<RadioGroup model-value="A" type="button">
						<Radio value="A">选项一</Radio>
						<Radio value="B">选项二</Radio>
					</RadioGroup>
				</div>
				<div class="demo__mix">color-mix 背景</div>
			</div>
		</Snapshot>
		<img v-if="src" :src="src" alt="快照" class="demo__preview">
	</div>
</template>
<script setup>
import { ref } from 'vue';
import { Snapshot, snapdomProvider } from '..';
import { Button } from '../../button';
import { Radio, RadioGroup } from '../../radio';
import { Tag } from '../../tag';

let loader;
// 不进依赖：从 CDN 加载固定版本。html2canvas 1.4.1 不支持 color() 等颜色函数，用接口相同的 html2canvas-pro
const load = () => {
	loader ||= import('https://unpkg.com/html2canvas-pro@2.6.9/dist/html2canvas-pro.esm.js').then(module => module.default);
	return loader;
};

/**
 * html2canvas 的 Provider：只提供画布，toDataURL 与 download 由组件基于画布导出
 * @returns ~
 */
const html2canvasProvider = async () => {
	const html2canvas = await load();
	return {
		dependencies: { html2canvas },
		capture: async ({ el, options }) => {
			const canvas = await html2canvas(el, options);
			return { instance: canvas, toCanvas: async () => canvas };
		}
	};
};

const target = ref();
const isCanvas = ref(true);
const src = ref('');
const status = ref('正在加载截图依赖…');

const handleReady = ({ dependencies }) => {
	status.value = `已就绪：${Object.keys(dependencies).join('、')}`;
};

const handleGenerate = async (type) => {
	try {
		src.value = await target.value.toDataURL(type);
		status.value = `已生成 ${src.value.slice(5, src.value.search(/[;,]/))}`;
	} catch (e) {
		status.value = e.message;
	}
};

const handleDownload = async () => {
	try {
		await target.value.download({ format: 'png', filename: 'snapshot' });
		status.value = '已下载';
	} catch (e) {
		status.value = e.message;
	}
};
</script>
<style scoped>
.demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
	padding: 16px;
}

.demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.demo__card {
	display: flex;
	flex-direction: column;
	gap: 12px;
	width: 420px;
	padding: 20px;
	color: #243248;
	background: #edf4ff;
	border-radius: 12px;
}

.demo__text,
.demo__result {
	margin: 0;
}

.demo__mix {
	padding: 8px;
	background: color-mix(in srgb, #456cf6 30%, transparent);
	border-radius: 4px;
}

.demo__preview {
	max-width: 420px;
}
</style>
