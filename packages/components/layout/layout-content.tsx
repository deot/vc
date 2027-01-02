import { defineComponent } from 'vue';
import { props as layoutContentProps } from './layout-content-props';
import { useLayoutContent } from './use-layout-content';
import { Scroller } from '../scroller';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-layout-content';

export const LayoutContent = defineComponent({
	name: COMPONENT_NAME,
	props: layoutContentProps,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useLayoutContent(props, context, { Scroller });
	}
});
