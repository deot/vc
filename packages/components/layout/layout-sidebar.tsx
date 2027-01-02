/** @jsxImportSource vue */

import { computed, defineComponent, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import type { SetupContext } from 'vue';
import { Resize } from '@deot/helper-resize';
import { Keyboard, isEditableTarget, toAriaKeyShortcuts } from '@deot/vc-shared';
import { props as layoutSidebarProps } from './layout-sidebar-props';
import { Icon } from '../icon';
import { Scroller } from '../scroller';
import { useLocale } from '../locale';
import { emits as sidebarEmits, useLayoutSidebar } from './use-layout-sidebar';
import type { Slots } from './use-layout-sidebar';
import { useLayoutSidebarResize } from './use-layout-sidebar-resize';
import type { LayoutSidebarContext } from './types';
import { defineEvents } from '../_internal/events';

const COMPONENT_NAME = 'vc-layout-sidebar';

const emits = { ...sidebarEmits, ...defineEvents<{ 'update:width': [width: number] }>({ 'update:width': null }) };

export const LayoutSidebar = defineComponent({
	name: COMPONENT_NAME,
	props: layoutSidebarProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		const { slots } = context;
		const { t } = useLocale();
		const root = ref<HTMLElement>();
		const { collapsed, change, toggle, slotProps } = useLayoutSidebar(props, context as SetupContext<typeof sidebarEmits>);
		// 收起后完全隐藏
		const isZero = computed(() => !Number.parseFloat(`${props.collapsedWidth}`));
		const { dragging, listeners, getStyle, getValue, handleKeydown } = useLayoutSidebarResize(props, {
			root,
			collapsed,
			isZero,
			change,
			onChange: width => context.emit('update:width', width)
		});

		// 供侧栏里的 Menu 跟随；完全隐藏时不需要变成图标
		provide<LayoutSidebarContext>(COMPONENT_NAME, { collapsed: computed(() => collapsed.value && !isZero.value) });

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

		// 挂载后才订阅：服务端没有键盘
		onMounted(() => watch(() => props.shortcut, (shortcut, _, onCleanup) => {
			shortcut && onCleanup(Keyboard.on(shortcut, (e) => {
				if (e.isComposing || isEditableTarget(e.target)) return;
				e.repeat || change(!collapsed.value, 'shortcut');
				return true;
			}));
		}, { immediate: true }));

		// 侧栏内侧的整条边：点击收起或展开，拖动调整宽度
		const renderEdge = () => {
			const { collapsible, resizable, minWidth, maxWidth } = props;
			// 不能收起时，由外部收起后没有可拖的
			const isResizable = resizable && (collapsible || !collapsed.value);
			if (!collapsible && !isResizable) return;
			const edgeProps = isResizable
				? {
						'role': 'separator',
						'tabindex': 0,
						'aria-orientation': 'vertical' as const,
						'aria-label': t('vc.LayoutSidebar.resize'),
						'aria-valuemin': collapsible ? Number.parseFloat(`${props.collapsedWidth}`) : minWidth,
						'aria-valuemax': maxWidth,
						'aria-valuenow': getValue(),
						...listeners,
						'onKeydown': handleKeydown
					}
				: { 'aria-hidden': true };
			return (
				<div
					class={['vc-layout-sidebar__edge', { 'is-resizable': isResizable, 'is-dragging': dragging.value }]}
					{...edgeProps}
					onClick={() => collapsible && toggle()}
				/>
			);
		};

		const renderTrigger = () => {
			if (!props.collapsible) return;
			if (slots.trigger) return (<div class="vc-layout-sidebar__trigger">{slots.trigger(slotProps.value)}</div>);
			return (
				<button
					type="button"
					class="vc-layout-sidebar__trigger"
					aria-label={t(collapsed.value ? 'vc.LayoutSidebar.expand' : 'vc.LayoutSidebar.collapse')}
					aria-expanded={!collapsed.value}
					aria-keyshortcuts={props.shortcut && toAriaKeyShortcuts(props.shortcut)}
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
			const renderContent = () => slots.default?.(slotProps.value);
			return (
				<Content
					ref={root}
					class={[
						COMPONENT_NAME,
						`is-${placement}`,
						{
							'is-collapsed': collapsed.value,
							'is-zero': isZero.value,
							'is-animated': isAnimated.value && !dragging.value
						}
					]}
					style={getStyle()}
				>
					<div class="vc-layout-sidebar__inner" inert={isHidden || void 0}>
						{slots.header && (<div class="vc-layout-sidebar__header">{slots.header(slotProps.value)}</div>)}
						{
							scrollable
								? (
										<Scroller axis="y" fade native={false} {...scrollerOptions} class="vc-layout-sidebar__content">
											{renderContent}
										</Scroller>
									)
								: (<div class="vc-layout-sidebar__content">{renderContent()}</div>)
						}
						{slots.footer && (<div class="vc-layout-sidebar__footer">{slots.footer(slotProps.value)}</div>)}
					</div>
					{renderEdge()}
					{renderTrigger()}
				</Content>
			);
		};
	}
});
