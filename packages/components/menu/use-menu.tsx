/** @jsxImportSource vue */

import { computed, getCurrentInstance, inject, nextTick, onMounted, ref, watch } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { IS_SERVER, toPx, toRem } from '@deot/vc-shared';
import type { Props as MenuProps } from './menu-props';
import type { MenuClickEvent, MenuExpandChangeEvent, MenuSlotProps, MenuValue } from './types';
import { getPath } from './menu-nodes';
import type { MenuNode } from './menu-nodes';
import { useMenuState } from './use-menu-state';
import { useMenuPopup } from './use-menu-popup';
import { useMenuOverflow } from './use-menu-overflow';
import { Badge } from '../badge';
import { toBadgeProps } from '../badge/utils';
import { Expand } from '../expand';
import { Icon } from '../icon';
import type { LayoutSidebarContext } from '../layout/types';
import { useLocale } from '../locale';
import type { Popover as PopoverComponent } from '../popover';
import { resolveListCarrier, scrollIntoScroller } from '../select/select-list/scroll';
import { VcInstance } from '../vc';
import { defineEvents } from '../_internal/events';
import { getItemTitle, mergeItemProps, renderItemIcon, renderItemLabel } from '../_internal/item';
import { handleLinkKeydown, hasLink, isModifiedClick, navigate } from '../_internal/navigate';

type ItemSlot = (e: MenuSlotProps) => any;

interface ItemSlots {
	item?: ItemSlot;
	icon?: ItemSlot;
	label?: ItemSlot;
	arrow?: ItemSlot;
	extra?: ItemSlot;
}

export type MobileSlots = SlotsType<ItemSlots>;

export type Slots = SlotsType<ItemSlots & {
	popover?: (e: { item: any; close: () => void }) => any;
	more?: (e: { items: any[] }) => any;
}>;

export interface Events {
	'update:modelValue': [value: MenuValue];
	'change': [value: MenuValue];
	'update:expandedValues': [values: MenuValue[]];
	'expand-change': [e: MenuExpandChangeEvent];
	'item-click': [e: MenuClickEvent];
	'item-contextmenu': [e: MenuClickEvent];
}

export const emits = defineEvents<Events>({
	'update:modelValue': null,
	'change': null,
	'update:expandedValues': null,
	'expand-change': null,
	'item-click': null,
	'item-contextmenu': null
});

// 移动端没有弹出面板与悬停相关的属性
type PopupKeys = 'type' | 'collapsed' | 'popoverOptions' | 'showExtra';
type Props = Omit<MenuProps, PopupKeys> & Partial<Pick<MenuProps, PopupKeys>>;

// 在直接可见的一级（含始终展开的分组的下级）、原地展开的下级，还是弹出面板里
type Position = 'root' | 'nested' | 'panel';

// 一项在当前位置的状态
interface State {
	node: MenuNode;
	// 下级直接显示、标题不可点：始终展开的分组，以及弹出面板里的分支
	isGroup: boolean;
	// 可以展开，或弹出面板的分支
	isBranch: boolean;
	isPopupBranch: boolean;
	// 收起的侧栏里只显示图标
	isRail: boolean;
	isActive: boolean;
	isSelected: boolean;
	expanded: boolean;
	// 插槽与渲染函数的参数，用到时才创建
	getProps: () => MenuSlotProps;
}

// 横向放不下的项收进它
const MORE_ID = 'vc-menu:more';

// 收起后徽标在图标右上角：向外移，不遮住图标
const RAIL_BADGE_OFFSET = [6, -4];

// 弹出面板里带图标的分组：下级与它的文字对齐
const ALIGNED = { '--vc-menu-offset': 'var(--vc-menu-align)' };

/**
 * Menu 与 MMenu 共用
 * @param props ~
 * @param context ~
 * @param options ~
 * @param options.mobile 移动端（MMenu）：根节点加标记类 vcm-menu，尺寸由 mobile/style.scss 覆盖局部变量；indent 为 750 稿长度
 * @param options.Popover 弹出面板用的组件；不传时只有原地展开
 * @returns render
 */
export const useMenu = (
	props: Props,
	context: SetupContext<typeof emits, Slots>,
	options: { mobile?: boolean; Popover?: typeof PopoverComponent } = {}
) => {
	const { slots, emit, expose } = context;
	const { mobile = false, Popover } = options;
	const name = mobile ? 'vc-menu vcm-menu' : 'vc-menu';
	const toLength = mobile ? toRem : toPx;
	const instance = getCurrentInstance()!;
	const { t } = useLocale();
	const list = ref<HTMLElement>();

	const {
		tree, activeNode, activeIds, select, isStatic, isExpanded, setExpanded, consumeReveal
	} = useMenuState(props, emit as any);

	// 形态
	const type = computed(() => (Popover && props.type) || 'inline');
	const isHorizontal = computed(() => type.value === 'horizontal');
	const sidebar = inject<LayoutSidebarContext | null>('vc-layout-sidebar', null);
	// undefined 表示不会收起，叶子不需要准备显示名称的提示
	const collapsed = computed(() => {
		return Popover && !isHorizontal.value ? props.collapsed ?? sidebar?.collapsed?.value : void 0;
	});
	const isPopup = computed(() => type.value !== 'inline' || !!collapsed.value);
	// 始终展开、标题不可点的分组；横向的第一级（含“更多”）总在弹出面板里，不算
	const isTitle = (node: MenuNode) => isStatic(node) && !isHorizontal.value;

	// 触屏没有悬停：面板由点击打开
	const isTouch = !IS_SERVER && !!window.matchMedia?.('(hover: none)').matches;

	const getElement = (node: MenuNode) => {
		let el: Element | undefined;
		let items = list.value?.children;
		for (const it of getPath(node)) {
			const next: Element | undefined = items?.[it.index];
			if (!next) break;
			el = next;
			// 下级在弹出面板里
			if (isPopup.value && !isTitle(it)) break;
			items = el.querySelector('.vc-menu__list')?.children;
		}
		return el;
	};

	const getPopoverOptions = (node?: MenuNode) => ({ ...props.popoverOptions, ...node?.popoverOptions });
	const getPlacement = (node?: MenuNode) => {
		return getPopoverOptions(node).placement || (isHorizontal.value ? 'bottom-left' : 'right-top');
	};
	const popup = useMenuPopup({
		getTrigger: (id) => {
			const node = tree.value.map.get(id);
			const el = node ? getElement(node) : list.value?.lastElementChild;
			return el?.querySelector<HTMLElement>('.vc-menu__trigger');
		},
		getPlacement: id => getPlacement(tree.value.map.get(id))
	});

	const count = useMenuOverflow(list, () => isHorizontal.value);
	const moreNode = computed(() => {
		return { id: MORE_ID, label: t('vc.Menu.more'), children: tree.value.nodes.slice(count.value), level: 1 } as unknown as MenuNode;
	});
	watch([type, isPopup, count], popup.close);

	const toggle = (node: MenuNode, expanded?: boolean) => {
		if (!node.children.length || isTitle(node)) return;
		if (isPopup.value) {
			// 只有直接可见的一级有自己的面板
			if (getPath(node.parent).some(it => !isTitle(it))) return;
			const isOpen = popup.popupId.value === node.id;
			if ((expanded ?? !isOpen) === isOpen || getPopoverOptions(node).disabled) return;
			isOpen ? popup.close() : popup.open(node.id);
			return;
		}
		const current = isExpanded(node);
		if ((expanded ?? !current) === current) return;
		setExpanded([node], !current);
		emit('expand-change', { item: node.item, value: node.value, expanded: !current });
	};

	/**
	 * 点击一项：attrs.onClick（已由 mergeItemProps 排在前面）→ item-click →（未阻止默认行为）change → to
	 * @param node ~
	 * @param isPopupBranch 下级在弹出面板里
	 * @param e ~
	 */
	const handleClick = (node: MenuNode, isPopupBranch: boolean, e: MouseEvent) => {
		if (node.disabled) return;
		const { id, item, value, href, to } = node;
		id !== MORE_ID && emit('item-click', { item, value, event: e });
		if (e.defaultPrevented || (href && isModifiedClick(e))) return;

		if (node.children.length && !hasLink(node)) {
			// 悬停已打开的面板，点击时不关闭；键盘触发时进入面板
			if (!isPopupBranch || isTouch) {
				toggle(node);
			} else if (!getPopoverOptions(node).disabled) {
				popup.open(id, e.detail === 0);
			}
			return;
		}
		select(node);
		popup.close();
		sidebar?.close?.();
		navigate(to, VcInstance.options.Menu?.to, { item, instance, mobile }, e);
	};

	const handleContextmenu = ({ id, disabled, item, value }: MenuNode, e: MouseEvent) => {
		disabled || id === MORE_ID || emit('item-contextmenu', { item, value, event: e });
	};

	const handleKeydown = (node: MenuNode, isPopupBranch: boolean, e: KeyboardEvent) => {
		if (handleLinkKeydown(e)) return;
		isPopupBranch && !getPopoverOptions(node).disabled && popup.handleKeydown(node.id, e);
	};

	/**
	 * 下级列表的左侧缩进：第二级与第一级的文字对齐（没有图标时缩进一级），再往下每级 indent；始终展开的分组不增加缩进
	 * @param node 可以展开的分支
	 * @returns ~
	 */
	const getOffset = (node: MenuNode) => {
		const branches = getPath(node).filter(it => !isStatic(it));
		const isAligned = !!(slots.icon || branches[0].icon);
		const length = toLength((branches.length - Number(isAligned)) * props.indent);
		return { '--vc-menu-offset': isAligned ? `calc(var(--vc-menu-align) + ${length})` : length };
	};

	const getState = (node: MenuNode, position: Position): State => {
		const { id, item, value, index, level, disabled, children } = node;
		const hasChildren = !!children.length;
		const isPanel = position === 'panel';
		const isGroup = hasChildren && (isPanel || isTitle(node));
		const isBranch = hasChildren && !isGroup;
		const isPopupBranch = isBranch && isPopup.value;
		const isRail = position === 'root' && !!collapsed.value;
		const isActive = id === MORE_ID ? children.some(it => activeIds.value.has(it.id)) : activeIds.value.has(id);
		const expanded = isPopupBranch ? popup.popupId.value === id : isGroup || isExpanded(node);
		let slotProps: MenuSlotProps | undefined;
		return {
			node,
			isGroup,
			isBranch,
			isPopupBranch,
			isRail,
			isActive,
			isSelected: id === activeNode.value?.id,
			expanded,
			getProps: () => (slotProps ||= {
				item,
				value,
				index,
				level,
				parents: getPath(node.parent).map(it => it.item),
				active: isActive,
				expanded,
				disabled: !!disabled,
				collapsed: isRail,
				popover: isPanel,
				toggle: v => toggle(node, v)
			})
		};
	};

	const renderArrow = ({ node, isBranch, isPopupBranch, isRail, expanded, getProps }: State) => {
		if (!isBranch || isRail) return;
		const icon = isPopupBranch && !isHorizontal.value ? 'right' : 'down';
		const content = slots.arrow ? slots.arrow(getProps()) : (<Icon type={icon} class="is-default" />);
		if (!hasLink(node)) {
			return (<span key="arrow" class="vc-menu__arrow">{content}</span>);
		}
		// 点标题跳转，点箭头只展开
		return (
			<button
				key="arrow"
				type="button"
				class="vc-menu__arrow"
				aria-label={t(expanded ? 'vc.Menu.collapse' : 'vc.Menu.expand')}
				aria-expanded={expanded}
				onClick={() => toggle(node)}
			>
				{content}
			</button>
		);
	};

	const renderContent = (state: State) => {
		const { node, isRail, getProps } = state;
		if (node.id === MORE_ID) {
			return slots.more
				? slots.more({ items: node.children.map(it => it.item) })
				: [node.label, (<span key="arrow" class="vc-menu__arrow"><Icon type="down" class="is-default" /></span>)];
		}
		if (slots.item) return slots.item(getProps());
		const { label } = node;
		const badge = toBadgeProps(node.badge);
		const hasBadge = node.badge !== void 0;
		let icon = renderItemIcon(node.icon, getProps, slots.icon);
		// 收起后没有图标可显示：用名称的第一个字
		const isText = !icon && isRail && typeof label === 'string';
		isText && (icon = Array.from(label)[0]);
		const iconClass = ['vc-menu__icon', { 'is-text': isText }];
		return [
			icon && (
				hasBadge && isRail
					? (<Badge key="icon" class={iconClass} offset={RAIL_BADGE_OFFSET} {...badge}>{icon}</Badge>)
					: (<span key="icon" class={iconClass}>{icon}</span>)
			),
			<span key="label" class="vc-menu__label">{renderItemLabel(label, getProps, slots.label)}</span>,
			hasBadge && !isRail && (<Badge key="badge" class="vc-menu__badge" {...badge} />),
			!hasLink(node) && renderArrow(state)
		];
	};

	const renderTrigger = (state: State) => {
		const { node, isGroup, isBranch, isPopupBranch } = state;
		const { href, disabled, attrs } = node;
		const content = renderContent(state);
		// 收起后由弹层显示名称
		const title = state.isRail || node.id === MORE_ID ? attrs?.title : getItemTitle(node);
		if (isGroup && !hasLink(node)) {
			return (<div {...mergeItemProps(attrs, { class: 'vc-menu__trigger is-static', title }, true)}>{content}</div>);
		}
		const isLink = !!href && !disabled;
		const Trigger = (isLink ? 'a' : 'button') as 'a';
		return (
			<Trigger
				{...mergeItemProps(attrs, {
					'class': 'vc-menu__trigger',
					'type': isLink ? void 0 : 'button',
					'href': isLink ? href : void 0,
					'title': title,
					'tabindex': disabled ? -1 : void 0,
					'aria-disabled': disabled || void 0,
					'aria-current': state.isSelected ? 'page' : void 0,
					'aria-expanded': isBranch && (isPopupBranch || !hasLink(node)) ? state.expanded : void 0,
					'onClick': (e: MouseEvent) => handleClick(node, isPopupBranch, e),
					'onContextmenu': (e: MouseEvent) => handleContextmenu(node, e),
					'onKeydown': (e: KeyboardEvent) => handleKeydown(node, isPopupBranch, e)
				}, disabled)}
			>
				{content}
			</Trigger>
		);
	};

	// 弹出面板的内容：一次显示全部下级；收起时标题补上看不到的名称
	const renderPanel = (node: MenuNode) => {
		return (
			<div ref={(el: any) => popup.setPanel(node.id, el)} class="vc-menu is-popup" style={columnsStyle.value}>
				{
					slots.popover && node.id !== MORE_ID
						? slots.popover({ item: node.item, close: popup.close })
						: [
								collapsed.value && (
									<div key="title" class="vc-menu__title">
										{renderItemLabel(node.label, getState(node, 'panel').getProps)}
									</div>
								),
								renderList(node.children, 'panel')
							]
				}
			</div>
		);
	};

	/**
	 * 包一层 Popover 的行：分支弹出面板，收起后的叶子提示名称
	 * 形态切换时不换元素（用 disabled 关掉），收起、展开的动画才连续
	 * @param state ~
	 * @param renderChildren 行的内容
	 * @returns ~
	 */
	const renderPopoverRow = (state: State, renderChildren: () => any) => {
		const { node, getProps } = state;
		const isBranch = state.isBranch || node.id === MORE_ID;
		const { portalClass, disabled, ...rest } = getPopoverOptions(node);
		const Row = Popover as any;
		const placement = getPlacement(node);
		// 竖向：借用箭头的留白让出菜单边缘，箭头本身不显示（见 style.scss）
		const isSpaced = !isHorizontal.value && rest.arrow === void 0;
		const rowProps = isBranch
			? {
					theme: 'light',
					arrow: isSpaced,
					trigger: isTouch ? 'custom' : 'hover',
					...rest,
					placement,
					disabled: disabled || !isPopup.value,
					portalClass: [
						'vc-menu-wrapper is-padding-none',
						{ 'is-spaced': isSpaced },
						props.popoverOptions?.portalClass,
						node.popoverOptions?.portalClass
					],
					modelValue: popup.popupId.value === node.id,
					onVisibleChange: (visible: boolean) => popup.handleVisibleChange(node.id, visible),
					onReady: popup.enter
				}
			: { theme: 'dark', placement: placement.split('-')[0], disabled: disabled || !collapsed.value, portalClass };
		return (
			<Row tag="div" class="vc-menu__row" {...rowProps}>
				{{
					default: renderChildren,
					content: () => (isBranch ? renderPanel(node) : renderItemLabel(node.label, getProps))
				}}
			</Row>
		);
	};

	// 原地展开的下级：首次展开时才创建，之后保留，收起时才有动画
	const opened = new Set<MenuValue>();
	const renderExpand = ({ node, expanded }: State) => {
		const isOpen = expanded && !collapsed.value;
		isOpen && opened.add(node.id);
		return (
			<Expand
				modelValue={isOpen}
				alive={opened.has(node.id)}
				// 选中项的祖先展开完，高度才够滚动
				{...{ onAfterEnter: () => consumeReveal(node) && scrollToNode(activeNode.value) }}
			>
				{() => renderList(node.children, 'nested', getOffset(node))}
			</Expand>
		);
	};

	const renderNode = (node: MenuNode, position: Position) => {
		const state = getState(node, position);
		const { isGroup, isBranch, isPopupBranch, isRail } = state;
		const isMore = node.id === MORE_ID;
		const isRoot = position === 'root';
		const isOverflow = isRoot && node.index >= count.value;
		const renderChildren = () => [
			renderTrigger(state),
			hasLink(node) && renderArrow(state),
			slots.extra && !isRail && !isMore && (
				<div key="extra" class={['vc-menu__extra', { 'is-hover': props.showExtra === 'hover' }]}>{slots.extra(state.getProps())}</div>
			)
		];
		const needsPopover = isMore || (isRoot && (isPopupBranch || (!isGroup && collapsed.value !== void 0)));
		return (
			<li
				key={node.id}
				class={[
					'vc-menu__item',
					{
						'is-branch': isBranch,
						'is-group': isGroup,
						'is-active': state.isActive,
						'is-selected': state.isSelected,
						'is-expanded': state.expanded,
						'is-disabled': node.disabled,
						'is-divider': node.divider,
						'is-more': isMore,
						'is-hidden': isOverflow || (isMore && !isBranch)
					},
					node.class
				]}
				style={node.style}
			>
				{needsPopover ? renderPopoverRow(state, renderChildren) : (<div class="vc-menu__row">{renderChildren()}</div>)}
				{isGroup && renderList(node.children, position, position === 'panel' && (slots.icon || node.icon) ? ALIGNED : void 0)}
				{isBranch && type.value === 'inline' && renderExpand(state)}
			</li>
		);
	};

	const renderList = (nodes: MenuNode[], position: Position, style?: Record<string, string>) => (
		<ul class="vc-menu__list" style={style}>{nodes.map(node => renderNode(node, position))}</ul>
	);

	const columnsStyle = computed(() => (props.columns > 1 ? { '--vc-menu-columns': props.columns } : void 0));
	// 收起后只有一列图标；弹出面板里仍是多列
	const isColumns = computed(() => !!columnsStyle.value && !collapsed.value);

	// 滚入所在的滚动容器，不滚动页面
	const scrollToNode = (node?: MenuNode) => {
		const el = node && getElement(node);
		el && scrollIntoScroller(el.firstElementChild, resolveListCarrier(el as HTMLElement));
	};
	watch(() => activeNode.value?.id, () => scrollToNode(activeNode.value), { flush: 'post' });
	onMounted(() => scrollToNode(activeNode.value));

	const getNode = (value: MenuValue) => tree.value.map.get(value);
	expose({
		toggle: (value: MenuValue, expanded?: boolean) => {
			const node = getNode(value);
			node && toggle(node, expanded);
		},
		// 祖先到自己的选项，由外到内；不存在时为空数组
		getItemPath: (value: MenuValue) => getPath(getNode(value)).map(it => it.item),
		scrollToItem: async (value: MenuValue) => {
			await nextTick();
			scrollToNode(getNode(value));
		},
		...(Popover && { closePopover: popup.close })
	});

	return () => {
		return (
			<nav
				class={[
					name,
					`is-${type.value}`,
					{
						'is-collapsed': collapsed.value,
						'is-flush': props.flush,
						'is-line': props.showLine,
						'is-columns': isColumns.value
					}
				]}
				style={isColumns.value ? columnsStyle.value : void 0}
			>
				<ul ref={list} class="vc-menu__list">
					{tree.value.nodes.map(node => renderNode(node, 'root'))}
					{isHorizontal.value && renderNode(moreNode.value, 'root')}
				</ul>
			</nav>
		);
	};
};
