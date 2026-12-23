import { nextTick } from 'vue';
import type Quill from 'quill';

export const sleep = (ms = 0) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * 等待编辑器创建完成（provider 是异步的）及随后的渲染
 */
export const flush = async () => {
	await nextTick();
	await sleep(0);
	await nextTick();
};

/**
 * @param wrapper Editor / MEditor 的包装
 * @returns Quill 实例
 */
export const getEditor = (wrapper: any): Quill => {
	const exposed = wrapper.vm.editor;
	return exposed?.value || exposed;
};

/**
 * jsdom 的 Range 没有尺寸：Quill 计算光标位置时用到
 */
export const mockRangeRect = () => {
	const rect = { x: 0, y: 0, top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0, toJSON: () => {} };
	Range.prototype.getBoundingClientRect ||= () => rect;
	Range.prototype.getClientRects ||= () => [] as any;
};
