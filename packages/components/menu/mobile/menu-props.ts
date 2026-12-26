import type { ExtractPropTypes } from 'vue';
import { omit } from 'lodash-es';
import { props as menuProps } from '../menu-props';

const desktopKeys = ['type', 'collapsed', 'popoverOptions', 'showExtra'] as const;

export const props = {
	...(omit(menuProps, desktopKeys) as Omit<typeof menuProps, typeof desktopKeys[number]>),
	// 750 稿长度
	indent: {
		type: Number,
		default: 32
	}
};
export type Props = ExtractPropTypes<typeof props>;
