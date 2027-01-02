import { defineComponent } from 'vue';
import { props as marqueeProps } from './marquee-props';
import { useMarquee, emits } from './use-marquee';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-marquee';

export const Marquee = defineComponent({
	name: COMPONENT_NAME,
	props: marqueeProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useMarquee(props, context);
	}
});
