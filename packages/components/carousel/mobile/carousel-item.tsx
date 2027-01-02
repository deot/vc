/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { props as carouselItemProps } from '../carousel-item-props';
import { useCarouselItem } from '../use-carousel-item';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-carousel-item';

export const MCarouselItem = defineComponent({
	name: COMPONENT_NAME,
	props: carouselItemProps,
	slots: Object as DefaultSlots,
	setup(props, context) {
		const { slots } = context;
		const it = useCarouselItem(props, context, { rem: true });
		return () => {
			return (
				<div
					vShow={it.isReady.value}
					style={it.itemStyle.value}
					class={{
						'vcm-carousel-item': true,
						'is-active': it.isActive.value,
						'is-card': it.isCard.value,
						'is-animating': it.isAnimating.value && !it.isMove.value,
						'is-in-stage': it.isInStage.value,
					}}
					onClick={it.handleItemClick}
				>
					{
						it.isCard.value && !it.isActive.value && (
							<div class="vcm-carousel-item__mask" />
						)
					}
					{slots.default?.()}
				</div>
			);
		};
	}
});
