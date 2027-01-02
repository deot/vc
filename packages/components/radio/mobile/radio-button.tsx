import { defineComponent } from 'vue';
import { props as radioProps } from '../radio-props';
import { useRadio, emits } from '../use-radio';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-radio-button';

// 单项的按钮样式：外观固定为button，与所在分组的type无关，可与圆点项混用
export const MRadioButton = defineComponent({
	name: COMPONENT_NAME,
	props: radioProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useRadio(props, context, { name: 'vcm-radio', variant: 'button' });
	}
});
