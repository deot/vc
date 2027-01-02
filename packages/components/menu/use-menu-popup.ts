import { nextTick, shallowRef } from 'vue';
import type { MenuValue } from './types';
import { useKeyboard } from '@deot/vc-hooks';
import { findAdjacent, findFocusable, moveFocus } from '../_internal/focus';

const hasModifier = (e: KeyboardEvent) => e.isComposing || e.ctrlKey || e.metaKey || e.altKey;

// 弹出方向 → 进入、离开面板的方向键
const KEYS: Record<string, [string, string?]> = {
	right: ['ArrowRight', 'ArrowLeft'],
	left: ['ArrowLeft', 'ArrowRight'],
	bottom: ['ArrowDown'],
	top: ['ArrowUp']
};

type Options = {
	getTrigger: (id: MenuValue) => HTMLElement | null | undefined;
	getPlacement: (id: MenuValue) => string;
};

/**
 * 弹出面板的显隐与键盘：同时只开一个，焦点进入面板后用方向键移动，离开时回到触发它的那一项
 * @param options ~
 * @param options.getTrigger 触发弹出的可点元素
 * @param options.getPlacement 弹出方向
 * @returns ~
 */
export const useMenuPopup = ({ getTrigger, getPlacement }: Options) => {
	const popupId = shallowRef<MenuValue>();
	const panels = new Map<MenuValue, HTMLElement>();
	const getKeys = (id: MenuValue) => KEYS[getPlacement(id).split('-')[0]] || KEYS.right;

	// 用键盘打开：面板就绪后聚焦第一项
	let isPending = false;
	const enter = async () => {
		if (!isPending) return;
		isPending = false;
		// 面板在就绪后的下一次渲染才显示；此时还没有定位，聚焦不能带动页面滚动
		await nextTick();
		const panel = panels.get(popupId.value!);
		panel && findFocusable(panel)?.focus({ preventScroll: true });
	};

	const open = (id: MenuValue, isFocus = false) => {
		isPending = isFocus;
		if (popupId.value === id) {
			void enter();
			return;
		}
		popupId.value = id;
	};

	const close = () => {
		const id = popupId.value;
		if (id === void 0) return;
		const isInside = panels.get(id)?.contains(document.activeElement);
		isPending = false;
		popupId.value = void 0;
		isInside && getTrigger(id)?.focus({ preventScroll: true });
	};

	const handleVisibleChange = (id: MenuValue, visible: boolean) => {
		if (visible) {
			popupId.value = id;
		} else if (popupId.value === id) {
			close();
		}
	};

	/**
	 * 触发项上的按键：朝弹出方向的方向键打开面板并进入
	 * @param id ~
	 * @param e ~
	 */
	const handleKeydown = (id: MenuValue, e: KeyboardEvent) => {
		if (hasModifier(e) || e.key !== getKeys(id)[0]) return;
		e.preventDefault();
		open(id, true);
	};

	// 打开期间：由统一的 Keyboard 分发，后打开的弹层先处理
	const handlePanelKeydown = (e: KeyboardEvent) => {
		const id = popupId.value!;
		const panel = panels.get(id);
		const active = document.activeElement as HTMLElement;
		if (hasModifier(e)) return false;
		if (e.key === 'Escape') {
			close();
			return true;
		}
		if (!panel?.contains(active)) return false;
		if (e.key === 'Tab') {
			if (findAdjacent(panel, active, e.shiftKey)) return false;
			// 走到边缘：回到触发项；向后时再由浏览器从那里移到下一个
			close();
			return e.shiftKey;
		}
		// 自定义内容里的控件自己处理方向键
		if (!active.classList.contains('vc-menu__trigger')) return false;
		if (e.key === getKeys(id)[1]) {
			close();
			return true;
		}
		return moveFocus([...panel.querySelectorAll<HTMLElement>('.vc-menu__trigger')].filter(it => it.tabIndex >= 0), e.key);
	};
	useKeyboard({ enabled: () => popupId.value !== void 0, handler: handlePanelKeydown, flush: 'post' });

	// 面板的 ref：关闭动画期间新旧两个面板并存，按标识登记
	const setPanel = (id: MenuValue, el: any) => {
		el ? panels.set(id, el) : panels.delete(id);
	};

	return { popupId, open, close, enter, setPanel, handleVisibleChange, handleKeydown };
};
