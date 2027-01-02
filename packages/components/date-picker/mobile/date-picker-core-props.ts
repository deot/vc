import { omit, pick } from 'lodash-es';
import { props as pickerPopupProps } from '../../picker/mobile/picker-popup-props';
import { pickerCoreProps } from '../../picker/mobile/use-picker-portal';
import { props as datePickerViewProps } from './date-picker-view-props';

const popupKeys = [
	'title',
	'cancelText',
	'okText',
	'confirm'
] as const;

// allowDispatch：弹层内由外层负责表单校验，不对外
const viewOmitKeys = ['allowDispatch'] as const;

export const props = {
	...(pick(pickerPopupProps, popupKeys) as Pick<typeof pickerPopupProps, typeof popupKeys[number]>),
	...(omit(datePickerViewProps, viewOmitKeys) as Omit<typeof datePickerViewProps, typeof viewOmitKeys[number]>),
	...pickerCoreProps
};
