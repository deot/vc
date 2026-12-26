import type { ExtractPropTypes, PropType } from 'vue';
import type { IconType } from '../icon/icon-props';

export type ButtonType = 'default' | 'primary' | 'text' | 'success' | 'error' | 'warning';
export type ButtonSize = 'mini' | 'small' | 'medium' | 'large';

export const props = {
	tag: {
		type: String,
		default: 'button'
	},
	// type、size、disabled 不设默认值：没有传时取 ButtonGroup 的，再没有时为 default、medium、false（见 use-button.tsx）
	type: String as PropType<ButtonType>,
	size: String as PropType<ButtonSize>,
	wait: {
		type: Number,
		default: 250
	},
	icon: String as PropType<IconType>,
	disabled: {
		type: Boolean as PropType<boolean | undefined>,
		default: undefined
	},
	// 加载中：显示加载图标，不响应点击；click 返回 Promise 时自动进入，两者任一成立即为加载中
	loading: Boolean,
	// 长按确认（毫秒）：大于 0 时按住该时长才触发 click
	hold: {
		type: Number,
		default: 0
	},
	circle: Boolean,
	round: Boolean,
	long: Boolean,
	solid: Boolean,
	dashed: Boolean,
	htmlType: {
		type: String as PropType<'button' | 'submit' | 'reset'>,
		default: 'button'
	},
};
export type Props = ExtractPropTypes<typeof props>;
