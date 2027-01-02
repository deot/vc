import type { ExtractPropTypes, PropType } from 'vue';
import { props as inputProps, plaintextProps } from '../input-props';
import type { TagsOptions } from '../../_internal/tags';

export interface InputTagBeforeAddPayload {
	// 要添加的文字，已去掉首尾空格
	value: string;
	// 已有的值，含同一批里已经通过的
	values: any[];
}

/**
 * 添加前调用：返回 false（或 Promise 拒绝）不添加，返回字符串则用它代替输入的文字，其它都按原文字添加
 */
export type InputTagBeforeAdd = (payload: InputTagBeforeAddPayload) => unknown;

// 两端共用
export const commonProps = {
	// 同 Input；逐个列出而不用 pick：函数调用会让只引入 MInput 时也打包这里和 lodash
	disabled: inputProps.disabled,
	clearable: inputProps.clearable,
	id: inputProps.id,
	inputId: inputProps.inputId,
	prepend: inputProps.prepend,
	append: inputProps.append,
	afloat: inputProps.afloat,
	allowDispatch: inputProps.allowDispatch,
	...plaintextProps,
	// 数组，或以 separator 连接的字符串；输出的形状与传入的一致，没有传时为字符串（同 Select 多选）
	modelValue: {
		type: [String, Number, Array] as PropType<string | number | any[]>,
		default: void 0
	},
	// modelValue 为字符串时各项之间的连接符
	separator: {
		type: String,
		default: ','
	},
	// 清空时返回的值，modelValue 为数组时不生效（返回 []）
	nullValue: {
		type: [Number, String, Object],
		default: void 0
	},
	// 输入、粘贴时遇到这些字符就拆成多个；粘贴时换行总是拆，modelValue 不是数组时 separator 也总是拆（否则写回后会变成两项）
	splitter: {
		type: [String, Array] as PropType<string | string[]>,
		default: () => [',', '，']
	},
	// 添加前校验或改写，见 InputTagBeforeAdd
	beforeAdd: Function as PropType<InputTagBeforeAdd>,
	// 失焦时添加还没提交的文字；为 false 时清空它
	addOnBlur: {
		type: Boolean,
		default: true
	},
	// 最多几个标签，0 不限
	max: {
		type: Number,
		default: 0,
		validator: (v: number) => v >= 0
	},
	// 单个标签的最大长度
	maxlength: Number,
	placeholder: String,
	readonly: {
		type: Boolean,
		default: false
	},
	// 拖拽标签排序
	draggable: {
		type: Boolean,
		default: false
	},
	// 标签的 Tag 属性（color、type、icon 等），或 ({ value, label }) => 属性，同 Select
	tagOptions: [Object, Function] as PropType<TagsOptions>
};
export type Props = ExtractPropTypes<typeof commonProps>;

// 桌面端：另可折叠
export const props = {
	...commonProps,
	maxTags: Number,
	// 标签最多占用的行数，放不下的折叠为 +N；0 不限，随内容换行
	maxTagLines: {
		type: Number,
		default: 0
	}
};
