import { defineComponent } from 'vue';
import { props as tagProps } from './tag-props';
import { useTag, emits } from './use-tag';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-tag';

export const Tag = defineComponent({
	name: COMPONENT_NAME,
	props: tagProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useTag(props, context);
	}
});
