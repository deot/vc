import { defineComponent } from 'vue';
import { props as dividerProps } from './divider-props';
import { useDivider } from './use-divider';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-divider';

export const Divider = defineComponent({
	name: COMPONENT_NAME,
	props: dividerProps,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useDivider(props, context);
	}
});
