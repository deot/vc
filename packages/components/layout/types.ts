import type { CustomerValue } from '../customer/types';
import type { ItemIcon } from '../vc/item';

// 收起状态的来源：收起按钮（含插槽里的 toggle，移动端的点击遮罩与滑动）、跨过断点、实例方法
export type LayoutSidebarCollapseSource = 'trigger' | 'breakpoint' | 'method';

export interface LayoutSidebarCollapseEvent {
	collapsed: boolean;
	source: LayoutSidebarCollapseSource;
}

// LayoutSidebar 各插槽的参数
export interface LayoutSidebarSlotProps {
	collapsed: boolean;
	// 不传时取反
	toggle: (collapsed?: boolean) => void;
}

export type LayoutTabValue = string | number;

export interface LayoutTabOption {
	// 应唯一：同一路径不同参数的页面用完整地址
	value: LayoutTabValue;
	label?: CustomerValue;
	icon?: ItemIcon;
	disabled?: boolean;
	// 不传时取组件的 closable
	closable?: boolean;
	// 写到这一项的外层元素上
	class?: any;
	style?: any;
	// 写到可点的元素上
	attrs?: Record<string, any>;
	[key: string]: any;
}

// 关闭的来源：关闭按钮（含插槽里的 close）、鼠标中键、Delete 键、实例方法
export type LayoutTabsCloseSource = 'trigger' | 'auxclick' | 'keyboard' | 'method';

export interface LayoutTabsClickEvent {
	item: any;
	value: LayoutTabValue;
	index: number;
	event: MouseEvent;
}

export interface LayoutTabsCloseEvent {
	// 要关闭的项
	items: any[];
	// 关闭后应选中的值；全部关闭时为 undefined
	value: LayoutTabValue | undefined;
	source: LayoutTabsCloseSource;
	event?: Event;
}

// 插槽与渲染函数的参数
export interface LayoutTabSlotProps {
	// 传入的原对象
	item: any;
	value: LayoutTabValue;
	index: number;
	active: boolean;
	disabled: boolean;
	closable: boolean;
	// 请求关闭这一项
	close: (event?: Event) => void;
}
