import { defineComponent } from 'vue';
import { props as badgeProps } from './badge-props';
import { useBadge } from './use-badge';
import type { Slots } from './use-badge';

const COMPONENT_NAME = 'vc-badge';

export const Badge = defineComponent({
	name: COMPONENT_NAME,
	props: badgeProps,
	slots: Object as Slots,
	setup(props, context) {
		return useBadge(props, context);
	}
});
