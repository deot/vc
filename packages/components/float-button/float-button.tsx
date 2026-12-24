import { defineComponent } from 'vue';
import { props as floatButtonProps } from './float-button-props';
import { useFloatButton, emits } from './use-float-button';
import type { Slots } from './use-float-button';

const COMPONENT_NAME = 'vc-float-button';

export const FloatButton = defineComponent({
	name: COMPONENT_NAME,
	inheritAttrs: false,
	props: floatButtonProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useFloatButton(props, context);
	}
});
