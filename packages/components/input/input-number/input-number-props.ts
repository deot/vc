import type { ExtractPropTypes } from 'vue';
import { props as inputProps, plaintextProps } from '../input-props';

export const props = {
	...inputProps,
	...plaintextProps,
	// min、max、step 超出数字精度时传字符串
	min: {
		type: [Number, String],
		default: 0,
	},
	// 未设置时为 Number.MAX_SAFE_INTEGER；output 为 'string' 时不限制
	max: {
		type: [Number, String],
		default: void 0,
	},
	step: {
		type: [Number, Boolean, String],
		default: 1, // 为0时不展示
	},
	required: {
		type: Boolean,
		default: false
	},
	precision: {
		type: Number,
		default: 0,
	},
	// 千分位分隔符，为空时不分组；只影响显示，值与事件参数不含分隔符。只能是一个字符，不能是小数点、负号、数字
	separator: {
		type: String,
		default: '',
		validator: (v: string) => /^[^\d.\-]?$/.test(v)
	},

	output: {
		type: [Function, String],
		default: 'number'
	},

	// 清空值时返回的值
	nullValue: {
		type: [Number, String, Object],
		default: void 0
	}
};
export type Props = ExtractPropTypes<typeof props>;
