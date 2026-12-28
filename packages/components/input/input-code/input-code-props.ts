import type { ExtractPropTypes, PropType } from 'vue';

export const INPUT_CODE_TYPES = ['text', 'password'] as const;
export const INPUT_CODE_SIZES = ['small', 'medium', 'large'] as const;
export const INPUT_CODE_THEMES = ['border', 'fill'] as const;

export type InputCodePattern = RegExp | ((e: { value: string; index: number }) => boolean);

export const props = {
	modelValue: {
		type: [String, Number],
		default: ''
	},
	// 格数，即最多输入的字符数
	maxlength: {
		type: Number,
		default: 6
	},
	// 每个字符是否允许，输入、粘贴、自动填充都按它过滤；函数的 value 为当前字符，index 为它要落入的格子
	pattern: {
		type: [RegExp, Function] as PropType<InputCodePattern>,
		default: () => /\d/
	},
	// password 显示为圆点
	type: {
		type: String as PropType<typeof INPUT_CODE_TYPES[number]>,
		default: 'text',
		validator: (v: string) => INPUT_CODE_TYPES.includes(v as any)
	},
	// 空格子的占位：一个字符时每格相同，多个字符时逐位对应
	placeholder: String,
	// border 描边；fill 浅灰底，聚焦、出错时才有边框
	theme: {
		type: String as PropType<typeof INPUT_CODE_THEMES[number]>,
		default: 'border',
		validator: (v: string) => INPUT_CODE_THEMES.includes(v as any)
	},
	size: {
		type: String as PropType<typeof INPUT_CODE_SIZES[number]>,
		default: 'medium',
		validator: (v: string) => INPUT_CODE_SIZES.includes(v as any)
	},
	// 错误态，与 FormItem 的校验错误任一成立即生效
	error: {
		type: Boolean,
		default: false
	},
	disabled: {
		type: Boolean,
		default: false
	},
	readonly: {
		type: Boolean,
		default: false
	},
	// 根节点的 id，inputId 为原生输入框的 id
	id: String,
	inputId: String
};
export type Props = ExtractPropTypes<typeof props>;
