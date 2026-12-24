import { Layout, LayoutContent, LayoutFooter, LayoutHeader } from '.';
import { MLayoutSidebar } from './mobile/layout-sidebar.tsx';
import './mobile/style.scss';

// 除侧栏外两端通用；LayoutTabs 只用于桌面端
export const MLayout = Layout;
export const MLayoutHeader = LayoutHeader;
export const MLayoutContent = LayoutContent;
export const MLayoutFooter = LayoutFooter;
export { MLayoutSidebar };
