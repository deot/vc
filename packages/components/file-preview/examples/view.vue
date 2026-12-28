<template>
	<div style="padding: 20px; background: var(--vc-background-color-lightest);">
		<p>FilePreviewView：放在容器里直接查看，宽高跟随父容器；切走再切回、换数据时，内嵌的文件不重新加载</p>
		<div class="toolbar">
			<label><input v-model="reversed" type="checkbox"> 倒序</label>
			<label><input v-model="appended" type="checkbox"> 追加两项</label>
			<button @click="current = 1">查看第 2 项</button>
			<button @click="visible = true">在 Modal 中查看</button>
			<label>
				fullscreen
				<Select v-model="fullscreen" :data="fullscreens" :clearable="false" style="width: 200px;" />
			</label>
			<span>当前：{{ current + 1 }} / {{ files.length }}</span>
		</div>
		<div class="compare">
			<div class="pane">
				<FilePreviewView v-model:current="current" :data="files" :fullscreen="fullscreen" />
			</div>
			<div class="pane">
				<FilePreviewView :data="references" :fullscreen="fullscreen" />
			</div>
		</div>

		<p>窄容器：操作换到第二行；只有一个文件时只显示名称</p>
		<div class="compare">
			<div class="pane is-narrow">
				<FilePreviewView :data="images" />
			</div>
			<div class="pane is-narrow">
				<FilePreviewView :data="archive" />
			</div>
		</div>

		<Modal v-model="visible" title="对照" :width="1000" :footer="false">
			<div class="pane">
				<FilePreviewView :data="files" :fullscreen="fullscreen" />
			</div>
		</Modal>
	</div>
</template>
<script setup>
import { computed, ref } from 'vue';
import { FilePreviewView } from '..';
import { Modal } from '../../modal';
import { Select } from '../../select';

const pdf = 'https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf';
const xlsx = 'https://samplefile.com/samples/download/document/xlsx/xlsx_formula_recalc_sample.xlsx/';

const current = ref(0);
const visible = ref(false);
const reversed = ref(false);
const appended = ref(false);
const fullscreen = ref('viewer');
const fullscreens = [
	{ value: 'viewer', label: 'viewer：全屏查看器' },
	{ value: 'native', label: 'native：浏览器原生全屏' },
	{ value: false, label: 'false：不显示按钮' }
];

const base = [
	{ source: 'https://dummyimage.com/1200x800/555/fff.png?text=1', name: '图片-1.png' },
	{ source: pdf, name: '示例文件-2026.pdf' },
	{ source: xlsx, type: 'file', name: '示例文件.xlsx' },
	{ source: 'https://dummyimage.com/600x1800/2d8cf0/fff.png?text=2', name: '图片-2.png' }
];
const extra = [
	'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
	{ source: 'https://example.com/files/archive.zip', name: '压缩包.zip' }
];
const files = computed(() => {
	const list = appended.value ? [...base, ...extra] : base;
	return reversed.value ? [...list].reverse() : list;
});

const references = [
	{ source: 'https://dummyimage.com/900x900/1db88c/fff.png?text=a', name: '参考图.png' },
	{ source: pdf, name: '参考文件.pdf' }
];
const images = [1, 2, 3, 4, 5, 6].map(value => ({
	source: `https://dummyimage.com/800x600/555/fff.png?text=${value}`,
	name: `图片-${value}.png`
}));
const archive = extra.slice(1);
</script>
<style scoped>
.toolbar {
	display: flex;
	align-items: center;
	gap: 12px;
	margin-bottom: 12px;
}

.compare {
	display: flex;
	gap: 16px;
}

.pane {
	height: 480px;
	min-width: 0;
	flex: 1;
	border: 1px solid var(--vc-border-color);
}

.pane.is-narrow {
	height: 320px;
	flex: 0 0 280px;
}
</style>
