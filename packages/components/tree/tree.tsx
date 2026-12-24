import { defineComponent } from 'vue';
import { props as treeProps, emits as treeEmits } from './tree-props';
import { useTree } from './hooks/use-tree';
import type { Slots } from './hooks/use-tree';

const COMPONENT_NAME = 'vc-tree';

export const Tree = defineComponent({
	name: COMPONENT_NAME,
	props: treeProps,
	emits: treeEmits,
	slots: Object as Slots,
	setup(props, context) {
		return useTree(props, context);
	}
});
