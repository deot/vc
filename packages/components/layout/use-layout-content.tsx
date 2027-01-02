/** @jsxImportSource vue */

import { ref } from 'vue';
import type { SetupContext } from 'vue';
import type { Props } from './layout-content-props';
import type { Scroller, ScrollerExposed, ScrollerScrollToOptions } from '../scroller';
import type { DefaultSlots } from '../_internal/slots';

const COMPONENT_NAME = 'vc-layout-content';

/**
 * 内容区：LayoutContent 与 MLayoutContent 共用
 * @param props ~
 * @param context ~
 * @param options ~
 * @param options.mobile 移动端：根节点另有标记类 vcm-layout-content
 * @param options.Scroller 内置的滚动容器；native=false 只对桌面端生效，MScroller 按自己的规则使用原生滚动条
 * @returns 渲染函数
 */
export const useLayoutContent = (
	props: Props,
	context: SetupContext<[], DefaultSlots>,
	options: { mobile?: boolean; Scroller: typeof Scroller }
) => {
	const { slots, expose } = context;
	const { mobile, Scroller: Container } = options;
	const scroller = ref<ScrollerExposed>();

	expose({
		// 内置的 Scroller：读取滚动位置、监听滚动（如切换页面时记录与恢复）
		scroller,
		scrollTo: (options$?: ScrollerScrollToOptions) => scroller.value?.scrollTo(options$)
	});

	return () => {
		const Content = props.tag as 'main';
		const { scrollable, scrollerOptions } = props;
		return (
			<Content class={[COMPONENT_NAME, { 'vcm-layout-content': mobile }]}>
				{
					scrollable
						? (
								<Container
									ref={scroller as any}
									native={false}
									{...scrollerOptions}
									contentClass={[`${COMPONENT_NAME}__view`, scrollerOptions?.contentClass] as any}
								>
									{() => slots.default?.()}
								</Container>
							)
						: slots.default?.()
				}
			</Content>
		);
	};
};
