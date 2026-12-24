import type { ExtractPropTypes } from 'vue';

export const props = {
	tag: {
		type: String,
		default: 'section'
	},
	// 固定定位铺满视口，不受页面外边距影响；用于最外层
	fullscreen: {
		type: Boolean,
		default: false
	}
};
export type Props = ExtractPropTypes<typeof props>;
