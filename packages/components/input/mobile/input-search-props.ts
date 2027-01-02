import type { PropType } from 'vue';
import { props as inputSearchProps } from '../input-search/input-search-props';

export const M_INPUT_SEARCH_THEMES = ['fill', 'inverted'] as const;
export const M_INPUT_SEARCH_SHAPES = ['circle', 'square'] as const;

export const props = {
	...inputSearchProps,
	cancelText: {
		type: String,
		default: undefined
	},
	// 填充方案：fill 白底、输入框浅灰底；inverted 浅灰底、输入框白底
	theme: {
		type: String as PropType<typeof M_INPUT_SEARCH_THEMES[number]>,
		default: 'fill',
		validator: (v: string) => M_INPUT_SEARCH_THEMES.includes(v as any)
	},
	// 输入框的形状：circle 胶囊；square 方角
	shape: {
		type: String as PropType<typeof M_INPUT_SEARCH_SHAPES[number]>,
		default: 'circle',
		validator: (v: string) => M_INPUT_SEARCH_SHAPES.includes(v as any)
	}
};
