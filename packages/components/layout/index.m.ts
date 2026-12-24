import { Layout, LayoutFooter, LayoutHeader } from '.';
import { MLayoutContent } from './mobile/layout-content.tsx';
import { MLayoutSidebar } from './mobile/layout-sidebar.tsx';
import './mobile/style.scss';

// 除侧栏、内容区外两端通用；LayoutTabs 只用于桌面端
export const MLayout = Layout;
export const MLayoutHeader = LayoutHeader;
export const MLayoutFooter = LayoutFooter;
export { MLayoutContent, MLayoutSidebar };
