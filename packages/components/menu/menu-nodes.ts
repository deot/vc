import type { MenuKeyValue, MenuOption, MenuValue } from './types';
import { VcError } from '../vc/error';

const FIELDS = [
	'value', 'label', 'icon', 'badge', 'to', 'href', 'disabled', 'collapsible', 'divider', 'children', 'popoverOptions', 'class', 'style', 'attrs'
] as const;
export type MenuField = typeof FIELDS[number];

// 按 keyValue 读出的字段，加上在树中的位置
export interface MenuNode extends MenuOption {
	// value；没有 value 或 value 重复时为由位置得出的标识，不与 value 冲突
	id: MenuValue;
	item: MenuOption;
	children: MenuNode[];
	parent?: MenuNode;
	index: number;
	level: number;
}

/**
 * 由 data 得到节点，不改动 data
 * @param data ~
 * @param keyValue 字段映射
 * @returns nodes：第一级的节点；map：标识 → 节点
 */
export const createNodes = (data: MenuOption[], keyValue: MenuKeyValue = {}) => {
	const map = new Map<MenuValue, MenuNode>();

	const create = (items: MenuOption[], parent?: MenuNode): MenuNode[] => items.map((item, index) => {
		const node = { item, parent, index, level: parent ? parent.level + 1 : 1 } as MenuNode;
		FIELDS.forEach((field) => {
			node[field] = item[keyValue[field] || field];
		});

		const { value, label } = node;
		const isDuplicate = value !== void 0 && map.has(value);
		isDuplicate && new VcError('menu', `value 重复：${value}，选中与展开以先出现的为准`);
		if (value === void 0 || isDuplicate) {
			// 优先用名称：同级增减时（如权限变化）展开状态仍对得上
			const base = `vc-menu:${parent?.id ?? ''}/${typeof label === 'string' && !isDuplicate ? label : index}`;
			node.id = map.has(base) ? `${base}:${index}` : base;
		} else {
			node.id = value;
		}
		map.set(node.id, node);

		// 空数组按叶子处理
		node.children = create((node.children as MenuOption[] | undefined) || [], node);
		return node;
	});

	return { nodes: create(data), map };
};

/**
 * 祖先节点与自己，由外到内
 * @param node ~
 * @returns ~
 */
export const getPath = (node?: MenuNode) => {
	const path: MenuNode[] = [];
	for (let it = node; it; it = it.parent) {
		path.unshift(it);
	}
	return path;
};
