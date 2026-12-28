import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { Ref } from 'vue';

/**
 * 浏览器原生全屏：元素不离开原来的位置，里面的 iframe 不会重新加载
 * @param element 全屏的元素
 * @returns isFullscreen 该元素是否正在全屏；toggle 进入或退出，不可用（iPhone 与未授权的 iframe 里）时返回 false
 */
export const useFullscreen = (element: Ref<HTMLElement | undefined>) => {
	const isFullscreen = ref(false);

	const refresh = () => {
		isFullscreen.value = !!element.value && document.fullscreenElement === element.value;
	};

	const toggle = () => {
		if (!document.fullscreenEnabled) return false;
		const pending = isFullscreen.value ? document.exitFullscreen() : element.value?.requestFullscreen();
		// 浏览器拒绝时（如没有用户操作）保持原样
		pending?.catch(() => {});
		return true;
	};

	onMounted(() => document.addEventListener('fullscreenchange', refresh));
	onBeforeUnmount(() => document.removeEventListener('fullscreenchange', refresh));

	return { isFullscreen, toggle };
};
