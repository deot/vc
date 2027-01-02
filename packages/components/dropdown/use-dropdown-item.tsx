/** @jsxImportSource vue */

import { computed } from 'vue';
import type { SetupContext } from 'vue';
import { pick } from 'lodash-es';
import { getInstance } from '@deot/vc-hooks';
import type { Props } from './dropdown-item-props';
import { Icon } from '../icon';
import { defineEvents } from '../_internal/events';
import { renderItemIcon, renderItemLabel } from '../_internal/item';
import type { DefaultSlots } from '../_internal/slots';

interface Events {
	click: [value: string | number | undefined, e: MouseEvent];
}

export const emits = defineEvents<Events>({ click: null });

/**
 * DropdownItem 与 MDropdownItem 共用
 * @param props ~
 * @param context ~
 * @param context.slots ~
 * @param context.emit ~
 * @param options ~
 * @param options.mobile 移动端（MDropdownItem）：根节点加标记类 vcm-dropdown-item，选中时右侧显示对勾
 * @returns render
 */
export const useDropdownItem = (
	props: Props,
	{ slots, emit }: SetupContext<typeof emits, DefaultSlots>,
	options: { mobile?: boolean } = {}
) => {
	const name = options.mobile ? 'vc-dropdown-item vcm-dropdown-item' : 'vc-dropdown-item';
	const owner = getInstance('dropdown', 'dropdownId')!;

	const currentValue = computed(() => {
		const { value, label } = props;
		// 渲染函数不能作为值
		return value === void 0 && (typeof label === 'string' || typeof label === 'number') ? label : value;
	});
	const getProps = () => pick(props, ['value', 'disabled', 'selected']);

	const classes = computed(() => {
		return {
			'is-selected': props.selected,
			'is-divider': props.divider,
			'is-disabled': props.disabled
		};
	});

	const handleClick = (e: any) => {
		if (props.disabled) return;

		// 内容里的链接（如 RouterLink）也会阻止默认行为，只看监听里有没有阻止
		const { defaultPrevented } = e;
		emit('click', currentValue.value, e);
		owner.emit('click', currentValue.value, e);

		props.closable && e.defaultPrevented === defaultPrevented && owner.exposed?.close();
	};

	return () => {
		const icon = renderItemIcon(props.icon, getProps);
		return (
			<li
				class={[classes.value, name]}
				role="menuitem"
				tabindex={-1}
				aria-disabled={props.disabled || undefined}
				aria-current={props.selected || undefined}
				onClick={handleClick}
			>
				{ icon && (<span key="prefix" class="vc-dropdown-item__prefix">{icon}</span>) }
				{ slots.default ? slots.default?.() : renderItemLabel(props.label, getProps) }
				{ options.mobile && props.selected && (<Icon type="check" class="vc-dropdown-item__icon" />) }
			</li>
		);
	};
};
