import type { ExtractPropTypes, PropType } from 'vue';
import type { LayoutType } from './types';

export const props = {
	tag: {
		type: String,
		default: 'section'
	},
	// 分区的外观，写在最外层即可，内层跟随；只是一组 --vc-layout-* 的取值，仍可用变量覆盖
	type: {
		type: String as PropType<LayoutType>,
		default: 'default',
		validator: (v: string) => /^(default|card|inset)$/.test(v)
	},
	// 固定定位铺满视口，不受页面外边距影响；用于最外层
	fullscreen: {
		type: Boolean,
		default: false
	}
};
export type Props = ExtractPropTypes<typeof props>;
