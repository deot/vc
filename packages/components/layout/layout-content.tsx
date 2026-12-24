/** @jsxImportSource vue */

import { defineComponent, ref } from 'vue';
import { props as layoutContentProps } from './layout-content-props';
import { Scroller } from '../scroller';
import type { ScrollerExposed, ScrollerScrollToOptions } from '../scroller';
import type { DefaultSlots } from '../vc/slots';

const COMPONENT_NAME = 'vc-layout-content';

export const LayoutContent = defineComponent({
	name: COMPONENT_NAME,
	props: layoutContentProps,
	slots: Object as DefaultSlots,
	setup(props, { slots, expose }) {
		const scroller = ref<ScrollerExposed>();

		expose({
			// 内置的 Scroller：读取滚动位置、监听滚动（如切换页面时记录与恢复）
			scroller,
			scrollTo: (options?: ScrollerScrollToOptions) => scroller.value?.scrollTo(options)
		});

		return () => {
			const Content = props.tag as 'main';
			const { scrollable, scrollerOptions } = props;
			return (
				<Content class={COMPONENT_NAME}>
					{
						scrollable
							? (
									<Scroller
										ref={scroller as any}
										native={false}
										{...scrollerOptions}
										contentClass={[`${COMPONENT_NAME}__view`, scrollerOptions?.contentClass] as any}
									>
										{() => slots.default?.()}
									</Scroller>
								)
							: slots.default?.()
					}
				</Content>
			);
		};
	}
});
