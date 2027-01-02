import { defineComponent } from 'vue';
import { props as dropdownItemProps } from './dropdown-item-props';
import { useDropdownItem, emits } from './use-dropdown-item';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-dropdown-item';

export const DropdownItem = defineComponent({
	name: COMPONENT_NAME,
	emits,
	slots: Object as DefaultSlots,
	props: dropdownItemProps,
	setup(props, context) {
		return useDropdownItem(props, context);
	}
});
