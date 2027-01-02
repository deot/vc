import type { CustomerValue } from '../customer/types';
import type { ItemIcon } from '../_internal/item';

// Dropdown.open 的菜单项：value、disabled 等与 DropdownItem 的属性相同
export interface DropdownOption {
	value?: string | number;
	label?: CustomerValue;
	icon?: ItemIcon;
	disabled?: boolean;
	selected?: boolean;
	divider?: boolean;
	// 为 false 时点击后不关闭
	closable?: boolean;
	class?: any;
	style?: any;
	// 写到菜单项的元素上
	attrs?: Record<string, any>;
	[key: string]: any;
}

export interface DropdownOpenClickEvent {
	// 传入的原对象；用 content 自定义内容时没有
	item?: any;
	value?: string | number;
	event: MouseEvent;
}

export interface DropdownOpenOptions {
	// 右键或点击事件：在鼠标位置打开；键盘触发、没有坐标时在目标元素下方
	event: MouseEvent;
	data?: DropdownOption[];
	// 代替 data，自定义全部内容，里面可以用 DropdownMenu、DropdownItem
	content?: () => any;
	// event.preventDefault() 后不关闭
	onClick?: (e: DropdownOpenClickEvent) => void;
	// 关闭之后
	onClose?: () => void;
	// 其余透传给 Dropdown：placement、portalClass、scrollerOptions 等
	[key: string]: any;
}
