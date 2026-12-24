import type { ExtractPropTypes } from 'vue';
import { omit } from 'lodash-es';
import { props as layoutSidebarProps } from '../layout-sidebar-props';

// 盖在页面上，收起即关闭：没有收起宽度、断点与内置按钮；内容区由 MScroller 原生滚动
const desktopKeys = ['tag', 'collapsedWidth', 'breakpoint', 'collapsible', 'scrollerOptions'] as const;

export const props = {
	...(omit(layoutSidebarProps, desktopKeys) as Omit<typeof layoutSidebarProps, typeof desktopKeys[number]>),
	// 数字为 750 稿长度（默认 600 即屏宽的 80%，同 MDrawer），字符串为 CSS 长度
	width: {
		...layoutSidebarProps.width,
		default: 600
	}
};
export type Props = ExtractPropTypes<typeof props>;
