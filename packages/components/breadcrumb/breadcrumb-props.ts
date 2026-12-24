import type { ExtractPropTypes, PropType } from 'vue';
import type { CustomerValue } from '../customer/types';
import type { BreadcrumbOption } from './types';

export const props = {
	data: {
		type: Array as PropType<BreadcrumbOption[]>,
		default: () => ([])
	},
	// 分隔符，默认为右箭头；渲染函数的参数同 #separator
	separator: [String, Function, Object] as PropType<CustomerValue>,
	// 最多显示的项数，0 为不限；超过时保留第一项与最后几项，中间的收进“…”
	max: {
		type: Number,
		default: 0
	},
	// “…”与 children 的 Dropdown 的属性
	dropdownOptions: Object as PropType<Record<string, any>>
};
export type Props = ExtractPropTypes<typeof props>;
