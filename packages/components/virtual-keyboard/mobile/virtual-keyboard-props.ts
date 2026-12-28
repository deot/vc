import type { ExtractPropTypes } from 'vue';
import { props as viewProps } from './virtual-keyboard-view-props';

export const props = {
	...viewProps,
	// 是否弹出，支持 v-model:visible
	visible: {
		type: Boolean,
		default: false
	},
	// 顶部左侧的收起按钮
	closable: {
		type: Boolean,
		default: false
	},
	// 点击键盘与默认插槽以外的地方时收起
	closeOnClickOutside: {
		type: Boolean,
		default: true
	},
	zIndex: Number
};

export type Props = ExtractPropTypes<typeof props>;
