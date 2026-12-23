import { createSSRApp, h } from 'vue';
import type { Component } from 'vue';

export type Components = Record<string, Component>;

/**
 * 入口导出的全部组件，含没有注册的（如 Theme、PortalView）
 * @param entry 入口模块
 * @returns 组件集合
 */
export const pickComponents = (entry: Record<string, any>): Components => {
	return Object.fromEntries(Object.entries(entry).filter(([key, value]) => /^[A-Z]/.test(key) && (value?.setup || value?.render)));
};

export interface Case {
	name: string;
	props?: Record<string, any>;
	// 参数为组件集合：插槽中的子组件与外层取自同一份
	slots?: Record<string, (components: Components) => any>;
}

// 只能放在父组件里使用的子组件；移动端同名加 M
const PARENTS: Record<string, string> = {
	CarouselItem: 'Carousel',
	CollapseItem: 'Collapse',
	FormItem: 'Form',
	TableColumn: 'Table',
	TabsPane: 'Tabs'
};

// 渲染为 <img>，没有子节点
const VOID = ['ThemeImage'];

/**
 * 服务端与客户端用各自的组件集合创建同样的应用
 * @param components 组件集合
 * @param root0 ~
 * @param root0.name 组件名
 * @param root0.props ~
 * @param root0.slots 缺省时默认插槽为文字
 * @returns 应用；渲染中的错误直接抛出
 */
export const createCase = (components: Components, { name, props, slots }: Case) => {
	const current: Case['slots'] = slots || (VOID.includes(name) ? {} : { default: () => 'x' });
	const children = Object.fromEntries(Object.entries(current!).map(([key, slot]) => [key, () => slot(components)]));
	const node = () => h(components[name], props || null, children);
	const parent = PARENTS[name] || (PARENTS[name.slice(1)] && `M${PARENTS[name.slice(1)]}`);
	const app = createSSRApp({ render: () => (parent ? h(components[parent], null, { default: node }) : node()) });
	app.config.errorHandler = (e) => { throw e; };
	return app;
};
