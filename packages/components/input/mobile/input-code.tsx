import { defineComponent } from 'vue';
import { props as inputCodeProps } from '../input-code/input-code-props';
import { useInputCode, emits } from '../input-code/use-input-code';
import type { Slots } from '../input-code/use-input-code';

const COMPONENT_NAME = 'vcm-input-code';

/**
 * 移动端验证码输入：属性、事件、插槽与 InputCode 相同，根节点另有标记类 vcm-input-code，尺寸随 --vc-rem 缩放（750 稿）
 */
export const MInputCode = defineComponent({
	name: COMPONENT_NAME,
	inheritAttrs: false,
	props: inputCodeProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useInputCode(props, context, { mobile: true });
	}
});
