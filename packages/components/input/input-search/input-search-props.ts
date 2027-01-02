import type { ExtractPropTypes, SlotsType } from 'vue';
import { props as inputProps } from '../input-props';
import { defineEvents } from '../../_internal/events';
import { emits as inputEmits } from '../hooks/use-input';

export type Slots = SlotsType<{
	prepend?: () => any;
	append?: () => any;
}>;

interface Events {
	// 点击搜索按钮时为鼠标事件
	enter: [e: KeyboardEvent | MouseEvent];
}

export const emits = { ...inputEmits, ...defineEvents<Events>({ enter: null }) };

export const props = {
	...inputProps,
	enterText: {
		type: [Boolean, String],
		default: true
	}
};
export type Props = ExtractPropTypes<typeof props>;
