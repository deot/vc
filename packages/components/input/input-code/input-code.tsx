import { defineComponent } from 'vue';
import { props as inputCodeProps } from './input-code-props';
import { useInputCode, emits } from './use-input-code';
import type { Slots } from './use-input-code';

const COMPONENT_NAME = 'vc-input-code';

export const InputCode = defineComponent({
	name: COMPONENT_NAME,
	inheritAttrs: false,
	props: inputCodeProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useInputCode(props, context);
	}
});
