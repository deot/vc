import { defineComponent } from 'vue';
import { props as intersectionProps } from './intersection-props';
import { useIntersection, emits } from './use-intersection';
import type { Slots } from './use-intersection';

const COMPONENT_NAME = 'vc-intersection';

export const Intersection = defineComponent({
	name: COMPONENT_NAME,
	props: intersectionProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useIntersection(props, context);
	}
});
