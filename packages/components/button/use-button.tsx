/** @jsxImportSource vue */

import { getCurrentInstance, ref, computed, inject } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { toRem } from '@deot/vc-shared';
import { Debounce } from '../debounce';
import { Icon } from '../icon';
import { Spin } from '../spin';
import type { Props } from './button-props';
import type { Props as GroupProps } from './button-group-props';
import { useHold } from './use-hold';
import { defineEvents } from '../_internal/events';

export type Slots = SlotsType<{
	default?: () => any;
	icon?: (e: { hover: boolean }) => any;
}>;

interface Events {
	click: [e: MouseEvent];
}

export const emits = defineEvents<Events>({ click: null });

// 只防抖 click：进出、按下等事件要逐次响应
const DEBOUNCE_INCLUDE = /^onClick$/;

/**
 * Button 与 MButton 共用的状态与渲染
 * @param props ~
 * @param context ~
 * @param context.slots ~
 * @param options ~
 * @param options.mobile 移动端（MButton）：根节点加标记类 vcm-button，尺寸由 mobile/style.scss 覆盖局部变量；加载图标为 750 稿
 * @returns render
 */
export const useButton = (
	props: Props,
	{ slots }: SetupContext<typeof emits, Slots>,
	options: { mobile?: boolean } = {}
) => {
	const name = options.mobile ? 'vc-button vcm-button' : 'vc-button';
	const spinSize = options.mobile ? toRem(28) : 12;
	// iOS Safari 只在有 touchstart 监听时才触发 :active（按下反馈）；被动监听，不影响滚动
	const onTouchstartPassive = options.mobile ? () => {} : undefined;

	// onClick 返回的 Promise 决定加载状态：声明在 emits 中的监听不在 attrs 里，只能从 vnode 上读
	const vm = getCurrentInstance()!;
	const isHover = ref(false);
	const isPending = ref(false);

	const group = inject<Partial<GroupProps>>('vc-button-group', {});

	// 按钮自己设置的优先，其次取按钮组的；计算量小、按钮数量多，用函数而不是 computed
	const getType = () => props.type ?? group.type ?? 'default';
	const getSize = () => props.size ?? group.size ?? 'medium';
	const isDisabled = () => props.disabled ?? group.disabled ?? false;
	const isLoading = () => props.loading || isPending.value;
	const isInactive = () => isDisabled() || isLoading();

	const { isHolding, isPointerClick, listeners: holdListeners } = useHold({
		duration: () => props.hold,
		disabled: isInactive
	});

	const classes = computed(() => ({
		'is-circle': props.circle || group.circle,
		'is-alone': !slots?.default,
		'is-with-icon': Boolean(props.icon || slots.icon),
		'is-loading': isLoading(),
		'is-round': props.round,
		'is-long': props.long,
		'is-disabled': isDisabled(),
		// dashed 是虚线边框的 solid
		'is-solid': props.solid || props.dashed,
		'is-dashed': props.dashed,
		'is-hover': isHover.value,
		'is-hold': props.hold > 0,
		'is-holding': isHolding.value,
		[`is-${getSize()}`]: true,
		[`is-${getType()}`]: true
	}));

	/**
	 * 捕获阶段拦下不该触发的点击，原生的提交、链接跳转一并阻止：
	 * - 加载中；禁用（原生 disabled 只对表单元素有效，tag 为 a 时要靠这里）
	 * - 长按确认时指针的单击，只有按满时长才触发
	 * @param e ~
	 */
	const handleClickCapture = (e: MouseEvent) => {
		if (!isInactive() && !isPointerClick(e)) return;
		e.preventDefault();
		e.stopImmediatePropagation();
	};

	const handleClick = (...args: any[]) => {
		const fn = vm.vnode.props?.['onClick']?.(...args);

		if (fn && fn.then) {
			isPending.value = true;

			fn
				.finally(() => {
					isPending.value = false;
				});
		}
	};

	return () => {
		const isHold = props.hold > 0;
		const loading = isLoading();
		// 只有图标的圆形按钮放不下加载图标与图标，加载中只显示加载图标
		const showIcon = !(loading && props.round && !slots.default);
		return (
			<Debounce
				tag={props.tag}
				class={{ [name]: true, ...classes.value }}
				wait={props.wait}
				include={DEBOUNCE_INCLUDE}
				// 由 Debounce 透传给按钮元素；加载中不设 disabled，焦点不丢失
				disabled={isDisabled()}
				aria-busy={loading || undefined}
				aria-disabled={isInactive() || undefined}
				type={props.htmlType}
				onClickCapture={handleClickCapture}
				onClick={handleClick}
				onMouseenter={() => isHover.value = true}
				onMouseleave={() => isHover.value = false}
				onTouchstartPassive={onTouchstartPassive}
				{...(isHold ? holdListeners : {})}
			>
				{
					loading && (
						<Spin
							size={spinSize}
							trackColor={
								getType() === 'default'
									? 'var(--vc-button-color-light-deepest, var(--vc-color-light-deepest))'
									: 'currentColor'
							}
							color="var(--vc-button-color-primary, var(--vc-color-primary))"
							class="vc-button__loading"
						/>
					)
				}
				{
					showIcon
					&& props.icon
					&& (
						<span class="vc-button__icon">
							<Icon type={props.icon} />
						</span>
					)
				}
				{
					showIcon && slots.icon && (
						<span class="vc-button__icon">
							{
								slots.icon({
									hover: isHover.value
								})
							}
						</span>
					)
				}

				{
					slots?.default && (
						<span>
							{ slots?.default?.() }
						</span>
					)
				}
				{/* 长按的填充层：放在最前会给后面的内容加上间距 */}
				{ isHold && (<span class="vc-button__hold" style={{ '--vc-button-hold': `${props.hold}ms` }} aria-hidden="true" />) }
			</Debounce>
		);
	};
};
