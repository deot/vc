import { defineComponent } from 'vue';
import { props as alertProps } from './alert-props';
import { useAlert, emits } from './use-alert';
import { Marquee } from '../marquee';
import type { Slots } from './use-alert';

const COMPONENT_NAME = 'vc-alert';

export const Alert = defineComponent({
	name: COMPONENT_NAME,
	props: alertProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useAlert(props, context, { Marquee });
	}
});
