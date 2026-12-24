import { defineComponent } from 'vue';
import { props as splitterProps } from './splitter-props';
import { useSplitter, emits } from './use-splitter';
import type { Slots } from './use-splitter';

const COMPONENT_NAME = 'vc-splitter';

export const Splitter = defineComponent({
	name: COMPONENT_NAME,
	props: splitterProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useSplitter(props, context);
	}
});
