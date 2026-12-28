import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import type { SetupContext } from 'vue';
import { Resize } from '@deot/helper-resize';
import { useKeyboard } from '@deot/vc-hooks';
import { isEditableTarget } from '@deot/vc-shared';
import { useTabsScroll } from '../../tabs/use-tabs-scroll';
import { useControlled } from '../../vc/controlled';
import { defineEvents } from '../../vc/events';
import { open } from '../open';
import { normalize, resolveCurrent } from '../utils';
import { useStage } from '../viewer/use-stage';
import type { Size } from '../viewer/utils';
import type { Props } from './file-preview-view-props';
import { useFullscreen } from './use-fullscreen';

interface Events {
	'update:current': [index: number];
}

export const emits = defineEvents<Events>({ 'update:current': null });

/**
 * 容器内的文件查看：切换、缩放与全屏查看器共用（见 viewer/use-stage），没有开合、蒙层与纵向拖动关闭
 * @param props ~
 * @param context ~
 * @returns ~
 */
export const useFilePreviewView = (props: Props, context: SetupContext<typeof emits>) => {
	const { emit } = context;
	const instance = getCurrentInstance()!;
	const root = shallowRef<HTMLElement>();
	const body = shallowRef<HTMLElement>();
	const scroller = ref<any>(null);
	const viewport = shallowRef<Size>({ w: 0, h: 0 });

	const data = computed(() => normalize(props.data));
	const controlled = useControlled(props, 'current');
	const current = computed(() => resolveCurrent(data.value, controlled.current.value));

	const change = (index: number) => {
		if (index === current.value) return;
		controlled.set(index);
		emit('update:current', index);
	};

	const stage = useStage({
		data: () => data.value,
		current: () => current.value,
		change,
		viewport
	});

	// 滚轮只在图片上用于缩放，其余页不拦截页面滚动
	const listeners = computed(() => (
		stage.row.value?.type === 'image' ? stage.listeners : { ...stage.listeners, onWheel: void 0 }
	));

	const scroll = useTabsScroll({
		scroller,
		vertical: () => false,
		getActiveItem: () => scroller.value?.content?.children[current.value],
		align: 'center'
	});

	// 隐藏期间（如父级 v-show）量到 0，保留原来的尺寸
	const measure = () => {
		const { clientWidth: w = 0, clientHeight: h = 0 } = body.value || {};
		const { w: prevW, h: prevH } = viewport.value;
		if (!w || !h || (w === prevW && h === prevH)) return;
		viewport.value = { w, h };
		void nextTick(() => scroll.scrollToActive(false));
	};

	// 最近一次点按或聚焦是否在组件内。不用 focusout 判断：聚焦的按钮随切换移除、禁用时不一定派发
	const isActive = ref(false);
	const refreshActive = (e: Event) => {
		isActive.value = !!root.value?.contains(e.target as Node);
	};

	onMounted(() => {
		Resize.on(body.value!, measure);
		measure();
		document.addEventListener('pointerdown', refreshActive, true);
		document.addEventListener('focusin', refreshActive, true);
	});
	onBeforeUnmount(() => {
		body.value && Resize.off(body.value, measure);
		document.removeEventListener('pointerdown', refreshActive, true);
		document.removeEventListener('focusin', refreshActive, true);
	});

	watch(stage.activeKey, () => scroll.scrollToActive(), { flush: 'post' });

	const { isFullscreen, toggle } = useFullscreen(root);

	// 从正在看的图片放大；放大过的图片超出了容器，和其他类型一样从整个查看区开始
	const openViewer = () => {
		const slide = stage.element.value?.querySelector('.is-active');
		const image = stage.activeImage.value;
		const rows = data.value;
		slide?.querySelectorAll<HTMLMediaElement>('video, audio').forEach(media => media.pause());
		open({
			data: rows,
			current: current.value,
			instance,
			triggerElement: (image && !image.isZoomed && slide?.querySelector('.vc-image-slide__media')) || slide,
			// 关闭动画开始时就切到最后看的那一项，露出来的已经是它；期间数据换了则不动
			onLeave: index => data.value[index]?.source === rows[index].source && change(index)
		});
	};

	// 已经在原生全屏里时总是退出
	const toggleFullscreen = () => {
		if ((isFullscreen.value || props.fullscreen === 'native') && toggle()) return;
		openViewer();
	};

	// 正在使用本组件时才处理按键；处理过的不再传给外层，如弹层的 Esc、页面自己的左右键
	const handleKeyboard = (e: KeyboardEvent) => {
		if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || isEditableTarget(e.target)) return false;
		if (e.key === 'Escape' && isFullscreen.value) {
			toggle();
			return true;
		}
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			void stage.go(e.key === 'ArrowLeft' ? -1 : 1);
			return isFullscreen.value || stage.count.value > 1;
		}
		return false;
	};
	useKeyboard({ enabled: () => isActive.value || isFullscreen.value, handler: handleKeyboard });

	return {
		root,
		body,
		scroller,
		data,
		stage,
		listeners,
		instance,
		isFullscreen,
		toggleFullscreen,
		change
	};
};
