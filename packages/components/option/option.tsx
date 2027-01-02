/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { props as optionProps } from './option-props';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-option';

export const Option = defineComponent({
	name: COMPONENT_NAME,
	props: optionProps,
	slots: Object as DefaultSlots,
	setup(props, { slots }) {
		return () => {
			return (
				<div class="vc-option">
					{ slots?.default?.() }
				</div>
			);
		};
	}
});
