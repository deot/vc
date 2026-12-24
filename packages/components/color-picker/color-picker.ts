import { defineComponent } from 'vue';
import { props as colorPickerProps } from './color-picker-props';
import { useColorPicker, emits } from './hooks/use-color-picker';
import type { Slots } from './hooks/use-color-picker';

const COMPONENT_NAME = 'vc-color-picker';

export const ColorPicker = defineComponent({
	name: COMPONENT_NAME,
	props: colorPickerProps,
	inheritAttrs: false,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useColorPicker(props, context);
	}
});
