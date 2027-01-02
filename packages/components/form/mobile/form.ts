/** @jsxImportSource vue */

import { defineComponent, h } from 'vue';
import { props as mFormProps } from './form-props';
import { useForm } from '../use-form';
import { MToast } from '../../toast/index.m';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-form';

export const MForm = defineComponent({
	name: COMPONENT_NAME,
	props: mFormProps,
	slots: Object as DefaultSlots,
	setup(props, context) {
		const { slots } = context;
		useForm(props, context, {
			throwToast(message: string) {
				props.showToast && MToast.info(message);
			}
		});
		return () => {
			return h(
				props.tag,
				{
					autocomplete: props.autocomplete,
					class: ['vcm-form', { 'is-border': props.border }]
				},
				slots
			);
		};
	}
});
