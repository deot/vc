/** @jsxImportSource vue */

import { defineComponent, nextTick, onBeforeUnmount, onMounted, ref, toRaw } from 'vue';
import type { PropType } from 'vue';
import { Dropdown } from './dropdown';
import { DropdownMenu } from './dropdown-menu';
import { renderDropdownOption } from './render-option';
import type { DropdownOpenClickEvent, DropdownOpenOptions, DropdownOption } from './types';
import { isInArea } from '../popover/utils';
import { Portal } from '../portal';
import { canMoveFocus, saveFocus } from '../_internal/focus';

const COMPONENT_NAME = 'vc-dropdown-context';

// 触发节点只用于定位，不作为按钮
const ANCHOR_ATTRS = { role: 'none', tabindex: -1 };

/**
 * 鼠标处的菜单：真正的 Dropdown，触发节点是鼠标处 0 × 0 的固定定位元素
 * 定位、翻转、键盘、点击外部关闭都由 Dropdown 处理
 */
const DropdownContext = defineComponent({
	name: COMPONENT_NAME,
	inheritAttrs: false,
	props: {
		event: {
			type: Object as PropType<MouseEvent>,
			required: true
		},
		data: {
			type: Array as PropType<DropdownOption[]>,
			default: () => ([])
		},
		content: Function as PropType<() => any>,
		portalClass: [String, Object, Array] as PropType<any>,
		onClick: Function as PropType<(e: DropdownOpenClickEvent) => void>,
		onClose: Function as PropType<() => void>
	},
	emits: ['portal-fulfilled'],
	setup(props, { attrs, emit }) {
		const isActive = ref(false);
		const root = ref<any>();

		// 键盘触发的事件没有坐标：放在目标元素下方
		const { clientX, clientY, target } = props.event;
		const hasPoint = !!(clientX || clientY);
		const rect = hasPoint ? { left: clientX, bottom: clientY } : (target as Element).getBoundingClientRect();
		const style = { position: 'fixed', top: `${rect.bottom}px`, left: `${rect.left}px`, width: 0, height: 0 };

		// 焦点还给打开前的元素；已经到了别处（如点击了输入框）时不处理
		let restoreFocus: (() => void) | undefined = saveFocus();
		const leave = () => {
			canMoveFocus(root.value?.$el) && restoreFocus?.();
			restoreFocus = void 0;
		};
		const close = () => {
			if (!isActive.value) return;
			isActive.value = false;
			leave();
		};

		// 菜单（含从中打开的弹层）之外的滚动、右键，以及窗口失焦
		const handleOutside = (e: Event) => {
			const el = root.value?.$el;
			if (!el || !isInArea(e, el)) return close();
			e.type === 'contextmenu' && e.preventDefault();
		};
		const events = ['scroll', 'contextmenu'];
		onMounted(() => {
			// Portal 在渲染之后才插入页面，下一拍再打开；焦点在触发节点上时，上下键进入菜单
			nextTick(() => {
				if (!root.value) return;
				root.value.$el.focus({ preventScroll: true });
				isActive.value = true;
			});
			events.forEach(name => window.addEventListener(name, handleOutside, true));
			window.addEventListener('blur', close);
		});
		onBeforeUnmount(() => {
			// 同步执行：再次打开时，下一个才能记录到真正的原焦点
			leave();
			events.forEach(name => window.removeEventListener(name, handleOutside, true));
			window.removeEventListener('blur', close);
		});

		return () => {
			const { content, onClick } = props;
			// 事件与插槽里给出传入的原对象
			const data = toRaw(props.data);
			const renderItem = (item: DropdownOption, index: number) => renderDropdownOption(item, index, (event) => {
				onClick?.({ item, value: item.value, event });
			});
			return (
				<Dropdown
					placement="bottom-left"
					{...ANCHOR_ATTRS}
					{...attrs}
					ref={root}
					modelValue={isActive.value}
					trigger="custom"
					portalClass={[COMPONENT_NAME, props.portalClass]}
					style={style as any}
					onReady={() => hasPoint || root.value.enterMenu()}
					onVisibleChange={(visible: boolean) => visible || close()}
					onClick={(value: any, event: MouseEvent) => content && onClick?.({ value, event })}
					onClose={() => {
						props.onClose?.();
						emit('portal-fulfilled');
					}}
				>
					{{ content: () => (content ? content() : (<DropdownMenu>{data.map(renderItem)}</DropdownMenu>)) }}
				</Dropdown>
			);
		};
	}
});

// 同名的只保留一个：再次打开时先移除上一个
const DropdownPortal = new Portal(DropdownContext, { leaveDelay: 0 });

/**
 * 在鼠标位置打开菜单，用于右键菜单；同时只有一个
 * @param options ~
 * @returns 弹层，destroy() 主动关闭
 */
export const open = (options: DropdownOpenOptions) => {
	options.event.preventDefault();
	return DropdownPortal.popup(options);
};
