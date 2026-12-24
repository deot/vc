import { defineComponent } from 'vue';
import { props as rateProps } from './rate-props';
import { useRate, emits } from './use-rate';
import type { Slots } from './use-rate';

const COMPONENT_NAME = 'vc-rate';

export const Rate = defineComponent({
	name: COMPONENT_NAME,
	props: rateProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useRate(props, context);
	}
});
