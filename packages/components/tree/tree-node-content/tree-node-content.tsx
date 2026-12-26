/** @jsxImportSource vue */

import { getCurrentInstance, defineComponent, inject, onMounted, onBeforeUnmount, withModifiers, toRaw } from 'vue';
import { toPx, toRem } from '@deot/vc-shared';
import { Customer } from '../../customer';
import { Icon } from '../../icon';
import { getLine } from './line';
import type { TreeLine } from './line';
import { props as treeNodeProps } from './tree-node-content-props';
import type {
	TreeCurrentChangePayload,
	TreeNodeEventPayload,
	TreeProvide
} from '../types';

const COMPONENT_NAME = 'vc-tree-node';

// 复选框上的点击不冒泡到行（行的点击会选中当前节点、按设置展开或勾选）
const stopClick = withModifiers(() => {}, ['stop']);

// 叶子节点没有图标，只为占位：用与 Icon 相同结构的静态元素，不为每片叶子建组件
const renderIcon = (isLeaf: boolean) => {
	return isLeaf
		? (<i class="vc-icon"><svg xmlns="http://www.w3.org/2000/svg" /></i>)
		: (<Icon type="triangle-up" />);
};

// 显示连接线（showLine）时：祖先的线 + 图标（父节点为方框加减号，由样式绘制；叶子为文件图标）
// 自己这一级的线由展开图标的伪元素绘制（has-prev / has-next）
const renderLineIcon = (isLeaf: boolean, line: TreeLine, toIndent: (distance: number) => string | number) => [
	...line.ancestors.map(distance => (
		<i key={distance} class="vc-tree-node__line" style={{ '--vc-tree-line-indent': toIndent(-distance) }} />
	)),
	isLeaf ? (<Icon type="file" />) : (<i class="vc-tree-node__switcher" />)
];

/**
 * 树的一行：节点自身的内容；铺平渲染，子孙是列表里的其他行
 */
export const TreeNodeContent = defineComponent({
	name: COMPONENT_NAME,
	props: treeNodeProps,
	setup(props) {
		const instance = getCurrentInstance()!;
		const tree = inject<TreeProvide>('vc-tree')!;
		const { Checkbox, Spin } = tree.components;
		// 缩进与加载图标：移动端为 750 稿长度
		const toLength = tree.mobile ? toRem : toPx;
		const spinSize = tree.mobile ? 24 : 12;

		// 行的根节点在组件生命周期内不变：挂载时登记即可
		onMounted(() => tree.registerRow(props.node, instance));
		onBeforeUnmount(() => tree.unregisterRow(props.node, instance));

		/**
		 * 复选框切换：写入被拒绝（已选满、超过上限、子节点全部禁用时改回）后，复选框按节点的实际状态复原
		 * @param checked ~
		 * @param _ 原生事件
		 * @param reset Checkbox 提供：只改它的内部状态
		 */
		const handleCheckChange = async (checked: boolean, _: Event, reset?: (checked: boolean) => void) => {
			await tree.toggleCheck(props.node, checked);
			const actual = !!props.node.states.checked;
			actual !== checked && reset?.(actual);
		};

		// 复选框不单独占用 Tab：键盘焦点在行上，空格 / 回车切换勾选
		const handleCheckboxMounted = (vnode: any) => {
			vnode.el?.querySelector?.('input')?.setAttribute('tabindex', '-1');
		};

		// 节点事件（node-click / node-contextmenu）的参数
		const toNodePayload = (e: Event): TreeNodeEventPayload => ({
			node: props.node,
			data: props.node.states.data,
			instance,
			event: e
		});

		const handleExpandIconClick = () => {
			tree.toggle(props.node, instance);
		};

		const handleClick = (e: Event) => {
			const store = tree.store;
			const oldNode = store.currentNode;
			store.setCurrentNode(props.node);
			// 当前节点不变时不发出
			if (toRaw(store.currentNode) !== toRaw(oldNode)) {
				tree.emit('current-change', {
					node: store.currentNode!,
					data: store.currentNode!.states.data,
					oldNode
				} satisfies TreeCurrentChangePayload);
			}

			// 单选时点可选的节点只选中、不展开（展开点图标）；不可选的父节点照常展开
			const selects = tree.props.checkOnClickNode && store.single && store.isCheckable(props.node);
			if (tree.props.expandOnClickNode && !selects) {
				handleExpandIconClick();
			}
			// 禁用的节点由 toggleCheck 忽略
			tree.props.checkOnClickNode && tree.toggleCheck(props.node);
			tree.emit('node-click', toNodePayload(e));
		};

		const handleRowClick = withModifiers(handleClick, ['stop']);
		const handleIconClick = withModifiers(handleExpandIconClick, ['stop']);

		const handleContextMenu = (e: any) => {
			if (tree.instance.vnode.props!['onNodeContextmenu']) {
				e.stopPropagation();
				e.preventDefault();
			}
			tree.emit('node-contextmenu', toNodePayload(e));
		};

		return () => {
			const { node } = props;
			const { store } = tree;
			const { expanded, isLeaf, checked, indeterminate } = node.states;
			const disabled = !!node.getter.disabled;
			const { showCheckbox, showLine, renderNodeLabel } = tree.props;
			const line = showLine ? getLine(node) : void 0;
			// 复选框不可勾选：禁用；单选时不可选；已选满时未勾选（含半选）的节点
			const uncheckable = disabled
				|| !store.isCheckable(node)
				|| (!checked && store.full);
			return (
				<div
					class={[
						{
							'is-expanded': expanded,
							'is-current': node.states.isCurrent,
							'is-focusable': !disabled,
							'is-checked': !disabled && checked
						},
						'vc-tree-node'
					]}
					aria-expanded={isLeaf ? void 0 : expanded}
					aria-level={node.states.level}
					aria-disabled={disabled}
					aria-checked={checked}
					role="treeitem"
					tabindex="-1"
					onClick={handleRowClick}
					onContextmenu={handleContextMenu}
				>
					<div
						style={{ 'padding-left': toLength((node.states.level - 1) * tree.props.indent) }}
						class="vc-tree-node__content"
					>
						<span
							class={[
								{
									'is-expand': !isLeaf && expanded,
									'is-leaf': isLeaf
								},
								line && { 'has-prev': line.prev, 'has-next': line.next },
								// 从展开图标按下不发起拖拽
								'vc-tree-node__expand-icon vc-drag-ignore'
							]}
							onClick={handleIconClick}
						>
							{ line ? renderLineIcon(isLeaf, line, distance => toLength(distance * tree.props.indent)) : renderIcon(isLeaf) }
						</span>
						{
							showCheckbox && (
								<Checkbox
									modelValue={checked}
									indeterminate={indeterminate}
									disabled={uncheckable}
									onChange={handleCheckChange}
									onClick={stopClick}
									onVnodeMounted={handleCheckboxMounted}
								/>
							)
						}

						{
							node.states.loading && (
								<Spin
									size={spinSize}
									class="vc-tree-node__loading-icon"
								/>
							)
						}

						{
							renderNodeLabel
								? (<Customer render={renderNodeLabel} store={node} row={node.states.data} />)
								: <span class="vc-tree-node__label">{node.getter.label}</span>
						}
						{
							// 移动端单选且没有复选框：选中的节点行尾打勾（同 MSelect 的已选项）
							tree.mobile && store.single && !showCheckbox && checked && (
								<Icon type="check" class="vc-tree-node__checked-icon" />
							)
						}
					</div>
				</div>
			);
		};
	}
});
