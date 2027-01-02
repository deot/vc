/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { props as gridProps } from './grid-props';
import { useGrid } from './use-grid';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-grid';

export const Grid = defineComponent({
	name: COMPONENT_NAME,
	props: gridProps,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useGrid(props, context);
	}
});
