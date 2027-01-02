/** @jsxImportSource vue */

import { mergeProps } from 'vue';
import { omitBy } from 'lodash-es';
import { Customer } from '../customer';
import type { CustomerValue } from '../customer/types';
import { Icon } from '../icon';
import type { IconType } from '../icon/icon-props';

export type ItemSlot = (e: any) => any;

type ContentSlots = { item?: ItemSlot; icon?: ItemSlot; label?: ItemSlot };

// 选项的图标：字符串为 Icon 的 type；函数与同名插槽的参数相同
export type ItemIcon = IconType | Exclude<CustomerValue, string | boolean>;

/**
 * 选项的图标；没有时不渲染
 * @param icon ~
 * @param getProps 渲染函数与插槽的参数，用到时才创建
 * @param slot 替换图标的插槽
 * @returns ~
 */
export const renderItemIcon = (icon: ItemIcon | undefined, getProps: () => object, slot?: ItemSlot) => {
	if (slot) return slot(getProps());
	if (!icon) return;
	return typeof icon === 'string' ? (<Icon type={icon} />) : (<Customer render={icon} {...getProps()} />);
};

/**
 * 选项的文字：字符串直接输出，不创建 Customer
 * @param label ~
 * @param getProps 渲染函数与插槽的参数，用到时才创建
 * @param slot 替换文字的插槽
 * @returns ~
 */
export const renderItemLabel = (label: CustomerValue | undefined, getProps: () => object, slot?: ItemSlot) => {
	if (slot) return slot(getProps());
	return (label && typeof label === 'object') || typeof label === 'function'
		? (<Customer tag="span" render={label} {...getProps()} />)
		: label;
};

/**
 * 可点元素里的内容：图标与文字，可由插槽整个替换或只替换一部分
 * @param name 组件的类名
 * @param item ~
 * @param item.icon ~
 * @param item.label ~
 * @param slots ~
 * @param getProps 见 renderItemLabel
 * @returns ~
 */
export const renderItemContent = (
	name: string,
	{ icon, label }: { icon?: ItemIcon; label?: CustomerValue },
	slots: ContentSlots,
	getProps: () => object
) => {
	if (slots.item) return slots.item(getProps());
	const iconNode = renderItemIcon(icon, getProps, slots.icon);
	return [
		iconNode && (<span key="icon" class={`${name}__icon`}>{iconNode}</span>),
		<span key="label" class={`${name}__label`}>{renderItemLabel(label, getProps, slots.label)}</span>
	];
};

/**
 * 文字省略时的悬停提示：attrs 里的优先，否则为文字本身
 * @param item ~
 * @param item.attrs ~
 * @param item.label ~
 * @returns ~
 */
export const getItemTitle = ({ attrs, label }: { attrs?: Record<string, any>; label?: CustomerValue }): string | undefined => {
	return attrs?.title ?? (typeof label === 'string' ? label : void 0);
};

/**
 * 合并选项的 attrs 与组件写在可点元素上的属性：class、style、监听都生效（attrs 的监听先执行），其余同名的以组件为准
 * @param attrs 选项的 attrs
 * @param own 组件的属性；写成 undefined 的键表示不允许 attrs 设置
 * @param disabled 禁用的选项不执行 attrs 的点击监听
 * @returns ~
 */
export const mergeItemProps = (attrs: Record<string, any> | undefined, own: Record<string, any>, disabled?: boolean) => {
	if (!attrs) return own;
	return mergeProps(disabled ? omitBy(attrs, (_, key) => /^onClick/.test(key)) : attrs, own);
};
