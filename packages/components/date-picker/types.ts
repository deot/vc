import type { ComponentInternalInstance } from 'vue';

export type DatePickerType = 'date' | 'datetime' | 'daterange' | 'datetimerange' | 'month' | 'monthrange' | 'quarter' | 'quarterrange' | 'year';

/**
 * 快捷项：value 返回选中的日期（范围类型、quarter 返回 [起, 止]），随后执行 onClick；至少提供其一
 */
export interface DatePickerShortcut {
	text: string;
	value?: () => Date | [Date, Date];
	onClick?: () => void;
}

/**
 * 全局快捷项（VcInstance.options.DatePicker.shortcuts）：组件未传 shortcuts 时使用
 * 	- 数组：所有 type 共用
 * 	- 函数：按 type 返回，返回 undefined 或 [] 时不显示快捷栏；instance 为使用它的 DatePicker
 */
export type DatePickerShortcuts = DatePickerShortcut[] | (
	(data: { type: DatePickerType; instance: ComponentInternalInstance }) => DatePickerShortcut[] | undefined
);
