<template>
	<div class="audit-stack">
		<div v-for="type in ['list', 'grid', 'group']" :key="type" class="audit-sample" :data-state="`${type} · 图片 / 视频 / 音频 / 文件 · hover`">
			<div class="audit-sample__label">{{ type }} · 图片 / 视频 / 音频 / 文件 · hover</div>
			<FilePreview :type="type" :previewable="false" :data="data" />
		</div>
		<div class="audit-sample" data-state="FilePreviewView · 当前项 · hover">
			<div class="audit-sample__label">FilePreviewView · 当前项 · hover</div>
			<div class="view">
				<FilePreviewView :data="data" />
			</div>
		</div>
		<div class="audit-sample" data-state="本地媒体">
			<div class="audit-sample__label">本地媒体</div>
			<div class="audit-stack">
				<input type="file" accept="audio/*,video/*" aria-label="选择本地媒体文件" @change="handleFile">
				<p class="audit-hint">{{ fileMessage }}</p>
				<div class="audit-row">
					<Button @click="handlePreview('image')">图片预览</Button>
					<Button @click="handlePreview('audio')">音频预览</Button>
					<Button @click="handlePreview('video')">视频预览</Button>
				</div>
			</div>
		</div>
	</div>
</template>
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { FilePreview, FilePreviewView, Button } from '@deot/vc';
import { svgImage } from '../sample';

const props = defineProps({ mobile: Boolean, overlayGeneration: Number });
const audioUrl = ref('');
const videoUrl = ref('');
const imageUrl = svgImage();
const urls = new Set();
const leaves = new Set();
const fileMessage = ref('可选择本地音视频检查真实播放；未选择时展示内容区与播放控件。');
const handleClose = () => {
	leaves.forEach(leaf => leaf.destroy());
	leaves.clear();
};
const handleFile = (event) => {
	const file = event.target.files?.[0];
	if (!file)
		return;
	const url = URL.createObjectURL(file);
	urls.add(url);
	if (file.type.startsWith('audio/'))
		audioUrl.value = url;
	else if (file.type.startsWith('video/'))
		videoUrl.value = url;
	fileMessage.value = `已选本地文件：${file.name}，不上传`;
};
const data = computed(() => [
	{ source: imageUrl, type: 'image', name: 'theme.svg', width: 320, height: 180 },
	{ source: videoUrl.value || 'data:video/mp4;base64,', type: 'video', name: '本地视频.mp4' },
	{ source: audioUrl.value || 'data:audio/wav;base64,', type: 'audio', name: '本地音频.wav' },
	{ source: 'data:text/plain,Theme', type: 'file', name: '说明.txt' }
]);
const handlePreview = (type) => {
	const leaf = FilePreview.open({
		data: data.value.filter(item => item.type === type),
		onClose: () => leaves.delete(leaf)
	});
	leaf?.destroy && leaves.add(leaf);
};
watch(() => props.overlayGeneration,
	handleClose);
onBeforeUnmount(() => { handleClose(); urls.forEach(url => URL.revokeObjectURL(url)); });
</script>
<style scoped>
.view {
	height: 280px;
}
</style>
