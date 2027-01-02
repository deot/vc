import type { TagsItem, TagsItemProps, TagsOptions } from './types';

/**
 * 标签的 Tag 属性；value 默认为该项的值，供 color: 'auto' 与 options 匹配
 * @param item 标签
 * @param options 见 TagsOptions
 * @returns 没有设置时为 undefined
 */
export const getTagProps = (item: TagsItem, options?: TagsOptions): TagsItemProps | undefined => {
	if (!options) return;
	const { value, label, row } = item;
	return { value, ...(typeof options === 'function' ? options({ value, label, row }) : options) };
};
