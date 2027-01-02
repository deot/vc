/** @jsxImportSource vue */

import { defineComponent, withModifiers } from 'vue';
import { useDrag } from '@deot/vc-hooks';
import { useCarousel, DRAG_THRESHOLD, emits } from '../use-carousel';
import { CustomerProp } from '../../customer/customer-prop';
import { props as carouselProps } from '../carousel-props';
import { toRem } from '@deot/vc-shared';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-carousel';

export const MCarousel = defineComponent({
	name: COMPONENT_NAME,
	props: {
		...carouselProps,
		dots: {
			type: [String, Boolean],
			default: false,
		},
		indicator: {
			type: Boolean,
			default: true,
		}
	},
	emits,
	slots: Object as DefaultSlots,
	setup(props, context) {
		const { slots } = context;
		const carousel = useCarousel(props, context);
		const { wrapper, content } = carousel;

		let scrollStatus = 0;

		const drag = useDrag({
			suppressClick: DRAG_THRESHOLD,
			start: (_, point) => {
				scrollStatus = 0;
				return carousel.handleStart(point);
			},
			move: (e, point) => {
				const absX = Math.abs(point.screenX - carousel.startX.value);
				const absY = Math.abs(point.screenY - carousel.startY.value);

				if (!props.vertical && absX > absY && scrollStatus !== 1) {
					e.preventDefault();
					carousel.handleMove(point);
					scrollStatus = 2;
					return;
				}
				if (props.vertical && absY > absX) {
					e.preventDefault();
					carousel.handleMove(point);
					return;
				}
				if (scrollStatus === 0) {
					scrollStatus = 1;
				}
			},
			end: () => {
				carousel.handleEnd();
				scrollStatus = 0;
			},
			cancel: () => {
				carousel.handleCancel();
				scrollStatus = 0;
			}
		});

		return () => {
			return (
				<div
					ref={wrapper}
					class={['vcm-carousel', `is-${carousel.direction.value}`]}
					onTouchstart={withModifiers(drag.listeners.onTouchstart, ['stop'])}
					onTouchmove={withModifiers(drag.listeners.onTouchmove, ['stop'])}
					onTouchend={withModifiers(drag.listeners.onTouchend, ['stop'])}
					onTouchcancel={withModifiers(drag.listeners.onTouchcancel, ['stop'])}
				>
					<div
						ref={content}
						style={{
							// 数字为 750 稿长度，字符串原样作为 CSS 长度；不传时随内容
							height: props.height ? toRem(props.height) : undefined,
						}}
						class="vcm-carousel__wrapper"
					>
						{slots.default?.()}
					</div>
					{
						props.dots && (
							<ul class={['vcm-carousel__dots', ...carousel.dotsClasses.value]}>
								{carousel.items.value.map((_, index) => (
									<li
										key={index}
										class={[
											'vcm-carousel__dot',
											'is-' + carousel.direction.value,
											{ 'is-active': index === carousel.activeIndex.value }
										]}
										onClick={(e: Event) => {
											e.stopPropagation();
											carousel.handleDotClick(index);
										}}
									>
										<button class="vcm-carousel__button">
											{carousel.hasLabel.value && (
												<CustomerProp wrap tag="span" source={carousel.items.value[index].props} name="label" />
											)}
										</button>
									</li>
								))}
							</ul>
						)
					}
					{
						!props.card && props.indicator && (
							<div class="vcm-carousel__indicator">
								<span>{carousel.activeIndex.value + 1}</span>
								<span> / </span>
								<span>{carousel.items.value.length}</span>
							</div>
						)
					}
				</div>
			);
		};
	}
});
