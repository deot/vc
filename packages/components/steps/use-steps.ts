import { provide, h, cloneVNode, computed, ref, watch } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { getChildren } from '../fragment/utils';
import type { Props, StepStatus, StepsRenderDot } from './steps-props';
import { Step } from './step';
import { defineEvents } from '../_internal/events';

export type Slots = SlotsType<{
	default?: () => any;
	dot?: (e: Parameters<StepsRenderDot>[0]) => any;
}>;

interface Events {
	'update:modelValue': [current: number];
	'change': [current: number];
}

export const emits = defineEvents<Events>({ 'update:modelValue': null, 'change': null });

/**
 * Steps 与 MSteps 共用；Step 通过注入键 vc-steps 读取
 * @param props ~
 * @param context ~
 * @param context.slots ~
 * @param context.emit ~
 * @param options ~
 * @param options.mobile 移动端（MSteps）：根节点加标记类 vcm-steps，尺寸由 mobile/style.scss 覆盖局部变量
 * @returns render
 */
export const useSteps = (
	props: Props,
	{ slots, emit }: SetupContext<typeof emits, Slots>,
	options: { mobile?: boolean } = {}
) => {
	const name = options.mobile ? 'vc-steps vcm-steps' : 'vc-steps';
	const currentValue = ref(props.modelValue);

	// arrow/navigation只支持横向
	const isVertical = computed(() => {
		return props.vertical && (props.type === 'default' || props.type === 'dot');
	});

	/**
	 * 标题与描述的实际位置；arrow没有节点，navigation固定在右侧且没有连线，两者都不参与
	 */
	const labelPosition = computed(() => {
		if (props.type === 'arrow' || props.type === 'navigation') return '';

		const isBefore = props.labelPosition === 'left' || props.labelPosition === 'top';
		if (isVertical.value) return isBefore ? 'left' : 'right';
		if (props.type === 'dot') return isBefore ? 'top' : 'bottom';
		return props.labelPosition;
	});

	// 连线：横向right/left时由标题/节点后的伪元素绘制（见steps.scss），其余由Step中的tail绘制
	const hasTail = computed(() => {
		return !props.lineless && (
			isVertical.value
			|| labelPosition.value === 'bottom'
			|| labelPosition.value === 'top'
		);
	});

	const getStatus = (index: number): StepStatus => {
		if (index < currentValue.value) return 'success';
		if (index === currentValue.value) return props.status;
		return 'default';
	};

	// 是否可点击由Step判断（clickable、disabled、当前步）
	const change = (index: number) => {
		currentValue.value = index;
		emit('update:modelValue', index);
		emit('change', index);
	};

	watch(
		() => props.modelValue,
		(v) => {
			currentValue.value = v;
		}
	);

	provide('vc-steps', {
		props,
		slots,
		currentValue,
		hasTail,
		change
	});

	return () => {
		const items = getChildren(slots.default?.(), [Step]);
		// Step单独设置的status优先
		const statuses = items.map((vnode, index) => vnode.props?.status || getStatus(index + 1));

		return h(
			props.tag,
			{
				class: [
					name,
					`is-${isVertical.value ? 'vertical' : 'horizontal'}`,
					`is-${props.type}`,
					{
						[`is-label-${labelPosition.value}`]: !!labelPosition.value,
						'is-lineless': props.lineless,
						'is-clickable': props.clickable
					}
				],
				role: 'list'
			},
			items.map((vnode, index) => {
				return cloneVNode(vnode, {
					index: index + 1,
					status: statuses[index],
					class: {
						'is-next-error': statuses[index + 1] === 'error'
					}
				});
			})
		);
	};
};
