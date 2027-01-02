import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, shallowRef } from 'vue';
import { useKeyboard, useScrollbar } from '@deot/vc-hooks';
import { isEditableTarget } from '@deot/vc-shared';
import type { GestureTapEvent } from '@deot/vc-hooks';
import { VcInstance } from '../../vc';
import { useDialog } from '../../_internal/use-dialog';
import type { RevealExposed } from './reveal';
import type { Props } from './viewer-props';
import { useStage } from './use-stage';
import type { Slide } from './use-stage';
import { reflow, thumbnailOf, waitTransition } from './utils';
import type { Size } from './utils';

/**
 * 全屏查看器：开合、蒙层与弹层焦点；切换、缩放见 use-stage
 * @param props ~
 * @param onFulfilled 关闭动画结束后
 * @returns ~
 */
export const useViewer = (props: Props, onFulfilled: () => void) => {
	const root = shallowRef<HTMLElement>();
	const openedIndex = props.current;
	const current = ref(openedIndex);
	const isNavigated = ref(false);
	const isOpen = ref(false);
	// 打开的那一项还在等就位：蒙层先淡入，中间显示加载中，开始放大时收起
	const isLoading = ref(false);
	let isWaiting = false;
	let isMounted = false;
	const isIdle = ref(false);
	const isVisible = ref(true);
	const viewport = ref<Size>({ w: window.innerWidth, h: window.innerHeight });
	let isClosing = false;

	useScrollbar(isVisible);

	// 点图片以外的点按：触屏点图片切换工具栏；点空白（蒙层）一律关闭，文件信息栏除外
	const handleTap = ({ target }: GestureTapEvent, isMedia: boolean) => {
		if (isMedia) {
			isIdle.value = !isIdle.value;
			return;
		}
		if (target instanceof Element && target.closest('.vc-file-slide__meta')) return;
		void close();
	};

	const stage = useStage({
		data: () => props.data,
		current: () => current.value,
		change: index => current.value = index,
		viewport,
		isLocked: () => isClosing,
		beforeGo: () => {
			isNavigated.value = true;
			// 打开的那一项还在加载时切走：不再等它，直接整层打开
			isWaiting = false;
			isLoading.value && (isLoading.value = false, isOpen.value = true);
		},
		close: () => void close(),
		tap: handleTap
	});

	// 各页的开合，按页登记；自定义页没有
	const reveals = shallowReactive(new Map<string, RevealExposed>());
	const registerReveal = (key: string, vm: unknown) => {
		vm ? reveals.set(key, vm as RevealExposed) : reveals.delete(key);
	};
	const activeReveal = () => reveals.get(stage.activeKey.value);

	// 打开的那一项用打开时取好的起点，其余项用各自的 element
	const triggerElementOf = (index: number) => (
		index === openedIndex ? props.triggerElement : props.data[index]?.element
	) ?? null;
	// 打开的那一项、还没切换过：画面就位后从触发元素放大
	const isAnimated = (index: number) => index === openedIndex && !isNavigated.value;
	const placeholderOf = ({ index }: Slide) => {
		const enabled = props.placeholder ?? VcInstance.options.FilePreview?.imageOptions?.placeholder !== false;
		return enabled && isAnimated(index) ? thumbnailOf(triggerElementOf(index)) : void 0;
	};
	// 有触发元素时从它放大，蒙层跟着淡入；否则整层淡入。缩不回去时改为整层淡出
	const isZoom = ref(!!triggerElementOf(openedIndex));

	const classes = computed(() => [
		'vc-file-viewer',
		{
			'vcm-file-viewer': props.mobile,
			'is-zoom': isZoom.value,
			'is-open': isOpen.value,
			'is-loading': isLoading.value,
			'is-idle': isIdle.value,
			'is-dragging': stage.isDragging.value
		}
	]);
	const bgStyle = computed(() => (stage.dim.value < 1 ? { '--vc-file-viewer-dim': stage.dim.value } : void 0));

	// 开合过渡开始的那一拍：蒙层、工具栏和画面一起动
	const handleAnimate = () => {
		isOpen.value = !isClosing;
		isWaiting = false;
		isLoading.value = false;
	};

	// 挂载、插入文档后再显示：先读一次布局，蒙层才会从接近透明淡入，而不是一出现就压暗
	const showLoading = () => {
		if (!isWaiting || isClosing || isOpen.value) return;
		reflow(root.value);
		isLoading.value = true;
	};

	const handleWait = () => {
		isWaiting = true;
		isMounted && showLoading();
	};

	const close = async () => {
		if (isClosing) return;
		isClosing = true;
		stage.cancel();
		props.onLeave?.(current.value);
		// 切换途中关闭：舞台停在此刻画到的位置（铺满根元素，两者盒子之差就是位移），渲染后再按这里量；
		// 留在原来的一项，缩回它的触发元素
		if (stage.isSliding.value && stage.element.value && root.value) {
			const now = stage.element.value.getBoundingClientRect();
			const box = root.value.getBoundingClientRect();
			stage.stop({ x: now.left - box.left, y: now.top - box.top });
			await nextTick();
		}
		// 拖动停在哪就从哪缩回：舞台不归零，窗口和画面按当前的位置量；缩不回去（没有触发元素或量不到）时淡出
		const reveal = activeReveal();
		reveal && stage.activeImage.value?.straighten();
		// 还在加载、没放大过的：整层淡出
		const leaving = !isLoading.value && reveal?.leave();
		if (leaving) {
			await leaving;
		} else {
			isZoom.value = false;
			isOpen.value = false;
			isWaiting = false;
			isLoading.value = false;
			await waitTransition(root.value);
		}
		isVisible.value = false;
		props.onClose?.();
		onFulfilled();
	};

	// 由统一的 Keyboard 分发：查看器开在弹层上时，Esc 只关闭查看器
	const handleKeyboard = (e: KeyboardEvent) => {
		if (e.isComposing || isEditableTarget(e.target)) return false;
		if (e.key === 'Escape') {
			void close();
			return true;
		}
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			void stage.go(e.key === 'ArrowLeft' ? -1 : 1);
			return true;
		}
		return false;
	};

	useKeyboard({ enabled: () => isVisible.value, handler: handleKeyboard, flush: 'post' });
	const dialog = useDialog({ isActive: isVisible, element: root, isModal: () => true });

	const handleResize = () => {
		viewport.value = { w: window.innerWidth, h: window.innerHeight };
	};

	onMounted(async () => {
		window.addEventListener('resize', handleResize);
		// Portal 挂载完才把节点插入文档：插入后再聚焦；从元素放大时由 Reveal 在放大那一拍打开
		await nextTick();
		isMounted = true;
		root.value?.querySelector<HTMLElement>('.vc-file-viewer__close')?.focus();
		if (isZoom.value && activeReveal()) return showLoading();
		reflow(root.value);
		isOpen.value = true;
	});

	onBeforeUnmount(() => {
		window.removeEventListener('resize', handleResize);
	});

	return {
		root,
		dialog,
		stage,
		classes,
		bgStyle,
		isLoading,
		isAnimated,
		triggerElementOf,
		placeholderOf,
		registerReveal,
		close,
		handleAnimate,
		handleWait
	};
};
