import type { ComponentInternalInstance, SetupContext } from 'vue';

/**
 * 按值声明类型的内容：html 按 HTML 渲染，text 及其它类型按文本渲染
 */
export type CustomerData = {
	type: string;
	value: any;
};

/**
 * 渲染函数（插槽也是函数）：第一个参数是写在 Customer 上的其他属性（class / style / 事件监听与 tag / wrap 除外）
 */
export type CustomerRender = (attrs: Record<string, any>, context: SetupContext) => any;

/**
 * 各组件的标题、内容等属性共用（见 valueType）
 */
export type CustomerContent = string | number | CustomerRender | CustomerData | null;

/**
 * 同上，另外接受布尔值（视为没有内容）
 */
export type CustomerValue = CustomerContent | boolean;

/**
 * 空状态的种类：empty 没有数据；noMatch 有搜索词但没有匹配的结果
 */
export type EmptyType = 'empty' | 'noMatch';

/**
 * 读取全局 renderEmpty 的组件，移动端用同一个名称（MSelect 为 Select）
 */
export type EmptyName = 'Select' | 'TreeSelect' | 'Cascader' | 'Tree' | 'Table';

/**
 * 全局的空状态内容：返回 undefined 时沿用内置文案，返回 null 时不显示内容
 */
export type RenderEmpty = (data: {
	name: EmptyName;
	type: EmptyType;
	mobile: boolean;
	// 显示空状态的组件；移动端的选择组件为弹层内的视图
	instance: ComponentInternalInstance;
}) => any;
