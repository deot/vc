/** @jsxImportSource vue */

import { defineComponent, h } from 'vue';
import { props as formProps } from './form-props';
import { useForm } from './use-form';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-form';

export const Form = defineComponent({
	name: COMPONENT_NAME,
	props: formProps,
	slots: Object as DefaultSlots,
	setup(props, context) {
		const { slots } = context;
		useForm(props, context);
		return () => {
			return h(
				props.tag,
				{
					class: 'vc-form',
					autocomplete: props.autocomplete,
				},
				slots
			);
		};
	}
});
