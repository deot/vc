/** @jsxImportSource vue */

import { defineComponent, nextTick, provide, ref, watch } from 'vue';
import { toRem } from '@deot/vc-shared';
import { props as layoutSidebarProps } from './layout-sidebar-props';
import { MPopup } from '../../popup/index.m';
import { emits, useLayoutSidebar } from '../use-layout-sidebar';
import type { MobileSlots } from '../use-layout-sidebar';
import type { LayoutSidebarContext } from '../types';

const COMPONENT_NAME = 'vcm-layout-sidebar';

/**
 * 移动端侧栏：展开时盖在页面上（遮罩、滑动关闭、焦点与滚动锁定由 MPopup 处理），不占布局宽度
 * 没有声明的属性透传给 MPopup，如 maskClosable、swipeClosable
 */
export const MLayoutSidebar = defineComponent({
	name: COMPONENT_NAME,
	props: layoutSidebarProps,
	emits,
	slots: Object as MobileSlots,
	setup(props, context) {
		const { slots } = context;
		const { collapsed, change, slotProps } = useLayoutSidebar(props, context, { mobile: true });

		// 由里面的 MMenu 在选中或跳转后调用
		provide<LayoutSidebarContext>('vc-layout-sidebar', { close: () => props.closeOnSelect && change(true, 'select') });

		/**
		 * 传给 MPopup 的显示状态
		 * 由 MPopup 发起的关闭（遮罩、滑动）：立即请求收起，但离场结束后才同步给它，否则滑动关闭的滑出会被离场动画打断
		 */
		const visible = ref(!collapsed.value);
		let closedByPopup = false;
		watch(collapsed, v => closedByPopup || (visible.value = !v));

		const beforeClose = () => {
			closedByPopup = true;
			change(true, 'trigger');
			return true;
		};
		const handleClose = async () => {
			closedByPopup = false;
			visible.value = false;
			await nextTick();
			// 传入的 collapsed 没有改变，或离场中又要求展开：重新打开
			visible.value = !collapsed.value;
		};

		// 首次展开才渲染内容；等面板显示后再挂载，Menu 才能把选中项滚入可视区
		const isRendered = ref(visible.value);
		watch(visible, v => v && !isRendered.value && nextTick(() => (isRendered.value = true)));

		return () => {
			const { header, footer } = slots;
			return (
				<MPopup
					class={COMPONENT_NAME}
					modelValue={visible.value}
					placement={props.placement}
					scrollable={props.scrollable}
					content={() => isRendered.value && slots.default?.(slotProps.value)}
					wrapperClass="vcm-layout-sidebar__panel"
					wrapperStyle={{ width: toRem(props.width) }}
					beforeClose={beforeClose}
					onClose={handleClose}
				>
					{{
						header: header && (() => header(slotProps.value)),
						footer: footer && (() => footer(slotProps.value))
					}}
				</MPopup>
			);
		};
	}
});
