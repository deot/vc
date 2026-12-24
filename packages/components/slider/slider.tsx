import { defineComponent } from 'vue';
import { props as sliderProps } from './slider-props';
import { useSlider, emits } from './use-slider';
import type { Slots } from './use-slider';

const COMPONENT_NAME = 'vc-slider';

export const Slider = defineComponent({
	name: COMPONENT_NAME,
	props: sliderProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useSlider(props, context);
	}
});
