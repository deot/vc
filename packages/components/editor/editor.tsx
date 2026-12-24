import { defineComponent } from 'vue';
import { defaults } from './default-options';
import { props as editorProps } from './editor-props';
import { useEditor, emits } from './use-editor';
import type { Slots } from './use-editor';

const COMPONENT_NAME = 'vc-editor';

export const Editor = defineComponent({
	name: COMPONENT_NAME,
	props: editorProps,
	defaults,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useEditor(props, context);
	}
});
