import { watch, nextTick } from 'vue';
import type { Ref } from 'vue';
import { useKeyboard } from '@deot/vc-hooks';
import { isEditableTarget } from '@deot/vc-shared';
import { isInArea, getAreaNode } from '../popover/utils';
import { findFocusable, trapFocus } from '../_internal/focus';
import type { useTour } from './use-tour';

export const useTourKeyboard = (tour: ReturnType<typeof useTour>, card: Ref<HTMLElement | undefined>) => {
	const focusCard = () => card.value?.focus({ preventScroll: true });
	// 焦点在卡片或目标打开的子弹层（挂 body，如 Select 下拉的搜索框）内时，返回其在卡片/目标内的触发节点
	const getPopupOrigin = (node: Node) => {
		for (const area of [card.value, tour.element.value]) {
			const origin = area && getAreaNode(node, area);
			if (origin) return origin === node ? null : origin;
		}
		return null;
	};
	// 回到触发控件：触发节点本身不可聚焦时取其内第一个可聚焦节点
	const focusOrigin = (origin: Node) => {
		const control = origin instanceof Element ? findFocusable(origin) : undefined;
		control ? control.focus({ preventScroll: true }) : focusCard();
	};
	const handleTab = (event: KeyboardEvent) => {
		if (!tour.options.value.mask || !card.value) return false;
		const target = tour.options.value.disableActiveInteraction ? null : tour.element.value;
		return trapFocus(event, target ? [card.value, target] : [card.value]);
	};
	const handleKeyboard = (event: KeyboardEvent) => {
		if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return false;
		if (event.key === 'Tab') return handleTab(event);
		const origin = event.target instanceof Node ? getPopupOrigin(event.target) : null;
		if (event.key === 'Escape') {
			// 焦点在子弹层内时先回到触发控件，不关闭引导
			if (origin) focusOrigin(origin);
			else if (!event.repeat && tour.options.value.escClosable) void tour.handleClose('esc');
			return true;
		}
		// 输入区与子弹层内的方向键交给其自身处理
		if (!tour.options.value.keyboard || isEditableTarget(event.target) || origin || event.shiftKey) return false;
		if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
			if (!event.repeat) void tour.handleAction(event.key === 'ArrowRight' ? 'next' : 'previous', 'keyboard', event);
			return true;
		}
		return false;
	};
	// 触发节点在卡片或目标内的子弹层（挂 body，如 Select 下拉的搜索框）视为在其内，见 isInArea
	const handleFocus = (event: FocusEvent) => {
		const isInsideCard = !!card.value && isInArea(event, card.value);
		const isInsideElement = !!tour.element.value && isInArea(event, tour.element.value);
		if (isInsideCard) return;
		if ((tour.options.value.disableActiveInteraction && isInsideElement) || (tour.options.value.mask && !isInsideElement)) focusCard();
	};
	useKeyboard({ enabled: () => tour.isActive.value, handler: handleKeyboard, flush: 'post' });

	watch(
		() => tour.isActive.value,
		(isActive, _, onCleanup) => {
			if (!isActive) return;
			document.addEventListener('focusin', handleFocus, true);
			onCleanup(() => document.removeEventListener('focusin', handleFocus, true));
		},
		{ flush: 'post' }
	);

	// 打开、切步与目标交互变化后，焦点回到卡片
	watch(
		[() => tour.isActive.value, () => tour.current.value, () => tour.element.value, () => tour.options.value.disableActiveInteraction],
		async () => {
			await nextTick();
			tour.isActive.value && focusCard();
		},
		{ flush: 'post' }
	);
};
