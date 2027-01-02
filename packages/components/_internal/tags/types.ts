import type { Props as TagProps } from '../../tag/tag-props';

/**
 * 标签区的一项
 */
export interface TagsItem {
	[key: string]: any;
	key: string | number;
	label: string;
	value?: any;
	// data 中对应的数据
	row?: Record<string, any>;
}

/**
 * 标签的 Tag 属性；尺寸、文字、关闭与勾选由所属组件控制
 */
export type TagsItemProps = Partial<Omit<TagProps, 'checkable' | 'checked' | 'closable' | 'label' | 'size'>> & {
	class?: any;
	style?: any;
};

// tagOptions 为函数时的参数
export interface TagsItemPayload {
	value: any;
	// 标签显示的文字；TreeSelect 联动时为完整路径
	label: string;
	// data 中对应的数据；不在 data 中（或组件没有 data）时为 undefined
	row?: Record<string, any>;
}

/**
 * 所有标签共用的属性，或按标签返回
 */
export type TagsOptions = TagsItemProps | ((payload: TagsItemPayload) => TagsItemProps | null | undefined);
