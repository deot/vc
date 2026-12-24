/** @jsxImportSource vue */

import { computed, defineComponent, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import { Resize } from '@deot/helper-resize';
import { toPx } from '@deot/vc-shared';
import { props as layoutSidebarProps } from './layout-sidebar-props';
import { Icon } from '../icon';
import { Scroller } from '../scroller';
import { useLocale } from '../locale';
import { emits, useLayoutSidebar } from './use-layout-sidebar';
import type { Slots } from './use-layout-sidebar';

const COMPONENT_NAME = 'vc-layout-sidebar';

export const LayoutSidebar = defineComponent({
	name: COMPONENT_NAME,
	props: layoutSidebarProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		const { slots } = context;
		const { t } = useLocale();
		const root = ref<HTMLElement>();
		const { collapsed, change, toggle, slotProps } = useLayoutSidebar(props, context);

		// 收起后完全隐藏
		const isZero = computed(() => !Number.parseFloat(`${props.collapsedWidth}`));
		// 供侧栏里的 Menu 跟随；完全隐藏时不需要变成图标
		provide(COMPONENT_NAME, computed(() => collapsed.value && !isZero.value));

		// 断点：只在跨过时改变，中间的手动切换保留；首次测量时够宽则保持传入的状态
		let layout: HTMLElement | null | undefined;
		let isNarrow = false;
		const handleResize = () => {
			const { breakpoint } = props;
			if (!breakpoint) return;
			const width = layout?.offsetWidth;
			if (!width || (width < breakpoint) === isNarrow) return;
			isNarrow = !isNarrow;
			change(isNarrow, 'breakpoint');
		};
		// 首次测量引起的收起不播放动画
		const isAnimated = ref(false);
		onMounted(() => {
			layout = root.value!.parentElement;
			layout && Resize.on(layout, handleResize, { shared: true });
			handleResize();
			requestAnimationFrame(() => requestAnimationFrame(() => (isAnimated.value = true)));
		});
		watch(() => props.breakpoint, handleResize);
		onBeforeUnmount(() => Resize.disconnect(handleResize));

		const renderTrigger = () => {
			if (!props.collapsible) return;
			if (slots.trigger) return (<div class="vc-layout-sidebar__trigger">{slots.trigger(slotProps.value)}</div>);
			return (
				<button
					type="button"
					class="vc-layout-sidebar__trigger"
					aria-label={t(collapsed.value ? 'vc.LayoutSidebar.expand' : 'vc.LayoutSidebar.collapse')}
					aria-expanded={!collapsed.value}
					onClick={() => toggle()}
				>
					<Icon type="left" />
				</button>
			);
		};

		return () => {
			const Content = props.tag as 'aside';
			const { placement, scrollable, scrollerOptions } = props;
			const isHidden = collapsed.value && isZero.value;
			const width = toPx(props.width);
			const renderContent = () => slots.default?.(slotProps.value);
			return (
				<Content
					ref={root}
					class={[
						COMPONENT_NAME,
						`is-${placement}`,
						{ 'is-collapsed': collapsed.value, 'is-zero': isZero.value, 'is-animated': isAnimated.value }
					]}
					style={{ 'width': collapsed.value ? toPx(props.collapsedWidth) : width, '--vc-layout-sidebar-width': width }}
				>
					<div class="vc-layout-sidebar__inner" inert={isHidden || void 0}>
						{slots.header && (<div class="vc-layout-sidebar__header">{slots.header(slotProps.value)}</div>)}
						{
							scrollable
								? (
										<Scroller axis="y" native={false} {...scrollerOptions} class="vc-layout-sidebar__content">
											{renderContent}
										</Scroller>
									)
								: (<div class="vc-layout-sidebar__content">{renderContent()}</div>)
						}
						{slots.footer && (<div class="vc-layout-sidebar__footer">{slots.footer(slotProps.value)}</div>)}
					</div>
					{renderTrigger()}
				</Content>
			);
		};
	}
});
