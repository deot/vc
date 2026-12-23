/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { useDropdownMenu } from './use-dropdown';

const COMPONENT_NAME = 'vc-dropdown-menu';

export const DropdownMenu = defineComponent({
	name: COMPONENT_NAME,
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
