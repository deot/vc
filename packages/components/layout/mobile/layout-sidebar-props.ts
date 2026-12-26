import type { ExtractPropTypes } from 'vue';
import { omit } from 'lodash-es';
import { props as layoutSidebarProps } from '../layout-sidebar-props';

// 盖在页面上，收起即关闭：没有收起宽度、断点、内置按钮、拖动与快捷键；内容区由 MScroller 原生滚动
const desktopKeys = [
	'tag', 'collapsedWidth', 'breakpoint', 'collapsible', 'resizable', 'minWidth', 'maxWidth', 'shortcut', 'scrollerOptions'
] as const;

export const props = {
	...(omit(layoutSidebarProps, desktopKeys) as Omit<typeof layoutSidebarProps, typeof desktopKeys[number]>),
	// 数字为 750 稿长度（默认 600 即屏宽的 80%，同 MDrawer），字符串为 CSS 长度
	width: {
		...layoutSidebarProps.width,
		default: 600
	},
	// 里面的 MMenu 选中或跳转后收起
	closeOnSelect: {
		type: Boolean,
		default: true
	}
};
export type Props = ExtractPropTypes<typeof props>;
