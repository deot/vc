/** @jsxImportSource vue */

import { ref, watch, computed, shallowRef, getCurrentInstance } from 'vue';
import { props as datePickerProps, Props } from './date-picker-props';
import { createPicker } from './base';
import { DatePanel, DateRangePanel, QuarterRangePanel, MonthRangePanel } from '../panel';
import { dayjs } from '../helper/dayjs';
import { isDisabledMonth, isDisabledTime } from '../helper/utils';
import { VcInstance } from '../../vc';
import type { DatePickerType } from '../types';

const COMPONENT_NAME = 'vc-date-picker';

const getPanel = (type: string) => {
	if (['daterange', 'datetimerange'].includes(type)) {
		return DateRangePanel;
	} else if (type === 'quarterrange') {
		return QuarterRangePanel;
	} else if (type === 'monthrange') {
		return MonthRangePanel;
	}
	return DatePanel;
};

export const DatePicker = createPicker(COMPONENT_NAME, datePickerProps, () => {
	const instance = getCurrentInstance()!;
	const props = instance.props as Props;
	const icon = ref('calendar');
	const panel = shallowRef({});
	// 组件传了 shortcuts（含 []）就用组件的，不与全局合并；未传时读取全局配置
	const shortcuts = computed(() => {
		if (props.shortcuts) return props.shortcuts;
		const config = VcInstance.options.DatePicker?.shortcuts;
		return (typeof config === 'function' ? config({ type: props.type as DatePickerType, instance }) : config) || [];
	});

	const panelOptions = computed(() => {
		return {
			disabledDate: props.disabledDate!,
			firstDayOfWeek: props.firstDayOfWeek,
			shortcuts: shortcuts.value,
			timePickerOptions: props.timePickerOptions,
		};
	});

	// 键入的值是否被禁用，与面板上的单元格一致：日期按当天判断（带时间的类型还要看时间列），月份只要有一天被禁用即禁用，年份不判断
	const isDisabled = (date: Date) => {
		const disabledDate = props.disabledDate as ((date: Date) => boolean) | undefined;
		if (props.type.includes('datetime') && isDisabledTime(date, props.timePickerOptions)) return true;
		if (typeof disabledDate !== 'function' || props.type === 'year') return false;
		if (props.type.includes('month')) return isDisabledMonth(date.getFullYear(), date.getMonth(), disabledDate);
		return !!disabledDate(dayjs(date).startOf('day').toDate());
	};

	watch(
		() => props.type,
		(v) => {
			panel.value = getPanel(v);
		},
		{ immediate: true }
	);

	return {
		icon,
		panel,
		panelOptions,
		isDisabled
	};
});
