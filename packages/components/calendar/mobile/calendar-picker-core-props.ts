import { pick } from 'lodash-es';
import { props as pickerPopupProps } from '../../picker/mobile/picker-popup-props';
import { pickerCoreProps } from '../../picker/mobile/use-picker-portal';
import { props as viewProps } from './calendar-picker-view-props';

const popupKeys = [
	'title',
	'cancelText',
	'okText'
] as const;

export const props = {
	...(pick(pickerPopupProps, popupKeys) as Pick<typeof pickerPopupProps, typeof popupKeys[number]>),
	...viewProps,
	// 弹层高，「确定」默认放在底部
	confirm: {
		...pickerPopupProps.confirm,
		default: 'bottom'
	},
	...pickerCoreProps
};
