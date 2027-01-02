/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { MToast } from '../../toast/index.m';
import { props as clipboardProps } from '../clipboard-props';
import { useClipboard } from '../use-clipboard';
import { emits } from '../clipboard';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-clipboard';

export const MClipboard = defineComponent({
	name: COMPONENT_NAME,
	props: clipboardProps,
	emits,
	slots: Object as DefaultSlots,
	setup() {
		return useClipboard((content: string) => MToast.info({ content }));
	}
});
