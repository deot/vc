import { h } from 'vue';
import { DropdownItem } from './dropdown-item';
import type { DropdownOption } from './types';
import { mergeItemProps } from '../_internal/item';

/**
 * 由数据渲染一个 DropdownItem：attrs 写到它的元素上，其中的 onClick 收到原生事件、先执行
 * @param option ~
 * @param index ~
 * @param handleClick ~
 * @param renderContent 代替 label 的内容
 * @returns ~
 */
export const renderDropdownOption = (
	option: DropdownOption,
	index: number,
	handleClick?: (e: MouseEvent) => void,
	renderContent?: () => any
) => {
	const { value, label, icon, disabled, selected, divider, closable, style, attrs = {} } = option;
	const { onClick, ...rest } = attrs;
	const own = { value, label, icon, disabled, selected, divider, closable, class: option.class, style };
	return h(
		DropdownItem,
		{
			key: value ?? index,
			...mergeItemProps(rest, own, disabled),
			onClick: (_: any, e: MouseEvent) => {
				onClick?.(e);
				handleClick?.(e);
			}
		},
		renderContent && { default: renderContent }
	);
};
