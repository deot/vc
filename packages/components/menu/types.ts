import type { MenuField } from './menu-nodes';
import type { BadgeContent } from '../badge/utils';
import type { CustomerValue } from '../customer/types';
import type { Props as PopoverProps } from '../popover/popover-props';
import type { ItemIcon } from '../_internal/item';
import type { NavigateTo } from '../_internal/navigate';

export type MenuValue = string | number;

// inline：原地展开；popover：右侧弹出面板；horizontal：顶部横向，下方弹出面板
export type MenuType = 'inline' | 'popover' | 'horizontal';

export type MenuIcon = ItemIcon;
export type MenuBadge = BadgeContent;
export type MenuTo = NavigateTo;
export type MenuPopoverOptions = Partial<PopoverProps>;

export interface MenuOption {
	// 应唯一；没有 value 的叶子可点但不会选中，没有 value 的分支不出现在 expandedValues 里
	value?: MenuValue;
	label?: CustomerValue;
	icon?: MenuIcon;
	badge?: MenuBadge;
	to?: MenuTo;
	href?: string;
	disabled?: boolean;
	// 为 false 时始终展开，标题不可点（分组标题）；不传时取组件的 collapsible
	collapsible?: boolean;
	// 上方画一条分割线；横向的第一级不画
	divider?: boolean;
	children?: MenuOption[];
	popoverOptions?: MenuPopoverOptions;
	// 写到这一项的外层元素上
	class?: any;
	style?: any;
	// 写到可点的元素上
	attrs?: Record<string, any>;
	[key: string]: any;
}

// data 的字段映射：键为 MenuOption 的字段，值为数据里的字段名
export type MenuKeyValue = Partial<Record<MenuField, string>>;

// 插槽与渲染函数的参数
export interface MenuSlotProps {
	// 传入的原对象
	item: any;
	value?: MenuValue;
	// 在同级中的序号
	index: number;
	// 层级，从 1 开始
	level: number;
	// 祖先选项，由外到内
	parents: any[];
	// 自己或下级被选中
	active: boolean;
	expanded: boolean;
	disabled: boolean;
	// 只显示图标
	collapsed: boolean;
	// 是否在弹出面板内
	popover: boolean;
	// 展开或收起；弹出面板的形态下为打开或关闭面板
	toggle: (expanded?: boolean) => void;
}

export interface MenuClickEvent {
	item: any;
	value?: MenuValue;
	event: MouseEvent;
}

export interface MenuExpandChangeEvent {
	item: any;
	value?: MenuValue;
	expanded: boolean;
}
