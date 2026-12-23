import type Quill from 'quill';
import { registerMediaBlots } from './media-blot';
import { registerMentionBlot } from './mention-blot';
import { getToolbarValues, registerStyleAttributor } from './style-attributor';
import type { StyleKey } from './style-attributor';

// 字号、字间距作用于选中文字；行高作用于整段：写在行内元素上只能撑高、不能压低
const STYLES: Array<[StyleKey, 'INLINE' | 'BLOCK']> = [
	['line-height', 'BLOCK'],
	['letter-spacing', 'INLINE'],
	['font-size', 'INLINE']
];

/**
 * 注册扩展；toolbar 里自定义的字号、行高、字间距并入对应格式的白名单
 * @param QuillClass Quill 构造器
 * @param toolbar options.toolbar
 */
export const registerExtends = (QuillClass: typeof Quill, toolbar?: any) => {
	registerMediaBlots(QuillClass);
	registerMentionBlot(QuillClass);
	STYLES.forEach(([key, scope]) => registerStyleAttributor(QuillClass, key, scope, getToolbarValues(toolbar, key)));
};
