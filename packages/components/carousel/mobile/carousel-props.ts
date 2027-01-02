import { props as carouselProps } from '../carousel-props';

export const props = {
	...carouselProps,
	dots: {
		type: [String, Boolean],
		default: false,
	},
	indicator: {
		type: Boolean,
		default: true,
	}
};
