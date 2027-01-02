import type { PropType } from 'vue';
import { props as transitionProps } from '../transition-props';

export const props = {
	...transitionProps,
	mode: {
		type: String as PropType<'x' | 'y' | 'center' | 'none' | string>,
		default: 'x',
		validator: (v: string) => /^(x|y|center|none)$/.test(v)
	},
	// inheritAttrs必须是false
	style: {
		type: Object,
		default: () => ({
			animationFillMode: 'both',
			animationTimingFunction: undefined,
		})
	},
	prefix: {
		type: String,
		default: 'vc-transition-zoom'
	}
};
