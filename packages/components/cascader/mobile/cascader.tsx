/** @jsxImportSource vue */

import { computed, defineComponent, ref, watch } from 'vue';
import type { SlotsType } from 'vue';
import { omit, pick } from 'lodash-es';
import { MListItem } from '../../list/index.m';
import { useLocale } from '../../locale';
import { getPathLabels } from '../utils';
import { props as cascaderProps, coreOmitKeys } from './cascader-props';
import { props as coreProps } from './cascader-core-props';
import { MCascaderPortal } from './cascader-core';
import { usePickerTrigger, getTriggerExtra, definePickerEvents } from '../../picker/mobile/use-picker-portal';
import { defineEvents } from '../../_internal/events';
import type { MCascaderSelectPayload } from './cascader-view';

export type Slots = SlotsType<{
	default?: (e: { label: string[]; value: any }) => any;
	empty?: () => any;
}>;

interface Events {
	select: [payload: MCascaderSelectPayload];
	clear: [];
}

const emits = {
	...definePickerEvents<[value: any, labels: string[]]>(),
	...defineEvents<Events>({ select: null, clear: null })
};

const COMPONENT_NAME = 'vcm-cascader';

// 透传给弹层的属性
const coreKeys = Object.keys(omit(coreProps, coreOmitKeys));

export const MCascader = defineComponent({
	name: COMPONENT_NAME,
	props: cascaderProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		const { slots } = context;
		const { t } = useLocale();
		const currentValue = ref<any>(props.modelValue);
		const trigger = usePickerTrigger(context, {
			portal: MCascaderPortal,
			accept: (value: any) => (currentValue.value = value),
			forward: ['select', 'clear']
		});

		// 当前值的路径文字
		const labels = computed(() => getPathLabels(currentValue.value, props));

		const formatterValue = computed(() => {
			return (labels.value.length && props.formatter(labels.value))
				|| getTriggerExtra(props, t('vc.Cascader.placeholder'));
		});

		watch(
			() => props.modelValue,
			(v) => {
				currentValue.value = v;
			}
		);

		const handleClick = () => {
			if (props.disabled) return;
			trigger.open({
				...pick(props, coreKeys),
				// empty 插槽在弹层中按 emptyText 渲染
				emptyText: slots.empty || props.emptyText,
				modelValue: currentValue.value
			});
		};

		return () => {
			if (props.plaintext) {
				return (<span class="vcm-cascader-plaintext">{ formatterValue.value }</span>);
			}
			return (
				<div class={['vcm-cascader', { 'is-disabled': props.disabled }]} onClick={handleClick}>
					{
						slots.default
							? slots.default({
									label: labels.value,
									value: currentValue.value
								})
							: (
									<MListItem
										label={props.label}
										labelWidth={props.labelWidth}
										arrow={props.disabled ? false : props.arrow}
										extra={formatterValue.value}
									/>
								)
					}
				</div>
			);
		};
	}
});
