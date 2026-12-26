import { h } from 'vue';
import type { VNode } from 'vue';
import { TableColumn } from './table-column';
import { isPlainType } from './table-column-config';
import type { TableColumnOption } from '../types';

/**
 * vnode 的 key：prop，其次特殊列的 type、label、下标；带上 type，type 变化时重新创建列；重复时加序号
 * @param option 列配置
 * @param index 下标
 * @param used 同一层已用过的 key
 * @returns key
 */
const getKey = (option: TableColumnOption, index: number, used: Map<string, number>) => {
	const type = option.type || 'default';
	const base = `${type}:${option.prop ?? (isPlainType(type) ? option.label ?? index : '')}`;
	const count = used.get(base) || 0;
	used.set(base, count + 1);
	return count ? `${base}#${count}` : base;
};

// 渲染过的 children 数组：同一数组再次渲染时子列插槽标为稳定，Table 重渲染时分组列不必跟着重渲染
// （同模板编译出的插槽；数组内容的变化由分组列自身的渲染追踪）
const renderedChildren = new WeakSet<TableColumnOption[]>();

/**
 * 把 columns 配置展开成 TableColumn 节点（分组的 children 作为其默认插槽），与模板写法走同一套注册
 * @param options 列配置
 * @returns TableColumn 节点
 */
export const renderColumnOptions = (options?: TableColumnOption[]): VNode[] => {
	if (!options?.length) return [];
	const used = new Map<string, number>();
	return options.flatMap((option, index) => {
		if (!option) return [];
		const { children, ...props } = option;
		(props as Record<string, unknown>).key = getKey(option, index, used);
		if (!children?.length) return h(TableColumn, props);
		const slots = { default: () => renderColumnOptions(children), $stable: renderedChildren.has(children) };
		renderedChildren.add(children);
		return h(TableColumn, props, slots);
	});
};
