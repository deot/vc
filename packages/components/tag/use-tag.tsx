/** @jsxImportSource vue */

import { ref, watch } from 'vue';
import type { SetupContext } from 'vue';
import { Icon } from '../icon';
import type { Props } from './tag-props';
import { resolveColor } from './utils';
import type { ResolvedColor, TagTrend } from './utils';
import { defineEvents } from '../_internal/events';
import type { DefaultSlots } from '../_internal/slots';

interface Events {
	close: [e: MouseEvent, value: Props['value']];
	change: [checked: boolean, value: Props['value']];
}

export const emits = defineEvents<Events>({ close: null, change: null });

// 持平不显示箭头
const TREND_ICONS: Partial<Record<TagTrend, string>> = { up: 'arrow-up', down: 'arrow-down' };

/**
 * Tag 与 MTag 共用的状态与渲染
 * @param props ~
 * @param context ~
 * @param context.emit ~
 * @param context.slots ~
 * @param options ~
 * @param options.mobile 移动端（MTag）：根节点加标记类 vcm-tag，尺寸由 mobile/style.scss 覆盖局部变量
 * @returns render
 */
export const useTag = (
	props: Props,
	{ emit, slots }: SetupContext<typeof emits, DefaultSlots>,
	options: { mobile?: boolean } = {}
) => {
	const name = options.mobile ? 'vc-tag vcm-tag' : 'vc-tag';
	const isChecked = ref(true);

	// 表格、Select 里会大量出现：用具名函数而不是 computed，颜色每次渲染只解析一次
	const getClasses = ({ preset, trend }: ResolvedColor) => [
		name,
		`is-${props.type}`,
		`is-${props.size}`,
		// default 与 type 的 is-default 同名，有颜色的由 is-colored 区分
		preset && `is-${preset}`,
		{
			'is-colored': isChecked.value && preset !== 'default',
			'is-trend': !!trend,
			'is-checkable': props.checkable,
			'is-unchecked': !isChecked.value
		}
	];

	const getIcon = (color: ResolvedColor) => {
		const { icon } = props;
		if (icon === false || typeof icon === 'string') return icon;
		const arrow = color.trend && TREND_ICONS[color.trend];
		if (!icon) return arrow;
		return (icon !== true && icon[color.name]) || color.icon || arrow;
	};

	const getLabel = (color: ResolvedColor) => {
		const { label } = props;
		return label && typeof label === 'object' ? label[color.name] : label;
	};

	const handleClose = (e: MouseEvent) => {
		e.stopPropagation();
		emit('close', e, props.value);
	};

	const handleCheck = (e: Event) => {
		e.stopPropagation();

		isChecked.value = !isChecked.value;

		emit('change', isChecked.value, props.value);
	};

	const handleKeydown = (e: KeyboardEvent) => {
		// 插槽内容（如输入框）里的按键不处理
		if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
		e.preventDefault();
		!e.repeat && handleCheck(e);
	};

	watch(
		() => props.checked,
		(v) => {
			isChecked.value = !!v;
		},
		{ immediate: true }
	);

	return () => {
		const color = resolveColor(props);
		const icon = getIcon(color);
		const checkbox = props.checkable && {
			'role': 'checkbox',
			'aria-checked': isChecked.value,
			'tabindex': 0,
			'onClick': handleCheck,
			'onKeydown': handleKeydown
		};
		return (
			<div class={getClasses(color)} style={color.style} {...checkbox}>
				<div class="vc-tag__wrapper">
					{ props.type === 'dot' && (<i class="vc-tag__dot" />) }
					{ icon && (<Icon type={icon as string} class="vc-tag__icon" />) }
					<span class="vc-tag__label">
						{ slots.default ? slots.default() : getLabel(color) }
					</span>
					{
						props.closable && (
							<Icon
								type="close"
								class="vc-tag__close vc-drag-ignore"
								onClick={handleClose}
							/>
						)
					}
				</div>
			</div>
		);
	};
};
