/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { props as descriptionsProps } from './descriptions-props';
import { Clipboard } from '../clipboard';
import { FilePreview } from '../file-preview';
import { Popover } from '../popover';
import { useDescriptions } from './use-descriptions';
import type { Slots } from './use-descriptions';

const COMPONENT_NAME = 'vc-descriptions';

export const Descriptions = defineComponent({
	name: COMPONENT_NAME,
	props: descriptionsProps,
	slots: Object as Slots,
	setup(props, context) {
		return useDescriptions(props, context, { Clipboard, FilePreview, Popover });
	}
});
