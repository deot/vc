import type { ExtractPropTypes, PropType } from 'vue';
import type { TagColor, TagOptions } from './types';

export const TAG_TYPES = ['default', 'fill', 'border', 'dot'] as const;
export const TAG_SIZES = ['mini', 'small', 'medium', 'large'] as const;

export type TagType = typeof TAG_TYPES[number];
export type TagSize = typeof TAG_SIZES[number];

export const props = {
	closable: {
		type: Boolean,
		default: false
	},
	checkable: {
		type: Boolean,
		default: false
	},
	checked: {
		type: Boolean,
		default: true
	},
	/**
	 * default 浅底深字、fill 实心、border 描边、dot 圆点
	 */
	type: {
		type: String as PropType<TagType>,
		validator: (v: TagType) => TAG_TYPES.includes(v),
		default: 'default'
	},
	size: {
		type: String as PropType<TagSize>,
		validator: (v: TagSize) => TAG_SIZES.includes(v),
		default: 'medium'
	},
	/**
	 * 预设名、auto（按 value 取色）、任意 CSS 颜色、[背景, 文字, 图标?]，或 { 名称: 以上任一种 }
	 */
	color: {
		type: [String, Array, Object] as PropType<TagColor>,
		default: 'default'
	},
	/**
	 * 标签标识，也用于匹配 options
	 */
	value: {
		type: [String, Number, Boolean],
		// 类型含 Boolean 时，不写默认值会变成 false
		default: void 0
	},
	/**
	 * 按 value 匹配颜色名称：{ 名称: 值[] }，或 value => 名称；直接指定了 color 名称时不生效
	 */
	options: [Object, Function] as PropType<TagOptions>,
	/**
	 * 涨跌方向：数值按正负判断，或直接指定 up、down、flat；颜色未指定时方向即名称，默认绿涨红跌
	 */
	trend: [Number, String],
	/**
	 * 文本，或 { 名称: 文本 }；默认插槽优先
	 */
	label: [String, Number, Object] as PropType<string | number | Record<string, string | number>>,
	/**
	 * 图标名，或 { 名称: 图标名 }；为 true 时使用 color 中的图标；有 trend 时缺省为箭头，false 不显示
	 */
	icon: {
		type: [Boolean, String, Object] as PropType<boolean | string | Record<string, string>>,
		// 区分没传（按 trend 显示箭头）与 false
		default: void 0
	}
};
export type Props = ExtractPropTypes<typeof props>;
