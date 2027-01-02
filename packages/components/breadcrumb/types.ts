import type { CustomerValue } from '../customer/types';
import type { ItemIcon } from '../_internal/item';
import type { NavigateTo } from '../_internal/navigate';

export type BreadcrumbTo = NavigateTo;

export interface BreadcrumbOption {
	label?: CustomerValue;
	icon?: ItemIcon;
	// 有 to 或 href 才可点；最后一项是当前页，始终是文字
	to?: BreadcrumbTo;
	// 渲染成链接；同时有 to 时，普通点击由 to 跳转
	href?: string;
	disabled?: boolean;
	// 同级可切换的页面，用下拉菜单展示
	children?: BreadcrumbOption[];
	// 写到这一项的外层元素上
	class?: any;
	style?: any;
	// 写到可点的元素上
	attrs?: Record<string, any>;
	[key: string]: any;
}

export interface BreadcrumbClickEvent {
	// 传入的原对象
	item: any;
	// 在 data 或 children 中的位置
	index: number;
	event: MouseEvent;
}

export interface BreadcrumbSlotProps {
	item: any;
	index: number;
	// 最后一项，即当前页
	active: boolean;
}
