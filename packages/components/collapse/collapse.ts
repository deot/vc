import { defineComponent } from 'vue';
import { props as collapseProps } from './collapse-props';
import { useCollapse, emits } from './use-collapse';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-collapse';

export const Collapse = defineComponent({
	name: COMPONENT_NAME,
	props: collapseProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useCollapse(props, context);
	}
});
