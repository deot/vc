import { computed, shallowReactive, watch } from 'vue';
import { isEqual } from 'lodash-es';
import { useControlled } from '@deot/vc-hooks';
import type { MenuOption, MenuValue } from './types';
import { createNodes, getPath } from './menu-nodes';
import type { MenuNode } from './menu-nodes';
import type { Props } from './menu-props';
import type { Events } from './use-menu';
import type { EventEmit } from '../_internal/events';

type StateProps = Pick<
	Props,
	'modelValue' | 'data' | 'expandedValues' | 'defaultExpandAll' | 'accordion' | 'collapsible' | 'keyValue'
>;

/**
 * 菜单的数据：节点索引、选中与展开
 * @param props ~
 * @param emit ~
 * @returns ~
 */
export const useMenuState = (props: Readonly<StateProps>, emit: EventEmit<Events>) => {
	const tree = computed(() => createNodes(props.data as MenuOption[], props.keyValue));

	// 选中
	const { current: activeValue, set: setActiveValue } = useControlled(props as StateProps, 'modelValue', true);
	const activeNode = computed(() => {
		return activeValue.value === void 0 ? void 0 : tree.value.map.get(activeValue.value);
	});
	// 选中项与它的祖先：每行只查一次，不逐行遍历下级；存标识而不是节点，服务端渲染时 computed 不缓存，每次得到的节点不同
	const activeIds = computed(() => new Set(getPath(activeNode.value).map(it => it.id)));

	const select = ({ value }: MenuNode) => {
		if (value === void 0 || value === activeValue.value) return;
		setActiveValue(value);
		emit('update:modelValue', value);
		emit('change', value);
	};

	// 展开：有 value 的在 expandedValues 里，没有的由组件记录
	const { current: expandedValues, set: setExpandedValues } = useControlled(props as StateProps, 'expandedValues');
	const anonymousIds = shallowReactive(new Set<MenuValue>());
	const expandedIds = computed(() => new Set([...(expandedValues.value || []), ...anonymousIds]));

	// 始终展开的分组：标题不可点
	const isStatic = (node: MenuNode) => !!node.children.length && !(node.collapsible ?? props.collapsible);
	const isExpanded = (node: MenuNode) => !!node.children.length && (isStatic(node) || expandedIds.value.has(node.id));

	// 因选中项变化而展开的最外层祖先
	let revealId: MenuValue | undefined;

	// 不在 data 里的展开值原样保留（如数据还没到、权限变化）
	const setExpanded = (nodes: MenuNode[], expanded: boolean) => {
		revealId = void 0;
		const values = new Set(expandedValues.value);
		const write = (node: MenuNode, isAdd: boolean) => {
			(node.id === node.value ? values : anonymousIds)[isAdd ? 'add' : 'delete'](node.id);
		};
		expanded && props.accordion && nodes.forEach((node) => {
			(node.parent?.children || tree.value.nodes).forEach(it => it.id !== node.id && write(it, false));
		});
		nodes.forEach(node => write(node, expanded));

		const next = [...values];
		if (isEqual(next, expandedValues.value || [])) return;
		setExpandedValues(next);
		emit('update:expandedValues', next);
	};

	// 只处理新出现的分支：数据异步到达、增减时，已出现过的保持现状
	const seen = new Set<MenuValue>();
	watch(tree, ({ map }) => {
		if (!props.defaultExpandAll || props.accordion) return;
		const nodes = [...map.values()].filter(node => node.children.length && !seen.has(node.id));
		nodes.forEach(node => seen.add(node.id));
		nodes.length && setExpanded(nodes, true);
	}, { immediate: true });

	// 选中项变化时展开它的祖先，不收起其它分支（accordion 除外）
	watch(() => activeNode.value?.id, () => {
		const parents = getPath(activeNode.value?.parent).filter(node => !isExpanded(node));
		if (!parents.length) return;
		setExpanded(parents, true);
		revealId = parents[0].id;
	}, { immediate: true });

	/**
	 * 展开动画结束后调用：这次展开是不是由选中项变化引起的；只算一次，用户自己展开的不算
	 * @param node ~
	 * @returns ~
	 */
	const consumeReveal = (node: MenuNode) => {
		if (node.id !== revealId) return false;
		revealId = void 0;
		return true;
	};

	return { tree, activeNode, activeIds, select, isStatic, isExpanded, setExpanded, consumeReveal };
};
