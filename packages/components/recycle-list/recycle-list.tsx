import { defineComponent } from 'vue';
import { props as recycleListProps } from './recycle-list-props';
import { useRecycleList, emits } from './hooks/use-recycle-list';
import type { Slots } from './hooks/use-recycle-list';

const COMPONENT_NAME = 'vc-recycle-list';

export const RecycleList = defineComponent({
	name: COMPONENT_NAME,
	props: recycleListProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		return useRecycleList(props, context);
	}
});

export type { ScrollToIndexOptions } from './hooks/use-recycle-list';
