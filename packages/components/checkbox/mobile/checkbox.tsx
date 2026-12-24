import { defineComponent } from 'vue';
import { props as checkboxProps } from '../checkbox-props';
import { useCheckbox, emits } from '../use-checkbox';
import type { Slots } from '../use-checkbox';

const COMPONENT_NAME = 'vcm-checkbox';

export const MCheckbox = defineComponent({
	name: COMPONENT_NAME,
	props: checkboxProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useCheckbox(props, context, { name: COMPONENT_NAME, shape: 'circle' });
	}
});
