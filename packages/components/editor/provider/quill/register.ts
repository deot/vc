import type Quill from 'quill';
import { registerVideoBlot } from './video-blot';
import { registerAudioBlot } from './audio-blot';
import { registerLineHeight } from './line-height';
import { registerLetterSpacing } from './letter-spacing';
import { registerFontSize } from './font-size';
import { registerMentionBlot } from './mention-blot';
import { getToolbarValues } from './style-attributor';

/**
 * 注册扩展；toolbar 里自定义的字号、行高、字间距并入对应格式的白名单
 * @param QuillClass Quill 构造器
 * @param toolbar options.toolbar
 */
export const registerExtends = (QuillClass: typeof Quill, toolbar?: any) => {
	registerVideoBlot(QuillClass);
	registerAudioBlot(QuillClass);
	registerMentionBlot(QuillClass);
	registerLineHeight(QuillClass, getToolbarValues(toolbar, 'line-height'));
	registerLetterSpacing(QuillClass, getToolbarValues(toolbar, 'letter-spacing'));
	registerFontSize(QuillClass, getToolbarValues(toolbar, 'font-size'));
};
