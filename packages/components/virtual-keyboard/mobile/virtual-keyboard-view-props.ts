import type { ExtractPropTypes, PropType, StyleValue } from 'vue';
import { valueType } from '../../customer/customer-props';
import type { CustomerContent } from '../../customer/types';

// 键盘类型：以后增加字母、车牌等时在这里加值，并在 use-keys.ts 里加对应的布局
export const TYPES = ['number'] as const;
export type VirtualKeyboardType = typeof TYPES[number];

export type VirtualKeyboardConfirm = boolean | 'top' | 'right';

export type VirtualKeyboardKeyType = 'default' | 'backspace' | 'hide' | 'ok';

export interface VirtualKeyboardKey {
	// 输入的内容，可以多个字符，如 '00'
	value: string;
	// 显示的内容，不传时为 value
	label?: CustomerContent;
	class?: any;
	style?: StyleValue;
}

// #key 插槽的参数
export interface VirtualKeyboardKeySlotProps {
	// 普通按键为输入的内容，删除键为 Backspace，其余为空字符串
	value: string;
	type: VirtualKeyboardKeyType;
}

const keysType = Array as PropType<Array<string | VirtualKeyboardKey>>;

export const props = {
	type: {
		type: String as PropType<VirtualKeyboardType>,
		default: 'number',
		validator: (v: string) => TYPES.includes(v as VirtualKeyboardType)
	},
	// 发出的始终是字符串，保留开头的 0
	modelValue: {
		type: [String, Number] as PropType<string | number>,
		default: ''
	},
	maxlength: Number,
	// 0 两侧的按键：confirm 为 'right' 时最多两个，其余情况一个（右侧是删除键）
	extraKeys: {
		type: keysType,
		default: () => []
	},
	// 右侧一列按键，最多 4 个，不足时拉高占满；confirm 为 'right' 时这一列放删除与确定，不生效
	sideKeys: {
		type: keysType,
		default: () => []
	},
	// 0–9 乱序
	shuffle: {
		type: Boolean,
		default: false
	},
	/**
	 * 「确定」的位置
	 * - true / 'top'：顶部右侧的文字按钮（true 与 MPicker 的 confirm 一致）
	 * - 'right'：右侧一列，删除键下方的大按钮
	 * - false：没有
	 */
	confirm: {
		type: [Boolean, String] as PropType<VirtualKeyboardConfirm>,
		default: false,
		validator: (v: any) => typeof v === 'boolean' || ['top', 'right'].includes(v)
	},
	okText: String,
	okDisabled: {
		type: Boolean,
		default: false
	},
	title: valueType
};

export type Props = ExtractPropTypes<typeof props>;
