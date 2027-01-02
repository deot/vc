import type { ExtractPropTypes } from 'vue';
import { renderType } from '../customer/customer-props';

export const props = {
	tag: {
		type: String,
		default: 'span'
	},
	value: [Number, String],
	placeholder: String,
	precision: {
		type: Number,
		default: 0
	},
	duration: {
		type: Number,
		default: 500
	},
	decimal: {
		type: String,
		default: '.'
	},
	separator: {
		type: String,
		default: ','
	},
	numerals: {
		type: Array as () => string[],
		default: () => []
	},
	smartEasingThreshold: {
		type: Number,
		default: 999
	},
	smartEasingAmount: {
		type: Number,
		default: 333
	},
	easing: {
		type: [Function, Boolean],
		default: true
	},

	// 去掉小数末尾的 0：10.90 -> 10.9，10.00 -> 10
	trimZeros: {
		type: Boolean,
		default: false
	},

	// 手动控制：不自动启动，也不随 value、precision 更新，由调用方通过 start、update 等方法控制
	manual: {
		type: Boolean,
		default: false
	},
	render: renderType
};
export type Props = ExtractPropTypes<typeof props>;
