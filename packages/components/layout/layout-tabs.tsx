/** @jsxImportSource vue */

import { defineComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { SlotsType } from 'vue';
import { Resize } from '@deot/helper-resize';
import { findLast } from 'lodash-es';
import { props as layoutTabsProps } from './layout-tabs-props';
import type {
	LayoutTabOption,
	LayoutTabsClickEvent,
	LayoutTabsCloseEvent,
	LayoutTabsCloseSource,
	LayoutTabSlotProps,
	LayoutTabValue
} from './types';
import { Scroller } from '../scroller';
import { useLocale } from '../locale';
import { useTabsScroll } from '../tabs/use-tabs-scroll';
import { useControlled } from '../vc/controlled';
import { defineEvents } from '../vc/events';
import { canMoveFocus } from '../vc/focus';
import { getItemTitle, mergeItemProps, renderItemContent } from '../vc/item';

type ItemSlot = (e: LayoutTabSlotProps) => any;

export type Slots = SlotsType<{
	item?: ItemSlot;
	icon?: ItemSlot;
	label?: ItemSlot;
	close?: ItemSlot;
	extra?: () => any;
}>;

interface Events {
	'update:modelValue': [value: LayoutTabValue];
	'change': [value: LayoutTabValue];
	'item-click': [e: LayoutTabsClickEvent];
	'item-contextmenu': [e: LayoutTabsClickEvent];
	'close': [e: LayoutTabsCloseEvent];
}

const emits = defineEvents<Events>({
	'update:modelValue': null, 'change': null, 'item-click': null, 'item-contextmenu': null, 'close': null
});

const COMPONENT_NAME = 'vc-layout-tabs';

/**
 * 打开过的页面：没有面板，不改动 data；close 是请求，由业务移除并跳转
 */
export const LayoutTabs = defineComponent({
	name: COMPONENT_NAME,
	props: layoutTabsProps,
	emits,
	slots: Object as Slots,
	setup(props, { slots, emit, expose }) {
		const { t } = useLocale();
		const scroller = ref<any>();
		const { current, set } = useControlled(props, 'modelValue', true);

		const getIndex = (value?: LayoutTabValue) => props.data.findIndex(item => item.value === value);
		const getItem = (value?: LayoutTabValue): HTMLElement | undefined => scroller.value?.content?.children[getIndex(value)];
		const { scrollToActive, scrollToItem } = useTabsScroll({
			scroller,
			vertical: () => false,
			getActiveItem: () => getItem(current.value)
		});

		const isClosable = ({ disabled, closable = props.closable }: LayoutTabOption) => closable && !disabled;

		// 用键盘关闭后，焦点所在的项被移除：移到新的选中项
		let isPending = false;

		/**
		 * 请求关闭：跳过不可关闭的项；关闭的包含当前项时，给出后一项，没有则为前一项
		 * @param items ~
		 * @param source ~
		 * @param event ~
		 */
		const requestClose = (items: LayoutTabOption[], source: LayoutTabsCloseSource, event?: Event) => {
			const { data } = props;
			const closing = new Set(items.filter(isClosable));
			if (!closing.size) return;
			let { value } = current;
			const index = getIndex(value);
			if (closing.has(data[index])) {
				const isRest = (item: LayoutTabOption) => !closing.has(item) && !item.disabled;
				value = (data.slice(index).find(isRest) || findLast(data.slice(0, index), isRest))?.value;
			}
			isPending = source === 'keyboard';
			emit('close', { items: [...closing], value, source, event });
		};

		const handleClick = (item: LayoutTabOption, index: number, e: MouseEvent) => {
			if (item.disabled) return;
			const { value } = item;
			emit('item-click', { item, value, index, event: e });
			if (e.defaultPrevented || value === current.value) return;
			set(value);
			emit('update:modelValue', value);
			emit('change', value);
		};

		const handleContextmenu = (item: LayoutTabOption, index: number, e: MouseEvent) => {
			item.disabled || emit('item-contextmenu', { item, value: item.value, index, event: e });
		};

		const handleKeydown = (item: LayoutTabOption, e: KeyboardEvent) => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				(e.currentTarget as HTMLElement).click();
			} else if (e.key === 'Delete') {
				requestClose([item], 'keyboard', e);
			}
		};

		const handleResize = () => scrollToActive(false);
		onMounted(() => {
			scrollToActive(false);
			Resize.on(scroller.value.wrapper, handleResize, { shared: true });
		});
		onBeforeUnmount(() => Resize.disconnect(handleResize));

		watch([current, () => props.data.length], async () => {
			const isFocusLost = isPending;
			isPending = false;
			// Scroller 重新渲染之后
			await nextTick();
			scrollToActive();
			if (!isFocusLost || !canMoveFocus()) return;
			getItem(current.value)?.querySelector<HTMLElement>('.vc-layout-tabs__trigger')?.focus({ preventScroll: true });
		}, { flush: 'post' });

		expose({
			close: (value: LayoutTabValue | LayoutTabValue[]) => {
				const values = Array.isArray(value) ? value : [value];
				requestClose(props.data.filter(item => values.includes(item.value)), 'method');
			},
			closeOthers: (value: LayoutTabValue) => {
				requestClose(props.data.filter(item => item.value !== value), 'method');
			},
			closeRight: (value: LayoutTabValue) => {
				const index = getIndex(value);
				index !== -1 && requestClose(props.data.slice(index + 1), 'method');
			},
			scrollToItem: async (value: LayoutTabValue) => {
				await nextTick();
				scrollToItem(getItem(value));
			}
		});

		// 专为 6px 绘制的粗叉：图标库的 close 缩到这个大小，线宽不足 1px，普通屏上发虚
		const renderCloseIcon = () => (
			<svg class="vc-layout-tabs__close-icon" aria-hidden="true" viewBox="0 0 6 6" xmlns="http://www.w3.org/2000/svg">
				<path d="M0 1.09 1.91 3 0 4.91 1.09 6 3 4.09 4.91 6 6 4.91 4.09 3 6 1.09 4.91 0 3 1.91 1.09 0z" />
			</svg>
		);

		const renderItem = (item: LayoutTabOption, index: number) => {
			const { value, disabled, attrs } = item;
			const active = value === current.value;
			const closable = isClosable(item);
			let slotProps: LayoutTabSlotProps | undefined;
			const getProps = () => (slotProps ||= {
				item,
				value,
				index,
				active,
				disabled: !!disabled,
				closable,
				close: event => requestClose([item], 'trigger', event)
			});
			return (
				<div
					key={value}
					class={['vc-layout-tabs__item', { 'is-active': active, 'is-disabled': disabled, 'is-closable': closable }, item.class]}
					style={item.style}
					// 中键关闭；按下时阻止浏览器进入自动滚动
					onMousedown={(e: MouseEvent) => e.button === 1 && e.preventDefault()}
					onAuxclick={(e: MouseEvent) => e.button === 1 && requestClose([item], 'auxclick', e)}
				>
					{/* 不用 button：Firefox 不能拖动它，attrs 里的拖动排序就无法实现 */}
					<div
						{...mergeItemProps(attrs, {
							'class': 'vc-layout-tabs__trigger',
							'role': 'link',
							'title': getItemTitle(item),
							'tabindex': disabled ? -1 : 0,
							'aria-disabled': disabled || void 0,
							'aria-current': active ? 'page' : void 0,
							'onClick': (e: MouseEvent) => handleClick(item, index, e),
							'onContextmenu': (e: MouseEvent) => handleContextmenu(item, index, e),
							'onKeydown': (e: KeyboardEvent) => handleKeydown(item, e)
						}, disabled)}
					>
						{renderItemContent(COMPONENT_NAME, item, slots, getProps)}
					</div>
					{
						closable && (
							<button
								type="button"
								class="vc-layout-tabs__close"
								// 键盘用 Delete 关闭，不占一次 Tab
								tabindex={-1}
								aria-label={t('vc.LayoutTabs.close')}
								onClick={(e: MouseEvent) => {
									// 不算切换：不冒泡到外层监听点击的元素
									e.stopPropagation();
									requestClose([item], 'trigger', e);
								}}
							>
								{slots.close ? slots.close(getProps()) : renderCloseIcon()}
							</button>
						)
					}
				</div>
			);
		};

		return () => {
			return (
				<nav class={COMPONENT_NAME}>
					<Scroller
						ref={scroller}
						axis="x"
						native={false}
						showBar={false}
						{...props.scrollerOptions}
						class="vc-layout-tabs__scroll"
						contentClass={['vc-layout-tabs__list', props.scrollerOptions?.contentClass] as any}
					>
						{() => props.data.map(renderItem)}
					</Scroller>
					{slots.extra && (<div class="vc-layout-tabs__extra">{slots.extra()}</div>)}
				</nav>
			);
		};
	}
});
