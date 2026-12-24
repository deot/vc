import { defineComponent } from 'vue';
import { props as buttonProps } from './button-props';
import { useButton, emits } from './use-button';
import type { Slots } from './use-button';

const COMPONENT_NAME = 'vc-button';

export const Button = defineComponent({
	name: COMPONENT_NAME,
	emits,
	slots: Object as Slots,
	props: buttonProps,
	setup(props, context) {
		return useButton(props, context);
	}
});
