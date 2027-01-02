import type { ExtractPropTypes, PropType } from 'vue';
import type { PickerEnhancer } from '../upload-picker/types';
import type { SuggestConfig } from '../_internal/suggest';
import type { EditorProvider } from './provider/types';

/**
 * 提及的配置：字段同 Mention 的同名属性（不含 split，提及之后固定补一个空格）
 */
export type EditorMentionOptions = SuggestConfig & {
	prefix?: string | string[];
};

export const props = {
	modelValue: {
		type: String,
		default: ''
	},
	// 编辑器库接入；不传时为 VcInstance.options.Editor.provider，再缺省为内置的 quillProvider
	provider: Function as PropType<EditorProvider>,
	// toolbar、placeholder 由组件使用，其余交给 Provider（内置的 quillProvider 作为 new Quill 的配置）
	options: Object,
	disabled: {
		type: Boolean,
		default: false
	},
	// 注册扩展，由 Provider 解释：内置的 quillProvider 在创建编辑器前以 Quill 构造器调用
	register: Function as PropType<(...args: any[]) => any>,
	// 插入视频时的封面地址；未提供或返回空值时不设置封面
	poster: Function as PropType<(data: { value: string; type: 'video' }) => string | undefined>,
	enhancer: {
		type: [Function, Boolean] as PropType<PickerEnhancer | boolean>,
		default: true
	},
	// 点击编辑区内的图片时是否打开预览；为 false 时点击由编辑器库处理
	previewable: {
		type: Boolean,
		default: true
	},
	// 工具栏位置：top 在编辑区上方；keyboard 聚焦时停在虚拟键盘上方（仅移动端，桌面端同 top）
	toolbarPlacement: {
		type: String as PropType<'top' | 'keyboard'>,
		default: 'top'
	},
	// 提及：输入前缀（默认 @）后联想，选中后插入原子的提及节点；不传时不开启
	mentionOptions: Object as PropType<EditorMentionOptions>
};
export type Props = ExtractPropTypes<typeof props>;
