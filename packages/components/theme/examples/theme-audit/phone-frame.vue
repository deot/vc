<template>
	<div ref="stage" class="audit-phone-stage">
		<div
			class="audit-phone" :style="{ width: width === 'auto' ? '100%' : `${width}px` }"
			@pointerdown.capture="handlePlace" @click.capture="handlePlace" @keydown.capture="handlePlace"
		>
			<div class="audit-phone__bar">
				<span>宽度</span>
				<RadioGroup v-model="width" type="capsule" size="mini" aria-label="预览宽度">
					<Radio v-for="item in WIDTHS" :key="item" :value="item">{{ item }}</Radio>
				</RadioGroup>
				<span>{{ rem }}</span>
			</div>
			<div ref="viewport" class="audit-phone__viewport" :style="{ '--vc-rem': width === 'auto' ? AUTO_REM : `${width / 750}px` }">
				<div class="audit-phone__screen"><slot v-if="ready" /></div>
				<div ref="overlay" class="audit-phone__overlay" />
			</div>
		</div>
	</div>
</template>
<script setup>
import { onBeforeUnmount, onBeforeUpdate, onMounted, ref } from 'vue';
import { Resize } from '@deot/helper-resize';
import { Radio, RadioGroup } from '@deot/vc';
import { placePortal, restorePortal } from './portal-host';

const WIDTHS = ['auto', 375, 414, 480, 750];
// 与组件库默认值一致：750 稿铺满宽度，480 宽封顶；这里以手机框代替视口
const AUTO_REM = 'min(100cqw / 750, 0.64px)';

const stage = ref();
const viewport = ref();
const overlay = ref();
const width = ref(375);
const rem = ref('');
const ready = ref(false);

// 框内的操作打开的弹层挂到框内
const handlePlace = () => placePortal(overlay.value);

const handleResize = () => {
	rem.value = `${Number(parseFloat(getComputedStyle(viewport.value).getPropertyValue('--vc-rem')).toFixed(3))}px`;
};

onMounted(() => {
	// 卡片放不下 375 时改为跟随卡片宽度
	stage.value.clientWidth < 375 && (width.value = 'auto');
	Resize.on(viewport.value, handleResize);
	ready.value = true;
});
// 框内组件初始化时从弹层挂载点读取 --vc-rem，内容等挂载点就绪后再渲染
onBeforeUpdate(handlePlace);
onBeforeUnmount(() => {
	restorePortal();
	Resize.off(viewport.value, handleResize);
});
</script>
