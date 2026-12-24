/** @jsxImportSource vue */

import { defineComponent, computed, inject, ref } from 'vue';
import type { Slots, SlotsType } from 'vue';
import { props as stepProps } from './step-props';
import type { Props as StepsProps, StepStatus } from './steps-props';
import { Customer } from '../customer';
import { Icon } from '../icon';
import type { IconName } from '../icon/icon-names';

export type StepSlots = SlotsType<{
	title?: () => any;
	description?: () => any;
}>;

const COMPONENT_NAME = 'vc-step';

// 成功/失败时节点显示的图标
const STATUS_ICONS: Partial<Record<StepStatus, IconName>> = {
	success: 'check',
	error: 'close'
};

export const Step = defineComponent({
	name: COMPONENT_NAME,
	props: stepProps,
	slots: Object as StepSlots,
	setup(props, { slots }) {
		const steps = inject('vc-steps', {
			props: {} as Partial<StepsProps>,
			slots: {} as Slots,
			currentValue: ref(1),
			hasTail: ref(false),
			change: (() => {}) as (index: number) => void
		});

		const status = computed(() => props.status || 'default');

		const isActive = computed(() => props.index === steps.currentValue.value);

		const isClickable = computed(() => {
			return !!steps.props.clickable && !props.disabled && !isActive.value;
		});

		/**
		 * 默认节点：dot为圆点，其余为序号，成功/失败时为图标
		 * @returns ~
		 */
		const renderIcon = () => {
			if (steps.props.type === 'dot') {
				return (<div class="vc-step__icon" />);
			}

			const type = STATUS_ICONS[status.value];
			return (
				<div class="vc-step__icon">
					{ type ? (<Icon type={type} />) : props.index }
				</div>
			);
		};

		/**
		 * dot插槽优先于renderDot；arrow没有节点
		 * @returns ~
		 */
		const renderDot = () => {
			if (steps.props.type === 'arrow') return null;

			const render = steps.slots.dot || steps.props.renderDot;
			const dot = renderIcon();
			const options = {
				index: props.index,
				status: status.value,
				title: props.title,
				description: props.description,
				dot
			};
			return (
				<div class="vc-step__dot">
					{ render ? render(options) : dot }
				</div>
			);
		};

		const renderDescription = () => {
			if (!slots.description && !props.description) return null;
			return (
				<div class="vc-step__description">
					<Customer tag="span" render={slots.description || props.description} />
				</div>
			);
		};

		const handleClick = () => {
			isClickable.value && steps.change(props.index);
		};

		// 可点击的步骤可用 Tab 聚焦，Enter / Space 切换
		const handleKeydown = (e: KeyboardEvent) => {
			if (e.key !== 'Enter' && e.key !== ' ') return;
			e.preventDefault();
			handleClick();
		};

		return () => {
			return (
				<div
					class={[
						'vc-step',
						`is-${status.value}`,
						{
							'is-active': isActive.value,
							'is-disabled': props.disabled,
							'is-clickable': isClickable.value
						}
					]}
					role="listitem"
					aria-current={isActive.value ? 'step' : undefined}
					tabindex={isClickable.value ? 0 : undefined}
					onClick={handleClick}
					onKeydown={isClickable.value ? handleKeydown : undefined}
				>
					{ steps.hasTail.value && (<div class="vc-step__tail" />) }
					{ renderDot() }
					<div class="vc-step__content">
						<div class="vc-step__title">
							<Customer tag="span" render={slots.title || props.title} />
						</div>
						{ renderDescription() }
					</div>
				</div>
			);
		};
	}
});
