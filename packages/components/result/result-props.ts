import type { ExtractPropTypes, PropType } from 'vue';
import { valueType } from '../customer/customer-props';
import type { IconType } from '../icon/icon-props';

export type ResultType = 'info' | 'success' | 'warning' | 'error' | 'empty' | '403' | '404' | '500';
export type ResultSize = 'small' | 'medium' | 'large';

export const props = {
	// 决定图标、颜色与默认标题；可直接绑定状态码（数字），未内置的值（如 502）按 error 显示
	type: {
		type: [String, Number] as PropType<ResultType | number | (string & {})>,
		default: 'info'
	},
	// 未传时 empty / 403 / 404 / 500 取语言包的文案，空字符串为不显示
	title: valueType,
	description: valueType,
	// true 按 type 显示；字符串替换图标，颜色仍随 type；false 不显示
	icon: {
		type: [String, Boolean] as PropType<IconType | boolean>,
		default: true
	},
	size: {
		type: String as PropType<ResultSize>,
		default: 'medium',
		validator: (v: string) => /^(small|medium|large)$/.test(v)
	},
	// false 为左右布局：图标在左，其余在右
	vertical: {
		type: Boolean,
		default: true
	}
};
export type Props = ExtractPropTypes<typeof props>;
