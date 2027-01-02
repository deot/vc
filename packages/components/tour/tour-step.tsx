import { defineComponent, inject, getCurrentInstance, onMounted, onBeforeUnmount } from 'vue';
import type { SlotsType } from 'vue';
import { props as tourStepProps } from './tour-step-props';
import type { TourProvide, TourStepDeclaration, TourEndContext, TourSlotProps, TourStepSlots } from './types';
import { defineEvents } from '../_internal/events';

export type Slots = SlotsType<TourStepSlots & { default?: (e: TourSlotProps) => any }>;

interface Events {
	close: [context: TourEndContext];
}

const emits = defineEvents<Events>({ close: null });

const COMPONENT_NAME = 'vc-tour-step';

export const TourStep = defineComponent({
	name: COMPONENT_NAME,
	props: tourStepProps,
	emits,
	slots: Object as Slots,
	setup(props, { slots, emit }) {
		const tour = inject<TourProvide | null>('vc-tour', null);
		const instance = getCurrentInstance()!;
		const step: TourStepDeclaration = {
			options: props,
			slots,
			onClose: context => emit('close', context),
			getNode: () => instance.vnode.el as Node | null
		};

		onMounted(() => tour?.add(step));
		onBeforeUnmount(() => tour?.remove(step));
		return () => null;
	}
});
