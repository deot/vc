/** @jsxImportSource vue */

import { defineComponent, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, Teleport, watch } from 'vue';
import type { SlotsType } from 'vue';
import { pick } from 'lodash-es';
import { MCustomer } from '../../customer/index.m';
import { MTransitionSlide } from '../../transition/index.m';
import { setTrigger } from '../../popover/utils';
import { getPortalElement } from '../../portal/utils';
import { defineEvents } from '../../_internal/events';
import { VirtualElement } from '../../vc/virtual-element';
import { props as keyboardProps } from './virtual-keyboard-props';
import type { VirtualKeyboardKeySlotProps } from './virtual-keyboard-view-props';
import { VirtualKeyboardPanel, panelKeys } from './virtual-keyboard-panel';
import { useValue } from './use-value';
import { useTarget } from './use-target';
import { useReveal } from './use-reveal';

export type Slots = SlotsType<{
	default?: () => any;
	title?: () => any;
	key?: (e: VirtualKeyboardKeySlotProps) => any;
}>;

interface Events {
	'update:modelValue': [value: string];
	'change': [value: string];
	'press': [key: string];
	'ok': [value: string];
	'update:visible': [visible: boolean];
	'visible-change': [visible: boolean];
	'close': [];
}

const emits = defineEvents<Events>({
	'update:modelValue': null,
	'change': null,
	'press': null,
	'ok': null,
	'update:visible': null,
	'visible-change': null,
	'close': null
});

const DURATION = { enter: 300, leave: 240 };
const TRANSITION_STYLE = { animationFillMode: 'both', animationTimingFunction: 'cubic-bezier(.34, .69, .1, 1)' };
// 松手后多久没有 click 视为不会再有（iOS 点在不可点击的元素上时没有 click）
const CLICK_DELAY = 100;

/**
 * 从屏幕底部弹出的键盘：没有遮罩，不锁页面滚动，不移动焦点
 * 	- 默认插槽放输入框：作为它们的输入法，见 useTarget
 * 	- 没有默认插槽：值由 v-model、显示由 v-model:visible 控制
 */
export const MVirtualKeyboard = defineComponent({
	name: 'vcm-virtual-keyboard',
	inheritAttrs: false,
	props: keyboardProps,
	emits,
	slots: Object as Slots,
	setup(props, { attrs, emit, slots }) {
		// 判断有没有 v-model:visible
		const instance = getCurrentInstance()!;
		const isActive = ref(false);
		// 首次弹出后才渲染 Teleport，服务端不输出
		const isRendered = ref(false);
		const root = shallowRef<HTMLElement>();
		const wrapper = shallowRef<HTMLElement>();

		const isControlled = () => !!instance.vnode.props?.['onUpdate:visible'];

		// 点击外部引起的收起推迟到这次点击处理完：点的若是打开键盘的元素（把 visible 又设为 true），键盘保持不动
		let pending: ReturnType<typeof setTimeout> | undefined;

		const toggle = (v: boolean) => {
			if (pending || isActive.value === v) return;
			isActive.value = v;
			emit('update:visible', v);
		};

		const { reveal, reset } = useReveal(wrapper);
		const { currentValue, press } = useValue(props, (value) => {
			emit('update:modelValue', value);
			emit('change', value);
		});
		const target = useTarget({
			root,
			open: (el) => {
				toggle(true);
				// 等键盘渲染出来再量位置
				nextTick(() => isActive.value && reveal(el));
			},
			close: () => toggle(false)
		});

		const handlePress = (key: string) => {
			emit('press', key);
			slots.default ? target.press(key) : press(key);
		};

		const hide = () => {
			target.blur();
			toggle(false);
		};

		const handleOk = () => {
			emit('ok', slots.default ? target.getValue() : currentValue.value);
			hide();
		};

		const isOutside = (e: Event) => {
			const path = e.composedPath();
			return !path.includes(wrapper.value!) && !(root.value && path.includes(root.value));
		};

		const hideByOutside = () => {
			if (pending || !isActive.value) return;
			target.blur();
			if (!isActive.value) return;
			emit('update:visible', false);
			pending = setTimeout(() => {
				pending = undefined;
				isActive.value = isControlled() && props.visible;
			});
		};

		// 松手时才收起，按下不收：拖动页面（pointercancel）时键盘保持打开
		let timer: ReturnType<typeof setTimeout> | undefined;
		// 只处理弹出之后才按下的：由聚焦、按下打开时，同一次点按随后的 pointerup、click 不算点外面
		let isPressed = false;
		const handlePointerdown = () => (isPressed = true);
		const isClosable = (e: Event) => isPressed && props.closeOnClickOutside && isOutside(e);
		const handlePointerup = (e: Event) => {
			clearTimeout(timer);
			isClosable(e) && (timer = setTimeout(hideByOutside, CLICK_DELAY));
		};
		const handleClick = (e: Event) => {
			clearTimeout(timer);
			isClosable(e) && hideByOutside();
		};

		const unbind = () => {
			clearTimeout(timer);
			isPressed = false;
			document.removeEventListener('pointerdown', handlePointerdown, true);
			document.removeEventListener('pointerup', handlePointerup, true);
			document.removeEventListener('click', handleClick, true);
		};
		const bind = () => {
			document.addEventListener('pointerdown', handlePointerdown, true);
			document.addEventListener('pointerup', handlePointerup, true);
			document.addEventListener('click', handleClick, true);
		};

		watch(isActive, (v) => {
			emit('visible-change', v);
			if (!v) {
				unbind();
				reset();
				return;
			}
			isRendered.value = true;
			bind();
			nextTick(() => {
				// 键盘挂在弹层挂载点上：登记触发节点，外层弹层（如 Popover）据此把键盘视为在其内
				wrapper.value && root.value && setTrigger(wrapper.value, root.value);
				if (!isActive.value) return;
				if (slots.default) return target.focus();
				// 点开键盘的通常就是显示值的地方（如密码格），同样不能被挡住
				const trigger = VirtualElement.fromClick()?.contextElement;
				trigger?.isConnected && reveal(trigger);
			});
		});

		const sync = (v: boolean) => {
			if (pending || v === isActive.value) return;
			v || target.blur();
			isActive.value = v;
		};
		watch(() => props.visible, sync);
		onMounted(() => sync(props.visible));

		onBeforeUnmount(() => {
			clearTimeout(pending);
			unbind();
		});

		return () => [
			slots.default && (
				<div key="target" ref={root} class="vcm-virtual-keyboard__target" {...target.listeners}>
					{/* 独立渲染：键盘弹出、收起时不重新渲染输入框 */}
					<MCustomer render={slots.default} />
				</div>
			),
			isRendered.value && (
				<Teleport key="keyboard" to={getPortalElement()}>
					<div ref={wrapper} class="vcm-virtual-keyboard__wrapper" style={props.zIndex === void 0 ? void 0 : { zIndex: props.zIndex }}>
						<MTransitionSlide mode="bottom" duration={DURATION} style={TRANSITION_STYLE} onAfterLeave={() => emit('close')}>
							{
								isActive.value && (
									<VirtualKeyboardPanel
										{...pick(props, panelKeys)}
										{...attrs}
										hideable
										closable={props.closable}
										onPress={handlePress}
										onOk={handleOk}
										onHide={hide}
									>
										{{ title: slots.title, key: slots.key }}
									</VirtualKeyboardPanel>
								)
							}
						</MTransitionSlide>
					</div>
				</Teleport>
			)
		];
	}
});
