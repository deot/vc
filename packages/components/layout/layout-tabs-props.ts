import type { ExtractPropTypes, PropType } from 'vue';
import type { Props as ScrollerProps } from '../scroller/scroller-props';
import type { LayoutTabOption, LayoutTabValue } from './types';

export const props = {
	// 选中项；传了就以它为准，没传时由组件记录
	modelValue: [String, Number] as PropType<LayoutTabValue>,
	data: {
		type: Array as PropType<LayoutTabOption[]>,
		default: () => ([])
	},
	// 选项上的同名字段优先
	closable: {
		type: Boolean,
		default: true
	},
	// 内置 Scroller 的属性
	scrollerOptions: Object as PropType<Partial<ScrollerProps>>
};
export type Props = ExtractPropTypes<typeof props>;
