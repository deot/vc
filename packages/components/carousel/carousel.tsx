/** @jsxImportSource vue */

import { defineComponent, ref, computed, withModifiers } from 'vue';
import type { ComponentInternalInstance } from 'vue';
import { throttle } from 'lodash-es';
import { useDrag } from '@deot/vc-hooks';
import { Icon } from '../icon';
import { TransitionSlide } from '../transition';
import { useCarousel, DRAG_THRESHOLD, emits } from './use-carousel';
import { CustomerProp } from '../customer/customer-prop';

import { props as carouselProps } from './carousel-props';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-carousel';

export const Carousel = defineComponent({
	name: COMPONENT_NAME,
	props: carouselProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, context) {
		const { slots } = context;
		const isHover = ref(false);
		const stepperDisplay = computed(() => {
			return props.stepper && !props.vertical;
		});

		const carousel = useCarousel(props, context);
		const { wrapper, content } = carousel;
		const drag = useDrag({
			start: carousel.handleStart,
			move: carousel.handleMove,
			end: carousel.handleEnd,
			cancel: carousel.handleCancel,
			suppressClick: DRAG_THRESHOLD
		});
		const itemInStage = (item: ComponentInternalInstance, index: number, items: ComponentInternalInstance[]) => {
			const length = items.length;
			const isInStage = item.exposed!.isInStage.value;

			if ((index === length - 1 && isInStage && items[0].exposed!.isActive.value)
				|| (isInStage && items[index + 1] && items[index + 1].exposed!.isActive.value)
			) {
				return 'left';
			} else if ((index === 0 && isInStage && items[length - 1].exposed!.isActive.value)
				|| (isInStage && items[index - 1] && items[index - 1].exposed!.isActive.value)) {
				return 'right';
			}
			return false;
		};

		const handleButtonEnter = (side: string) => {
			if (props.vertical) return;
			carousel.items.value.forEach((item: ComponentInternalInstance, index: number, items: ComponentInternalInstance[]) => {
				if (side === itemInStage(item, index, items)) {
					item.exposed!.isHover.value = true;
				}
			});
		};

		const handleButtonLeave = () => {
			if (props.vertical) return;
			carousel.items.value.forEach((item) => {
				item.exposed!.isHover.value = false;
			});
		};

		const handleDotHover = (index: number) => {
			if (props.trigger === 'hover' && index !== carousel.activeIndex.value) {
				carousel.activeIndex.value = index;
			}
		};

		const handleMouseEnter = () => {
			isHover.value = true;
			carousel.pauseTimer();
		};

		const handleMouseLeave = () => {
			isHover.value = false;
			carousel.startTimer();
		};

		const throttledStep = throttle(carousel.setActiveItem);
		const throttledDotHover = throttle(handleDotHover);
		return () => {
			return (
				<div
					ref={wrapper}
					class={['vc-carousel', `is-${carousel.direction.value}`]}
					onMousedown={withModifiers(drag.listeners.onMousedown, ['stop', 'prevent'])}
					onMouseenter={withModifiers(handleMouseEnter, ['stop'])}
					onMouseleave={withModifiers(handleMouseLeave, ['stop'])}
				>
					<div
						ref={content}
						class="vc-carousel__wrapper"
						style={{ height: props.height ? `${props.height}px` : 'auto' }}
					>
						{
							stepperDisplay.value && (
								<TransitionSlide mode="left-part">
									<button
										vShow={(props.stepper === 'always' || isHover.value) && (props.loop || carousel.activeIndex.value > 0)}
										type="button"
										class="vc-carousel__stepper is-prev"
										onMouseenter={() => handleButtonEnter('left')}
										onMouseleave={handleButtonLeave}
										onClick={withModifiers(() => throttledStep(carousel.activeIndex.value - 1), ['stop'])}
									>
										<Icon type="left" />
									</button>
								</TransitionSlide>
							)
						}
						{
							stepperDisplay.value && (
								<TransitionSlide mode="right-part">
									<button
										vShow={(
											(props.stepper === 'always' || isHover.value)
											&& (props.loop || carousel.activeIndex.value < carousel.items.value.length - 1)
										)}
										type="button"
										class="vc-carousel__stepper is-next"
										onMouseenter={() => handleButtonEnter('right')}
										onMouseleave={handleButtonLeave}
										onClick={withModifiers(() => throttledStep(carousel.activeIndex.value + 1), ['stop'])}
									>
										<Icon type="right" />
									</button>
								</TransitionSlide>
							)
						}
						{slots.default?.()}
					</div>
					{
						props.dots && (
							<ul class={['vc-carousel__dots', ...carousel.dotsClasses.value]}>
								{carousel.items.value.map((item, index) => (
									<li
										key={index}
										class={[
											'vc-carousel__dot',
											`is-${carousel.direction.value}`,
											{ 'is-active': index === carousel.activeIndex.value }
										]}
										onMouseenter={() => throttledDotHover(index)}
										onClick={() => carousel.handleDotClick(index)}
									>
										<button class="vc-carousel__button">
											{carousel.hasLabel.value && (<CustomerProp wrap tag="span" source={item.props} name="label" />)}
										</button>
									</li>
								))}
							</ul>
						)
					}
				</div>
			);
		};
	}
});
