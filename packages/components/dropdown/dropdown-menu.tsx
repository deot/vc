/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { useDropdownMenu } from './use-dropdown';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-dropdown-menu';

export const DropdownMenu = defineComponent({
	name: COMPONENT_NAME,
	slots: Object as DefaultSlots,
	setup(_, { slots }) {
		const root = useDropdownMenu();
		return () => {
			return (
				<ul ref={root} role="menu" class="vc-dropdown-menu">
					{ slots?.default?.() }
				</ul>

			);
		};
	}
});
