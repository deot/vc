import type { ExtractPropTypes, PropType } from 'vue';
import { props as filePreviewProps } from '../file-preview-props';

export const props = {
	/**
	 * 数据源，同 FilePreview
	 */
	data: filePreviewProps.data,
	/**
	 * 当前项的下标，支持 v-model:current；不传时由组件自己记录，从第一项开始。越界时显示第一项
	 */
	current: Number,
	/**
	 * 全屏按钮的行为：
	 * viewer 用 FilePreview.open 打开全屏查看器，关闭后停在最后看的那一项；
	 * native 为浏览器原生全屏，内嵌的 iframe 不重新加载，浏览器不支持时同 viewer；
	 * false 不显示按钮
	 */
	fullscreen: {
		type: [String, Boolean] as PropType<'viewer' | 'native' | false>,
		default: 'viewer'
	}
};
export type Props = ExtractPropTypes<typeof props>;
