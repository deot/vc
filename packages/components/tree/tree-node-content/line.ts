import { computed } from 'vue';
import { findLast } from 'lodash-es';
import type { TreeNode } from '../store';

export type TreeLine = {
	// 需要画贯穿整行的线的祖先（该祖先之后还有可见的同级），以往上几级表示：1 为父节点
	ancestors: number[];
	// 自己前 / 后是否有可见的同级：图标上方 / 下方的线
	prev: boolean;
	next: boolean;
};

const isVisible = (node: TreeNode) => node.states.visible;

// 第一个 / 最后一个可见的子节点：分开缓存，其中一个没变时不影响只依赖它的行
const createEdge = (parent: TreeNode) => ({
	first: computed(() => parent.childNodes.find(isVisible)),
	last: computed(() => findLast(parent.childNodes, isVisible))
});

const edges = new WeakMap<TreeNode, ReturnType<typeof createEdge>>();

const getEdge = (parent: TreeNode) => {
	let edge = edges.get(parent);
	edge || edges.set(parent, (edge = createEdge(parent)));
	return edge!;
};

/**
 * 一行的连接线（showLine）：竖线把同级节点连起来，每行只画自己范围内的部分
 * 	- 首尾按父节点缓存，用到时才创建：首尾没变时，依赖它的行不会重新渲染
 * @param node ~
 * @returns ~
 */
export const getLine = (node: TreeNode): TreeLine => {
	const ancestors: number[] = [];
	const { parentNode } = node;
	// 已从树中移除、尚未卸载的行
	if (!parentNode) return { ancestors, prev: false, next: false };

	for (let it = parentNode, distance = 1; it.parentNode; it = it.parentNode, distance++) {
		getEdge(it.parentNode).last.value !== it && ancestors.push(distance);
	}
	const { first, last } = getEdge(parentNode);
	return {
		ancestors,
		prev: first.value !== node,
		next: last.value !== node
	};
};
