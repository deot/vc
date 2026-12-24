import { defineComponent } from 'vue';
import { props as affixProps } from './affix-props';
import { useAffix, emits } from './use-affix';
import type { Slots } from './use-affix';

const COMPONENT_NAME = 'vc-affix';

export const Affix = defineComponent({
	name: COMPONENT_NAME,
	emits,
	slots: Object as Slots,
	props: affixProps,
	setup(props, context) {
		return useAffix(props, context);
	}
});
