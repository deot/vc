import type { ExtractPropTypes, PropType } from 'vue';
import type { IconType } from '../icon/icon-props';

export const props = {
	tag: {
		type: String,
		default: 'button'
	},
	type: {
		type: String as PropType<'default' | 'primary' | 'text' | 'success' | 'error' | 'warning'>,
		default: 'default'
	},
	size: {
		type: String as PropType<'mini' | 'small' | 'medium' | 'large'>,
		default: 'medium'
	},
	wait: {
		type: Number,
		default: 250
	},
	icon: String as PropType<IconType>,
	disabled: Boolean,
	circle: Boolean,
	round: Boolean,
	long: Boolean,
	solid: Boolean,
	dashed: Boolean,
	htmlType: {
		type: String as PropType<'button' | 'submit' | 'reset'>,
		default: 'button'
	},
};
export type Props = ExtractPropTypes<typeof props>;
