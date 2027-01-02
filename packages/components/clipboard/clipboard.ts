/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { Message } from '../message';
import { props as clipboardProps } from './clipboard-props';
import { useClipboard } from './use-clipboard';
import { defineEvents } from '../_internal/events';
import type { ClipboardValue } from './utils';
import type { DefaultSlots } from '../_internal/slots';

interface Events {
	before: [e: MouseEvent, value: ClipboardValue | undefined];
	after: [value: ClipboardValue];
	error: [error: unknown];
}

export const emits = defineEvents<Events>({ before: null, after: null, error: null });

const COMPONENT_NAME = 'vc-clipboard';

export const Clipboard = defineComponent({
	name: COMPONENT_NAME,
	props: clipboardProps,
	emits,
	slots: Object as DefaultSlots,
	setup() {
		return useClipboard((content: string) => Message.success({ content }));
	}
});
