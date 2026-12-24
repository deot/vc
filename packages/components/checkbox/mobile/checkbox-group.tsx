import { defineComponent } from 'vue';
import { props as checkboxGroupProps } from '../checkbox-group-props';
import { useCheckboxGroup, emits } from '../use-checkbox-group';
import type { Slots } from '../use-checkbox';

const COMPONENT_NAME = 'vcm-checkbox-group';

export const MCheckboxGroup = defineComponent({
	name: COMPONENT_NAME,
	props: checkboxGroupProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useCheckboxGroup(props, context, { name: COMPONENT_NAME });
	}
});
