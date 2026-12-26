import type { ExtractPropTypes, PropType } from 'vue';
import type { ButtonSize, ButtonType } from './button-props';

export const props = {
	vertical: {
		type: Boolean,
		default: false
	},
	circle: {
		type: Boolean,
		default: false
	},
	// 撑满父元素，组内按钮等分
	long: {
		type: Boolean,
		default: false
	},
	// type、size、disabled 下发给组内按钮，按钮自己设置的优先
	type: String as PropType<ButtonType>,
	size: String as PropType<ButtonSize>,
	disabled: {
		type: Boolean,
		default: false
	},
	styleless: {
		type: Boolean,
		default: false
	}
};
export type Props = ExtractPropTypes<typeof props>;
