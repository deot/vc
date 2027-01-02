/** @jsxImportSource vue */

import { defineComponent, ref, watch } from 'vue';
import { Portal } from '../../portal';
import { toCurrentValue, toModelValue } from '../../select/utils';
import { PickerPopup } from './picker-popup';
import { PickerView } from './picker-view';
import { props as coreProps } from './picker-core-props';
import { getSelectedData } from './utils';
import { pickerCoreEmits, usePickerCore } from './use-picker-portal';
import type { PickerModelValue, PickerValue, PickerData } from '../types';
import { defineEvents } from '../../_internal/events';

interface Events {
	'picker-change': [value: PickerValue, index: number, row: PickerData];
}

const emits = { ...pickerCoreEmits, ...defineEvents<Events>({ 'picker-change': null }) };

const COMPONENT_NAME = 'vcm-picker-core';

export const PickerCore = defineComponent({
	name: COMPONENT_NAME,
	props: coreProps,
	emits,
	setup(props, context) {
		const { emit } = context;
		const core = usePickerCore(props, context, { fields: ['labels', 'data'] });
		const currentValue = ref<PickerValue[]>([]);

		watch(
			() => props.modelValue,
			(v) => {
				currentValue.value = toCurrentValue(v as any, {
					numeric: props.numeric,
					separator: props.separator
				}) as PickerValue[];
			},
			{ immediate: true, deep: true }
		);

		const getCommitted = () => {
			const value = currentValue.value.slice(0);
			const modelValue = toModelValue(value as any, {
				modelValue: props.modelValue as any,
				numeric: props.numeric,
				separator: props.separator,
				nullValue: props.nullValue,
				max: props.columns
			}) as PickerModelValue;
			return { modelValue, ...getSelectedData(value, props.data) };
		};

		const handleOk = () => {
			const { modelValue, label, data } = getCommitted();
			core.ok(modelValue, label, data);
		};

		// 不需要确认：滚轮停下即提交，弹层保持打开
		const handleViewChange = (v: PickerModelValue) => {
			currentValue.value = toCurrentValue(v as any, {
				numeric: props.numeric,
				separator: props.separator
			}) as PickerValue[];
			if (props.confirm) return;

			const { modelValue, label, data } = getCommitted();
			core.commit(modelValue, label, data);
		};

		return () => {
			return (
				<PickerPopup
					{...core.getPopupProps()}
					title={props.title}
					cancelText={props.cancelText}
					okText={props.okText}
					confirm={props.confirm}
					onOk={handleOk}
				>
					<PickerView
						modelValue={currentValue.value}
						data={props.data}
						columns={props.columns}
						itemStyle={props.itemStyle}
						cascader={props.cascader}
						hideEmptyColumns={props.hideEmptyColumns}
						virtualized={props.virtualized}
						allowDispatch={false}
						renderLabel={props.renderLabel}
						separator={props.separator}
						numeric={props.numeric}
						nullValue={props.nullValue}
						onUpdate:modelValue={handleViewChange}
						{...{
							'onPicker-change': (v: PickerValue, index: number, row: any) => emit('picker-change', v, index, row)
						}}
					/>
				</PickerPopup>
			);
		};
	}
});

export const PickerPortal = new Portal(PickerCore, {
	promise: false
});
