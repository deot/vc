import { props as transitionProps } from '../transition-props';

export const props = {
	...transitionProps,
	mode: {
		type: String,
		default: 'left',
		validator: (v: string) => /^(left|right|top|bottom|none)(|-part)$/.test(v)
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
		default: 'vc-transition-slide'
	}
};
