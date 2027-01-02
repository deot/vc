/** @jsxImportSource vue */

import { defineComponent, getCurrentInstance, h } from 'vue';
import { useGesture } from '@deot/vc-hooks';
import type {
	GestureMoveEndEvent,
	GestureMoveEvent,
	GestureMoveStartEvent,
	GesturePinchEvent,
	GestureRotateEvent,
	GestureSwipeEvent,
	GestureTapEvent,
	GestureWheelEvent
} from '@deot/vc-hooks';
import { props as gestureProps } from './gesture-props';
import { defineEvents } from '../_internal/events';
import type { EventEmit } from '../_internal/events';
import type { DefaultSlots } from '../_internal/slots';

interface Events {
	'tap': [e: GestureTapEvent];
	'double-tap': [e: GestureTapEvent];
	'long-tap': [e: GestureTapEvent];
	'move-start': [e: GestureMoveStartEvent];
	'move': [e: GestureMoveEvent];
	'move-end': [e: GestureMoveEndEvent];
	'swipe': [e: GestureSwipeEvent];
	'swipe-left': [e: GestureSwipeEvent];
	'swipe-right': [e: GestureSwipeEvent];
	'swipe-up': [e: GestureSwipeEvent];
	'swipe-down': [e: GestureSwipeEvent];
	'pinch-start': [e: GesturePinchEvent];
	'pinch': [e: GesturePinchEvent];
	'pinch-end': [e: GesturePinchEvent];
	'rotate': [e: GestureRotateEvent];
	'wheel': [e: GestureWheelEvent];
}

const emits = defineEvents<Events>({
	'tap': null,
	'double-tap': null,
	'long-tap': null,
	'move-start': null,
	'move': null,
	'move-end': null,
	'swipe': null,
	'swipe-left': null,
	'swipe-right': null,
	'swipe-up': null,
	'swipe-down': null,
	'pinch-start': null,
	'pinch': null,
	'pinch-end': null,
	'rotate': null,
	'wheel': null
});

const COMPONENT_NAME = 'vc-gesture';

export const Gesture = defineComponent({
	name: COMPONENT_NAME,
	props: gestureProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, { emit: rawEmit, slots, expose }) {
		const emit: EventEmit<Events> = rawEmit;
		const instance = getCurrentInstance()!;
		// 双击、长按、滚轮会改变 tap 的时机或页面滚动，只在有监听时启用
		const hasListener = (name: string) => !!instance.vnode.props?.[name];
		const forward = <K extends keyof Events>(name: K) => (...args: Events[K]) => emit(name, ...args);

		const gesture = useGesture({
			get threshold() { return props.threshold; },
			get flickThreshold() { return props.flickThreshold; },
			get ignore() { return props.ignore; },
			get prevent() { return props.prevent; },
			tap: forward('tap'),
			doubleTap: hasListener('onDoubleTap') ? forward('double-tap') : void 0,
			longTap: hasListener('onLongTap') ? forward('long-tap') : void 0,
			moveStart: forward('move-start'),
			move: forward('move'),
			moveEnd: forward('move-end'),
			swipe: (e: GestureSwipeEvent) => {
				emit('swipe', e);
				emit(`swipe-${e.direction}`, e);
			},
			pinchStart: forward('pinch-start'),
			pinch: forward('pinch'),
			pinchEnd: forward('pinch-end'),
			rotate: forward('rotate'),
			wheel: hasListener('onWheel') ? forward('wheel') : void 0
		});

		expose({ cancel: gesture.cancel });

		return () => h(
			props.tag,
			{
				class: ['vc-gesture', { 'is-prevent': props.prevent }],
				...gesture.listeners
			},
			slots.default?.()
		);
	}
});
