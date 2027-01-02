import { defineComponent } from 'vue';
import { props as radioGroupProps } from '../radio-group-props';
import { useRadioGroup, emits } from '../use-radio-group';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-radio-group';

export const MRadioGroup = defineComponent({
	name: COMPONENT_NAME,
	props: radioGroupProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useRadioGroup(props, context, { name: COMPONENT_NAME });
	}
});
