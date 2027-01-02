import { defineComponent } from 'vue';
import { props as radioProps } from './radio-props';
import { useRadio, emits } from './use-radio';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-radio';

export const Radio = defineComponent({
	name: COMPONENT_NAME,
	props: radioProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useRadio(props, context, { name: COMPONENT_NAME });
	}
});
