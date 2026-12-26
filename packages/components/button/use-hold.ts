import { onBeforeUnmount, ref, watch } from 'vue';

interface HoldOptions {
	// 按住的时长（毫秒），0 为不启用
	duration: () => number;
	// 为 true 时不开始计时；按住期间变为 true 时取消
	disabled: () => boolean;
}

const isPressKey = (e: KeyboardEvent) => e.key === 'Enter' || e.key === ' ';

/**
 * 长按确认：按住满时长后派发一次 click，中途松开、移出、失去焦点则取消
 *
 * 派发的是真实的 click（el.click()，detail 为 0），与普通点击走同一条路径：防抖、返回 Promise 时的加载状态、表单提交、链接跳转都有效。
 * 指针松开后浏览器自己派发的 click 由调用方在捕获阶段用 isPointerClick 判断并拦下
 * @param options ~
 * @returns 是否按住中、是否要拦下的 click、绑到按钮上的监听
 */
export const useHold = (options: HoldOptions) => {
	const isHolding = ref(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let unwatch: (() => void) | undefined;

	const cancel = () => {
		clearTimeout(timer);
		unwatch?.();
		isHolding.value = false;
	};

	const start = (e: Event) => {
		if (isHolding.value || options.disabled()) return;
		const el = e.currentTarget as HTMLElement;
		isHolding.value = true;
		timer = setTimeout(() => {
			cancel();
			el.click();
		}, options.duration());
		// 只在按住期间监听：按钮数量多，绝大多数没有开启长按
		unwatch = watch([options.duration, options.disabled], cancel);
	};

	const handlePointerdown = (e: PointerEvent) => {
		if (e.button !== 0) return;
		// 触摸会把指针锁定在按下的元素上，手指移出时收不到 pointerleave：解除锁定，与鼠标一致
		const target = e.target as Element;
		target.hasPointerCapture?.(e.pointerId) && target.releasePointerCapture(e.pointerId);
		start(e);
	};

	// 阻止默认行为：Enter 在按下时、空格在松开时，浏览器会自己派发 click
	const handleKeydown = (e: KeyboardEvent) => {
		if (!isPressKey(e)) return;
		e.preventDefault();
		!e.repeat && start(e);
	};
	const handleKeyup = (e: KeyboardEvent) => {
		if (!isPressKey(e)) return;
		e.preventDefault();
		cancel();
	};

	// 触屏长按会弹出系统菜单，打断手势
	const handleContextmenu = (e: Event) => {
		isHolding.value && e.preventDefault();
	};

	// 指针单击的 detail 为点击次数，至少为 1；按满时长后派发、读屏软件触发的为 0，放行
	const isPointerClick = (e: MouseEvent) => options.duration() > 0 && e.detail > 0;

	onBeforeUnmount(cancel);

	return {
		isHolding,
		isPointerClick,
		listeners: {
			onPointerdown: handlePointerdown,
			onPointerup: cancel,
			onPointerleave: cancel,
			onPointercancel: cancel,
			onKeydown: handleKeydown,
			onKeyup: handleKeyup,
			onBlur: cancel,
			onContextmenu: handleContextmenu
		}
	};
};
