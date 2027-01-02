import type { PropType } from 'vue';
import { props as transitionProps } from '../transition-props';

export const props = {
	...transitionProps,
	mode: {
		type: String as PropType<'x' | 'y' | 'part' | 'both' | 'none' | string>,
		default: 'both',
		validator: (v: string) => /(part|both|y|x|none)/.test(v)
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
		default: 'vc-transition-scale'
	}
};
