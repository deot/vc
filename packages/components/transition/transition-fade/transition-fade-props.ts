import { props as transitionProps } from '../transition-props';

export const props = {
	...transitionProps,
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
		default: 'vc-transition-fade'
	}
};
