import { computed } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { useControlled } from '@deot/vc-hooks';
import type { LayoutSidebarCollapseEvent, LayoutSidebarCollapseSource, LayoutSidebarSlotProps } from './types';
import { defineEvents } from '../_internal/events';

export type MobileSlots = SlotsType<{
	default?: (e: LayoutSidebarSlotProps) => any;
	header?: (e: LayoutSidebarSlotProps) => any;
	footer?: (e: LayoutSidebarSlotProps) => any;
}>;

export type Slots = SlotsType<{
	default?: (e: LayoutSidebarSlotProps) => any;
	header?: (e: LayoutSidebarSlotProps) => any;
	footer?: (e: LayoutSidebarSlotProps) => any;
	trigger?: (e: LayoutSidebarSlotProps) => any;
}>;

interface Events {
	'update:collapsed': [collapsed: boolean];
	'collapse-change': [e: LayoutSidebarCollapseEvent];
}

export const emits = defineEvents<Events>({ 'update:collapsed': null, 'collapse-change': null });

/**
 * 两端共用的收起状态：传了 collapsed 就以它为准，没传时由组件记录
 * @param props ~
 * @param props.collapsed ~
 * @param context ~
 * @param context.emit ~
 * @param context.expose ~
 * @param options ~
 * @param options.mobile 移动端盖在页面上，没传 collapsed 时初始收起；桌面端初始展开
 * @returns collapsed：当前是否收起；change：请求改变；slotProps：插槽的参数，toggle 也用于按钮
 */
export const useLayoutSidebar = (
	props: { readonly collapsed?: boolean },
	{ emit, expose }: Pick<SetupContext<typeof emits>, 'emit' | 'expose'>,
	{ mobile = false } = {}
) => {
	const { current, set } = useControlled(props, 'collapsed');
	const collapsed = computed(() => current.value ?? mobile);

	const change = (value: boolean, source: LayoutSidebarCollapseSource) => {
		if (value === collapsed.value) return;
		set(value);
		emit('update:collapsed', value);
		emit('collapse-change', { collapsed: value, source });
	};
	const createToggle = (source: LayoutSidebarCollapseSource) => {
		return (value?: boolean) => change(typeof value === 'boolean' ? value : !collapsed.value, source);
	};
	const toggle = createToggle('trigger');
	expose({ toggle: createToggle('method') });

	const slotProps = computed<LayoutSidebarSlotProps>(() => ({ collapsed: collapsed.value, toggle }));

	return { collapsed, change, toggle, slotProps };
};
