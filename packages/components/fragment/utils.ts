import { Comment, Fragment, isVNode } from 'vue';
import type { Component, VNode } from 'vue';

/**
 * 展开v-for、<template>产生的Fragment，只保留指定类型的组件
 * @param vnodes ~
 * @param types 要保留的组件
 * @param result ~
 * @returns ~
 */
export const getChildren = (vnodes: VNode[] = [], types: Component[], result: VNode[] = []) => {
	vnodes.forEach((vnode) => {
		if (vnode.type === Fragment && Array.isArray(vnode.children)) {
			getChildren(vnode.children as VNode[], types, result);
		} else if (types.includes(vnode.type as Component)) {
			result.push(vnode);
		}
	});
	return result;
};

/**
 * 插槽是否渲染出了内容：条件不成立时得到的是注释节点或空片段（片段的子节点此时尚未规范化，可能是 null / false）
 * @param node 插槽的返回值
 * @returns ~
 */
export const hasContent = (node: unknown): boolean => {
	if (Array.isArray(node)) return node.some(hasContent);
	if (!isVNode(node)) return node != null && typeof node !== 'boolean' && node !== '';
	return node.type === Fragment ? hasContent(node.children) : node.type !== Comment;
};
