import type { ExtractPropTypes, PropType } from 'vue';
import type { CustomerValue } from '../customer/types';
import type { ItemIcon } from '../_internal/item';

export const props = {
	value: {
		type: [String, Number],
		default: undefined
	},
	label: {
		type: [String, Number, Function, Object] as PropType<CustomerValue>,
		default: undefined
	},
	// 文字之前的图标：字符串为 Icon 的 type，也可以是渲染函数
	icon: {
		type: [String, Function, Object] as PropType<ItemIcon>,
		default: undefined
	},
	disabled: {
		type: Boolean,
		default: false
	},
	selected: {
		type: Boolean,
		default: false
	},
	divider: {
		type: Boolean,
		default: false
	},
	closable: {
		type: Boolean,
		default: true
	}
};
export type Props = ExtractPropTypes<typeof props>;
