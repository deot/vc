import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue';
import type { Ref, Slot } from 'vue';
import { useKeyboard, useUid } from '@deot/vc-hooks';
import { IS_SERVER, isEditableTarget } from '@deot/vc-shared';
import { hasCustomerValue } from '../customer/utils';
import { canMoveFocus, saveFocus, trapFocus } from './focus';

export interface UseDialogOptions {
	isActive: Ref<boolean>;
	// 弹窗的面板：打开时获得焦点
	element: Readonly<Ref<HTMLElement | undefined>>;
	// 是否挡住页面（有蒙层）：为 true 时 Tab 只在弹窗内循环
	isModal: () => boolean;
}

/**
 * 弹窗的焦点与语义，Modal / MModal / Drawer / MPopup（含 MDrawer 等基于它的组件）与 FilePreview 的查看器共用
 * 	- 打开：焦点移到面板；已在面板内（如内容自动聚焦）时不动；没有蒙层且用户正在输入时也不动
 * 	- 打开期间：有蒙层时 Tab 只在面板及从中打开的弹层内循环
 * 	- 关闭：焦点还在面板内（或已丢失）时回到打开前的位置，已被移到别处时不动
 * @param options ~
 * @param options.isActive 是否打开
 * @param options.element 面板
 * @param options.isModal 是否有蒙层
 * @returns getAttrs：面板与标题区的属性
 */
export const useDialog = ({ isActive, element, isModal }: UseDialogOptions) => {
	const titleId = useUid('vc-dialog-title');
	let restore: (() => void) | undefined;

	// v-show 在同一轮更新的最后才让面板显示，隐藏的节点不能聚焦：等这一轮结束
	const enter = async () => {
		await nextTick();
		const el = element.value;
		const active = document.activeElement;
		if (!isActive.value || !el || el.contains(active) || (!isModal() && isEditableTarget(active))) return;
		el.focus({ preventScroll: true });
	};

	const leave = () => {
		canMoveFocus(element.value) && restore?.();
		restore = undefined;
	};

	// 同步记录：此时面板还没渲染，其中的内容还没有自动聚焦
	watch(isActive, v => v && !IS_SERVER && (restore = saveFocus()), { flush: 'sync', immediate: true });
	watch(isActive, v => (v ? enter() : leave()), { flush: 'post' });
	onMounted(enter);
	// 打开时直接卸载
	onBeforeUnmount(leave);

	useKeyboard({
		enabled: () => isActive.value && isModal(),
		flush: 'post',
		handler: (e: KeyboardEvent) => {
			if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey || !element.value) return false;
			return trapFocus(e, [element.value]);
		}
	});

	/**
	 * 文字标题直接作为名称；插槽、渲染函数等由标题区的内容命名
	 * @param title 标题
	 * @param header 替换标题的插槽
	 * @param hasHeader 是否渲染标题区
	 * @returns panel：面板的属性；header：标题区的属性
	 */
	const getAttrs = (title: unknown, header?: Slot, hasHeader = true) => {
		const isText = !header && typeof title === 'string' && !!title;
		const isLabelled = hasHeader && !isText && (!!header || hasCustomerValue(title));
		return {
			panel: {
				'role': 'dialog',
				'aria-modal': isModal() || undefined,
				'aria-label': isText ? title : undefined,
				'aria-labelledby': isLabelled ? titleId : undefined,
				'tabindex': -1
			},
			header: { id: isLabelled ? titleId : undefined }
		};
	};

	return { getAttrs };
};
