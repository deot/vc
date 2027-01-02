import type { PropType } from 'vue';
import { props as inputNumberProps } from '../input-number/input-number-props';

export const M_INPUT_NUMBER_THEMES = ['fill', 'border'] as const;
export const M_INPUT_NUMBER_SHAPES = ['square', 'circle'] as const;

export const props = {
	...inputNumberProps,
	// 步进器的填充方案：fill 浅灰底块；border 透明底加 1px 边框。没有步进按钮时不生效（与 MInput 一致）
	theme: {
		type: String as PropType<typeof M_INPUT_NUMBER_THEMES[number]>,
		default: 'fill',
		validator: (v: string) => M_INPUT_NUMBER_THEMES.includes(v as any)
	},
	// 步进按钮的形状：square 方角；circle 圆形按钮、输入区透明
	shape: {
		type: String as PropType<typeof M_INPUT_NUMBER_SHAPES[number]>,
		default: 'square',
		validator: (v: string) => M_INPUT_NUMBER_SHAPES.includes(v as any)
	}
};
