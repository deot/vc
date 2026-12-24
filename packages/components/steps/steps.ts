import { defineComponent } from 'vue';
import { props as stepsProps } from './steps-props';
import { useSteps, emits } from './use-steps';
import type { Slots } from './use-steps';

const COMPONENT_NAME = 'vc-steps';

export const Steps = defineComponent({
	name: COMPONENT_NAME,
	props: stepsProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useSteps(props, context);
	}
});
