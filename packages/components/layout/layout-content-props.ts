import type { ExtractPropTypes, PropType } from 'vue';
import type { Props as ScrollerProps } from '../scroller/scroller-props';

export const props = {
	tag: {
		type: String,
		default: 'main'
	},
	// 内容由内置的 Scroller 滚动；为 false 时不滚动，由内容自行处理溢出
	scrollable: {
		type: Boolean,
		default: true
	},
	// 内置 Scroller 的属性
	scrollerOptions: Object as PropType<Partial<ScrollerProps>>
};
export type Props = ExtractPropTypes<typeof props>;
