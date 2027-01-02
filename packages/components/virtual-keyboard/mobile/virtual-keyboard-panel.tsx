/** @jsxImportSource vue */

import { computed, defineComponent, onMounted, shallowRef, watch } from 'vue';
import type { SlotsType } from 'vue';
import { pick } from 'lodash-es';
import { MCustomer } from '../../customer/index.m';
import { hasCustomerValue } from '../../customer/utils';
import { hasContent } from '../../fragment/utils';
import { MIcon } from '../../icon/index.m';
import { useLocale } from '../../locale';
import { defineEvents } from '../../_internal/events';
import { props as viewProps } from './virtual-keyboard-view-props';
import type { VirtualKeyboardKeySlotProps } from './virtual-keyboard-view-props';
import { createDigits, getConfirmMode, getLayout } from './use-keys';
import type { KeyCell } from './use-keys';
import { useKeyPress } from './use-key-press';

export type Slots = SlotsType<{
	title?: () => any;
	key?: (e: VirtualKeyboardKeySlotProps) => any;
}>;

interface Events {
	press: [key: string];
	ok: [];
	hide: [];
}

const emits = defineEvents<Events>({ press: null, ok: null, hide: null });

export const panelKeys = ['type', 'extraKeys', 'sideKeys', 'shuffle', 'confirm', 'okText', 'okDisabled', 'title'] as const;

const ICONS: Partial<Record<KeyCell['type'], string>> = { backspace: 'backspace', hide: 'keyboard-hide' };

/**
 * 内部：键盘面板，只负责显示与按键，值由 MVirtualKeyboardView / MVirtualKeyboard 处理
 */
export const VirtualKeyboardPanel = defineComponent({
	name: 'vcm-virtual-keyboard-panel',
	props: {
		...pick(viewProps, panelKeys),
		// 弹出式才有：收起键、顶部的收起按钮
		hideable: Boolean,
		closable: Boolean
	},
	emits,
	slots: Object as Slots,
	setup(props, { emit, slots }) {
		const { t } = useLocale();
		const mode = computed(() => getConfirmMode(props.confirm));

		// 挂载后再打乱：服务端与客户端首次渲染一致；在绘制前更新，看不到原来的顺序
		const digits = shallowRef(createDigits(false));
		const refresh = () => (digits.value = createDigits(props.shuffle));
		onMounted(refresh);
		watch(() => props.shuffle, refresh);

		const layout = computed(() => getLayout(props.type, props, digits.value));

		const handleOk = () => !props.okDisabled && emit('ok');
		const handleHide = () => emit('hide');

		const getListeners = useKeyPress({
			press: cell => emit('press', cell.value),
			action: cell => (cell.type === 'ok' ? handleOk() : handleHide())
		});

		const okText = computed(() => props.okText ?? t('vc.VirtualKeyboard.okText'));

		const getLabel = (cell: KeyCell) => {
			if (cell.type === 'backspace') return t('vc.VirtualKeyboard.backspace');
			if (cell.type === 'hide') return t('vc.VirtualKeyboard.hide');
		};

		const renderContent = (cell: KeyCell) => {
			const { type, value } = cell;
			const content = slots.key?.({ type, value });
			if (hasContent(content)) return content;
			if (type === 'ok') return okText.value;
			const icon = ICONS[type];
			return icon ? (<MIcon type={icon as any} />) : (<MCustomer tag="span" render={cell.label ?? value} />);
		};

		const renderKey = (cell: KeyCell) => {
			const { type, row, column, rowSpan, columnSpan } = cell;
			// 不用 disabled 属性：禁用的按钮不派发 mousedown，阻止不了输入框失焦
			const isDisabled = type === 'ok' && props.okDisabled;
			return (
				<button
					key={`${row}-${column}`}
					type="button"
					class={['vcm-virtual-keyboard__key', `is-${type}`, { 'is-disabled': isDisabled }, cell.class]}
					style={[{ gridArea: `${row} / ${column} / span ${rowSpan} / span ${columnSpan}` }, cell.style]}
					aria-label={getLabel(cell)}
					aria-disabled={isDisabled || undefined}
					{...getListeners(cell)}
				>
					{ renderContent(cell) }
				</button>
			);
		};

		const renderHeader = () => {
			const title = slots.title || props.title;
			const isTop = mode.value === 'top';
			if (!props.closable && !isTop && !hasCustomerValue(title)) return;
			return (
				<div class="vcm-virtual-keyboard__header">
					<div class="vcm-virtual-keyboard__left">
						{
							props.closable && (
								<button
									type="button"
									class="vcm-virtual-keyboard__close"
									aria-label={t('vc.VirtualKeyboard.hide')}
									onClick={handleHide}
								>
									<MIcon type="down" />
								</button>
							)
						}
					</div>
					{ hasCustomerValue(title) && (<MCustomer wrap class="vcm-virtual-keyboard__title" render={title} />) }
					<div class="vcm-virtual-keyboard__right">
						{
							isTop && (
								<button
									type="button"
									class={['vcm-virtual-keyboard__ok', { 'is-disabled': props.okDisabled }]}
									aria-disabled={props.okDisabled || undefined}
									onClick={handleOk}
								>
									{ okText.value }
								</button>
							)
						}
					</div>
				</div>
			);
		};

		// 点键盘时输入框不失焦；长按不弹系统菜单
		const handlePrevent = (e: Event) => e.preventDefault();

		return () => (
			<div class="vcm-virtual-keyboard" role="group" onMousedown={handlePrevent} onContextmenu={handlePrevent}>
				{ renderHeader() }
				<div class="vcm-virtual-keyboard__keys" style={{ gridTemplateColumns: `repeat(${layout.value.columns}, minmax(0, 1fr))` }}>
					{ layout.value.cells.map(renderKey) }
				</div>
			</div>
		);
	}
});
