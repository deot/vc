/** @jsxImportSource vue */

import { computed, defineComponent, getCurrentInstance } from 'vue';
import type { SlotsType } from 'vue';
import { props as breadcrumbProps } from './breadcrumb-props';
import type { BreadcrumbClickEvent, BreadcrumbOption, BreadcrumbSlotProps } from './types';
import { Dropdown, DropdownMenu } from '../dropdown';
import { renderDropdownOption } from '../dropdown/render-option';
import { Icon } from '../icon';
import { useLocale } from '../locale';
import { VcInstance } from '../vc';
import { defineEvents } from '../_internal/events';
import { getItemTitle, mergeItemProps, renderItemContent, renderItemLabel } from '../_internal/item';
import { handleLinkKeydown, hasLink, isModifiedClick, navigate } from '../_internal/navigate';

type ItemSlot = (e: BreadcrumbSlotProps) => any;

export type Slots = SlotsType<{
	item?: ItemSlot;
	icon?: ItemSlot;
	label?: ItemSlot;
	separator?: (e: { index: number }) => any;
	more?: (e: { items: any[] }) => any;
}>;

interface Events {
	'item-click': [e: BreadcrumbClickEvent];
	'item-contextmenu': [e: BreadcrumbClickEvent];
}

const emits = defineEvents<Events>({ 'item-click': null, 'item-contextmenu': null });

const COMPONENT_NAME = 'vc-breadcrumb';

export const Breadcrumb = defineComponent({
	name: COMPONENT_NAME,
	props: breadcrumbProps,
	emits,
	slots: Object as Slots,
	setup(props, { slots, emit }) {
		const instance = getCurrentInstance()!;
		const { t } = useLocale();

		// 收进“…”的范围 [1, end)
		const end = computed(() => {
			const { max, data: { length } } = props;
			return max > 0 && length > Math.max(max, 2) ? length - Math.max(max - 1, 1) : 1;
		});

		const isClickable = (item: BreadcrumbOption) => !item.disabled && hasLink(item);

		const handleClick = (item: BreadcrumbOption, index: number, e: MouseEvent) => {
			emit('item-click', { item, index, event: e });
			if (e.defaultPrevented || (item.href && isModifiedClick(e))) return;
			navigate(item.to, VcInstance.options.Breadcrumb?.to, { item, instance }, e);
		};
		const handleContextmenu = (item: BreadcrumbOption, index: number, e: MouseEvent) => {
			emit('item-contextmenu', { item, index, event: e });
		};

		const renderContent = (item: BreadcrumbOption, index: number, active: boolean) => {
			return renderItemContent(COMPONENT_NAME, item, slots, () => ({ item, index, active }));
		};

		// 下拉菜单里的一项：有 href 时内容是铺满整项的链接，新标签页打开、复制链接由浏览器处理
		const renderOption = (item: BreadcrumbOption, index: number) => {
			const { attrs, href, class: className, style } = item;
			const disabled = !isClickable(item);
			const isLink = !!href && !disabled;
			const onClick = (e: MouseEvent) => handleClick(item, index, e);
			const onContextmenu = (e: MouseEvent) => disabled || handleContextmenu(item, index, e);
			return renderDropdownOption(
				{ class: className, style, disabled, attrs: isLink ? void 0 : mergeItemProps(attrs, { onContextmenu }) },
				index,
				isLink ? void 0 : onClick,
				() => {
					const content = renderContent(item, index, false);
					return isLink
						? (<a {...mergeItemProps(attrs, { class: 'vc-breadcrumb__link', href, tabindex: -1, onClick, onContextmenu })}>{content}</a>)
						: content;
				}
			);
		};

		// 选项在展开时才创建
		const renderDropdown = (renderOptions: () => any, trigger: () => any, attrs?: Record<string, any>) => (
			<Dropdown placement="bottom-left" {...attrs} {...props.dropdownOptions} class="vc-breadcrumb__dropdown">
				{{
					default: trigger,
					content: () => (<DropdownMenu>{renderOptions}</DropdownMenu>)
				}}
			</Dropdown>
		);

		const renderTrigger = (item: BreadcrumbOption, index: number, active: boolean) => {
			const { href, attrs, disabled } = item;
			const content = renderContent(item, index, active);
			const title = getItemTitle(item);
			if (active || !isClickable(item)) {
				return (
					<span
						{...mergeItemProps(attrs, {
							'class': 'vc-breadcrumb__trigger',
							'title': title,
							'aria-current': active ? 'page' : void 0,
							'aria-disabled': disabled || void 0
						}, true)}
					>
						{content}
					</span>
				);
			}
			const Trigger = (href ? 'a' : 'button') as 'a';
			return (
				<Trigger
					{...mergeItemProps(attrs, {
						class: 'vc-breadcrumb__trigger',
						type: href ? void 0 : 'button',
						href: href || void 0,
						title,
						onClick: (e: MouseEvent) => handleClick(item, index, e),
						onContextmenu: (e: MouseEvent) => handleContextmenu(item, index, e),
						onKeydown: handleLinkKeydown
					})}
				>
					{content}
				</Trigger>
			);
		};

		const renderSeparator = (index: number) => {
			const { separator } = props;
			return (
				<span class="vc-breadcrumb__separator" aria-hidden="true">
					{
						slots.separator
							? slots.separator({ index })
							: separator ? renderItemLabel(separator, () => ({ index })) : (<Icon type="right" />)
					}
				</span>
			);
		};

		const renderItem = (item: BreadcrumbOption, index: number) => {
			const { children } = item;
			const active = index === props.data.length - 1;
			return (
				<li
					key={index}
					class={['vc-breadcrumb__item', { 'is-active': active, 'is-disabled': item.disabled }, item.class]}
					style={item.style}
				>
					{
						children?.length
							? renderDropdown(() => children.map(renderOption), () => renderTrigger(item, index, active), { caret: true })
							: renderTrigger(item, index, active)
					}
					{!active && renderSeparator(index)}
				</li>
			);
		};

		const renderMore = () => {
			const items = props.data.slice(1, end.value);
			return (
				<li key="more" class="vc-breadcrumb__item is-more">
					{
						renderDropdown(
							() => items.map((item, index) => renderOption(item, index + 1)),
							() => (slots.more ? slots.more({ items }) : '…'),
							{ 'aria-label': t('vc.Breadcrumb.more') }
						)
					}
					{renderSeparator(end.value - 1)}
				</li>
			);
		};

		return () => {
			return (
				<nav class={COMPONENT_NAME} aria-label={t('vc.Breadcrumb.label')}>
					<ol class="vc-breadcrumb__list">
						{
							props.data.map((item, index) => {
								if (index < 1 || index >= end.value) return renderItem(item, index);
								return index === 1 ? renderMore() : void 0;
							})
						}
					</ol>
				</nav>
			);
		};
	}
});
