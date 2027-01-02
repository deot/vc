import { omit, pick } from 'lodash-es';
import { props as pickerPopupProps } from './picker-popup-props';
import { pickerCoreProps } from './use-picker-portal';
import { props as pickerViewProps } from './picker-view-props';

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
	...(omit(pickerViewProps, viewOmitKeys) as Omit<typeof pickerViewProps, typeof viewOmitKeys[number]>),
	...pickerCoreProps
};
