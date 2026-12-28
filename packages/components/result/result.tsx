import { defineComponent } from 'vue';
import { props as resultProps } from './result-props';
import { useResult } from './use-result';
import type { Slots } from './use-result';

const COMPONENT_NAME = 'vc-result';

export const Result = defineComponent({
	name: COMPONENT_NAME,
	props: resultProps,
	slots: Object as Slots,
	setup(props, context) {
		return useResult(props, context);
	}
});
