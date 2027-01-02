import { defineComponent, h } from 'vue';
import { props as scaleProps } from './transition-scale-props';
import { useTransition } from '../hooks/use-transition';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vc-transition-scale';

export const TransitionScale = defineComponent({
	name: COMPONENT_NAME,
	props: scaleProps,
	// 当不声明emits的情况下，事件存在于attrs中
	inheritAttrs: false,
	slots: Object as DefaultSlots,
	setup(props, { slots, attrs }) {
		const { Wrapper, listeners, classes } = useTransition();

		return () => {
			return h(
				Wrapper.value,
				{
					...attrs,
					...listeners,
					...classes.value,
					tag: props.tag
				},
				slots
			);
		};
	}
});
