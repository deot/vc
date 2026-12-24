import { defineComponent } from 'vue';
import { props as menuProps } from './menu-props';
import { useMenu, emits } from './use-menu';
import type { Slots } from './use-menu';
import { Popover } from '../popover';

const COMPONENT_NAME = 'vc-menu';

export const Menu = defineComponent({
	name: COMPONENT_NAME,
	props: menuProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useMenu(props, context, { Popover });
	}
});
