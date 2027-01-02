import type { ExtractPropTypes, PropType } from 'vue';
import { valueType } from '../../customer/customer-props';
import type { CustomerValue } from '../../customer/types';
import type { BadgeContent } from '../../badge/utils';
import type { ItemIcon } from '../../_internal/item';
import type { NavigateTo } from '../../_internal/navigate';

export type TabBarValue = string | number;

// 字符串为 Icon 的 type；函数（与插槽相同）收到 { item, index, active }
export type TabBarIcon = ItemIcon;

export type TabBarBadge = BadgeContent;

export type TabBarTo = NavigateTo;

export interface TabBarOption {
	// 不传时取序号
	value?: TabBarValue;
	label?: CustomerValue;
	icon?: TabBarIcon;
	// 选中时的图标，不传沿用 icon
	activeIcon?: TabBarIcon;
	badge?: TabBarBadge;
	to?: TabBarTo;
	disabled?: boolean;
	class?: any;
	style?: any;
	[key: string]: any;
}

// 插槽与渲染函数的参数
export interface TabBarSlotProps {
	item: any;
	index: number;
	active: boolean;
}

export const props = {
	value: {
		type: [String, Number] as PropType<TabBarValue>
	},
	label: valueType,
	icon: [String, Function, Object] as PropType<TabBarIcon>,
	activeIcon: [String, Function, Object] as PropType<TabBarIcon>,
	badge: {
		type: [Number, String, Boolean, Object] as PropType<TabBarBadge>,
		default: void 0
	},
	to: [String, Object, Function] as PropType<TabBarTo>,
	disabled: {
		type: Boolean,
		default: false
	}
};

export type Props = ExtractPropTypes<typeof props>;
