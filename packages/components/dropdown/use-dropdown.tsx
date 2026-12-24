/** @jsxImportSource vue */

import { watch, ref, computed, nextTick, provide, inject, getCurrentInstance, onMounted, onBeforeUnmount } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { getUid } from '@deot/helper-utils';
import { useKeyboard } from '@deot/vc-hooks';
import { isEditableTarget } from '@deot/vc-shared';
import { Icon } from '../icon';
import { FOCUSABLE_SELECTOR } from '../vc/focus';
import { defineEvents } from '../vc/events';

export type Slots = SlotsType<{
	default?: () => any;
	header?: () => any;
	footer?: () => any;
	content?: () => any;
}>;

interface Events {
	'update:modelValue': [visible: boolean];
	'visible-change': [visible: boolean];
	'ready': [];
	'close': [];
	'click': [value: string | number | undefined, e: MouseEvent];
}

export const emits = defineEvents<Events>({ 'update:modelValue': null, 'visible-change': null, 'ready': null, 'close': null, 'click': null });

interface Props {
	modelValue: boolean;
	caret: boolean;
	disabled: boolean;
}

type Menus = Set<HTMLElement>;

const MENU_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' ', 'Tab']);

/**
 * DropdownMenu 与 MDropdownMenu 共用：向所在的 Dropdown 登记菜单节点，供键盘移动
 * @returns 菜单节点的 ref
 */
export const useDropdownMenu = () => {
	const menus = inject<Menus | null>('vc-dropdown-menus', null);
	const root = ref<HTMLElement>();
	onMounted(() => menus?.add(root.value!));
	onBeforeUnmount(() => menus?.delete(root.value!));
	return root;
};

/**
 * Dropdown 与 MDropdown 共用：显隐状态、v-model 同步、close 与触发区内容
 * @param props ~
 * @param context ~
 * @param context.slots ~
 * @param context.emit ~
 * @param context.expose ~
 * @param options ~
 * @param options.mobile 移动端（MDropdown）：根节点加标记类 vcm-dropdown，caret 为实心三角，尺寸由 mobile/style.scss 覆盖局部变量
 * @returns ~
 */
export const useDropdown = (
	props: Props,
	{ slots, emit, expose }: SetupContext<typeof emits, Slots>,
	options: { mobile?: boolean } = {}
) => {
	const name = options.mobile ? 'vc-dropdown vcm-dropdown' : 'vc-dropdown';
	// caret 的图标：桌面端与 Select 触发框的箭头一致；移动端为实心三角（向上的三角由样式转成向下）
	const caretIcon = options.mobile ? 'triangle-up' : 'down';
	const isActive = ref(false);
	const dropdownId = ref(getUid('dropdown'));

	watch(
		() => props.modelValue,
		(v) => {
			isActive.value = v;
		},
		{ immediate: true }
	);

	/**
	 * v-model 同步, 外部的数据改变时不会触发
	 */
	const sync = () => {
		emit('update:modelValue', isActive.value);
		emit('visible-change', isActive.value);
	};

	const handleChange = (v: boolean) => {
		isActive.value = v;
		sync();
	};

	const close = () => {
		isActive.value = false;
		sync();
	};

	expose({
		close,
		dropdownId
	});

	// 根节点即触发区
	const instance = getCurrentInstance()!;
	const getRoot = () => instance.vnode.el as HTMLElement;
	const menus: Menus = new Set();
	provide('vc-dropdown-menus', menus);
	const isInMenu = (node: Node | null) => [...menus].some(menu => menu.contains(node));

	// 触发区内接收焦点的控件；没有时（如只有文字、图标）为根节点自己
	const getControl = () => {
		const control = [...getRoot().querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].find(el => !isInMenu(el));
		return control || getRoot();
	};
	// 控件在插槽内，属性直接写到节点上；根节点同样处理，挂载后不必为此再渲染一次。调用方传入的同名属性优先
	let isSelfControl = false;
	const syncControl = () => {
		const root = getRoot();
		const control = getControl();
		const set = (el: HTMLElement, attrs: Record<string, string | number | boolean | undefined>) => {
			Object.entries(attrs).forEach(([key, value]) => {
				if (el === root && key in instance.attrs) return;
				value === undefined ? el.removeAttribute(key) : el.setAttribute(key, `${value}`);
			});
		};
		const wasSelf = isSelfControl;
		isSelfControl = control === root;
		set(control, { 'aria-haspopup': 'menu', 'aria-expanded': isActive.value });
		isSelfControl && set(root, { 'role': 'button', 'tabindex': props.disabled ? -1 : 0, 'aria-disabled': props.disabled || undefined });
		wasSelf && !isSelfControl && set(root, {
			'role': undefined, 'tabindex': undefined, 'aria-disabled': undefined, 'aria-haspopup': undefined, 'aria-expanded': undefined
		});
	};
	const focusControl = () => getControl().focus({ preventScroll: true });

	const getItems = () => [...menus].flatMap(menu => [...menu.querySelectorAll<HTMLElement>('.vc-dropdown-item:not(.is-disabled)')]);

	// 用键盘打开：弹层就绪后调用，聚焦第一项
	let isPending = false;
	const enterMenu = async () => {
		if (!isPending) return;
		isPending = false;
		// 弹层在就绪后的下一次渲染才显示；此时还没有定位，聚焦不能带动页面滚动
		await nextTick();
		getItems()[0]?.focus({ preventScroll: true });
	};

	// 焦点在触发区、菜单未打开：下键打开并进入菜单；触发区自己接收焦点时 Enter / 空格也打开
	const handleKeydown = (e: KeyboardEvent) => {
		if (props.disabled || isActive.value || e.ctrlKey || e.metaKey || e.altKey || isEditableTarget(e.target)) return;
		const isSelf = isSelfControl && e.target === getRoot() && (e.key === 'Enter' || e.key === ' ');
		if (e.key !== 'ArrowDown' && !isSelf) return;
		e.preventDefault();
		isPending = true;
		handleChange(true);
	};

	// 菜单打开期间：由统一的 Keyboard 分发，后打开的弹层先处理
	const handleMenuKeydown = (e: KeyboardEvent) => {
		if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
		if (e.key === 'Escape') {
			close();
			return true;
		}
		if (!MENU_KEYS.has(e.key)) return false;
		const active = document.activeElement as HTMLElement;
		const items = getItems();
		const index = items.indexOf(active);
		// 到第 i 项，首尾相接
		const move = (i: number) => {
			items[(i + items.length) % items.length]?.focus();
			return true;
		};
		if (index === -1) {
			// 焦点在触发区：上下键进入菜单
			const isInTrigger = getRoot().contains(active) && !isInMenu(active) && !isEditableTarget(active);
			if (!isInTrigger || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return false;
			return move(e.key === 'ArrowDown' ? 0 : -1);
		}
		switch (e.key) {
			case 'ArrowDown': return move(index + 1);
			case 'ArrowUp': return move(index - 1);
			case 'Home': return move(0);
			case 'End': return move(-1);
			case 'Enter':
			case ' ': active.click(); return true;
			// 先回到触发区，再由浏览器从那里移到下一个
			case 'Tab':
				focusControl();
				close();
				return false;
			default: return false;
		}
	};
	useKeyboard({ enabled: () => isActive.value, handler: handleMenuKeydown, flush: 'post' });

	onMounted(syncControl);
	watch(() => props.disabled, syncControl, { flush: 'post' });
	watch(isActive, (v) => {
		syncControl();
		if (v) return;
		isPending = false;
		isInMenu(document.activeElement) && focusControl();
	}, { flush: 'post' });

	const classes = computed(() => {
		return [name, { 'is-active': isActive.value, 'is-disabled': props.disabled }];
	});

	// 触发区：默认插槽，caret 时其后接箭头（展开时由样式翻转）
	const renderTrigger = () => {
		return [
			slots.default?.(),
			props.caret && (<Icon type={caretIcon} class="vc-dropdown__icon" />)
		];
	};

	return {
		isActive,
		classes,
		renderTrigger,
		enterMenu,
		handleKeydown,
		handleChange,
		close
	};
};
