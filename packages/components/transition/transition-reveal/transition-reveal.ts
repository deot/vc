import { defineComponent, h, mergeProps, Transition } from 'vue';
import type { PropType } from 'vue';
import type { RectLike } from '../../vc';
import { VirtualElement } from '../../vc';
import { toPoint, toRect } from '../../vc/virtual-element';
import { fade, reveal } from './reveal';
import type { RevealMotion } from './reveal';
import { timingOf } from '../transition-props';
import type { Timing } from '../transition-props';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vc-transition-reveal';

/**
 * 触发元素比画面大（点在蒙层、表格行、卡片上）时，铺满它要把画面放大到比静止时还大，打开像缩进来、关闭像胀开：
 * 改从点下的那个点展开、缩回
 * @param target 触发元素或替身
 * @param el 画面
 * @returns 展开的起点；量不到时为 null
 */
const triggerOf = (target: Element | VirtualElement | null | undefined, el: Element) => {
	const rect = toRect(target);
	const body = rect && toRect(el);
	return body && (rect.width > body.width || rect.height > body.height) ? toPoint(target!, rect) : rect;
};

/**
 * 子元素从触发元素展开、缩回原处。父元素是裁切的窗口：动画期间写入 clip-path，
 * 应只包含这一个子元素，自身不缩放、不旋转
 */
export const TransitionReveal = defineComponent({
	name: COMPONENT_NAME,
	props: {
		/**
		 * 打开时从它展开，关闭时缩回它当时的位置；可以是元素或 VirtualElement。
		 * 不传时取最近一次点击的位置（打开时量）；为 null、量不到尺寸时淡入淡出；元素在关闭前消失时缩回打开时的位置
		 */
		triggerElement: {
			type: Object as PropType<Element | VirtualElement | null>,
			default: undefined
		},
		/**
		 * 画面在播放的这一段里从透明淡入、关闭时淡出到透明；与 offset 一起用时不会以半透明出现或消失
		 */
		opacity: Boolean,
		/**
		 * 画面晚多少毫秒开始淡入、提前多少毫秒淡出完，窗口照常展开、缩回
		 * {enter: 80, leave: 80}
		 */
		delay: {
			type: [Number, Object] as PropType<Timing>,
			default: 0
		},
		/**
		 * 打开时间轴上靠近触发元素的一段裁掉多少毫秒：打开立即从这一刻的姿态开始，关闭停在同一个姿态结束。
		 * 'auto' 按布局算：从窗口刚离开触发元素的姿态开始，触发元素上不留残影；触发元素比画面大时从点下的那个点展开
		 * {enter: 80, leave: 80}
		 */
		offset: {
			type: [Number, String, Object] as PropType<Timing | 'auto'>,
			default: 0
		},
		/**
		 * 与画面同一条时间轴淡入淡出的元素，如蒙层
		 */
		companion: {
			type: Object as PropType<Element | null>,
			default: null
		}
	},
	// 当不声明emits的情况下，事件存在于attrs中
	inheritAttrs: false,
	slots: Object as DefaultSlots,
	setup(props, { slots, attrs }) {
		// 打开时量到的位置：不传时关闭缩回这里；传入的元素在关闭前消失时也缩回这里
		let opened: RectLike | null = null;
		// 每个元素进行中的开合；v-if 切换时新旧元素各走各的
		const running = new WeakMap<Element, { motion: RevealMotion; done: () => void }>();

		const start = (el: Element, isLeave: boolean) => {
			const { triggerElement } = props;
			// 不传时打开取最近一次点击的位置；传 null、没有点击时淡入淡出
			const target = triggerElement === undefined && !isLeave ? VirtualElement.fromClick() : triggerElement;
			const phase = isLeave ? 'leave' : 'enter';
			const offset = props.offset === 'auto' ? 'auto' : timingOf(props.offset, phase);
			// 只有 'auto' 按布局选起点；其余从触发元素的盒子开始，与它严丝合缝（如缩略图）
			const trigger = (offset === 'auto' ? triggerOf(target, el) : toRect(target))
				|| (isLeave && target !== null ? opened : null);
			isLeave || (opened = trigger);
			const frame = el.parentElement;
			const delay = timingOf(props.delay, phase);
			const { opacity, companion } = props;
			const motion = trigger && frame && reveal({ frame, body: el, trigger, isLeave, opacity, delay, offset, companion });
			return motion || fade(el, isLeave, offset, companion);
		};

		const run = (el: Element, isLeave: boolean, done: () => void) => {
			const current = running.get(el);
			// 开合途中反向：沿原路退回
			if (current) {
				current.done = done;
				return current.motion.reverse();
			}
			const next = { motion: start(el, isLeave), done };
			running.set(el, next);
			next.motion.finished.then(() => {
				running.delete(el);
				next.done();
				next.motion.cancel();
			});
		};

		const listeners = {
			css: false,
			onEnter: (el: Element, done: () => void) => run(el, false, done),
			onLeave: (el: Element, done: () => void) => run(el, true, done)
		};

		return () => h(Transition, mergeProps(attrs, listeners), slots);
	}
});
