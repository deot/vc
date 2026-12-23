import { shallowRef } from 'vue';
import type { EditorHandle, EditorRange } from './provider/types';
import type { EditorComponents } from './types';
import { ImagePreview } from '../file-preview/image-preview';

/**
 * 点击容器内的图片时预览其中的全部图片，并定位到被点击的那张；按节点定位，相同地址的图片也能对上。
 * 每张图都作为缩略图传入：切到哪一张，关闭时就回到哪一张
 * @param e 容器上的点击事件
 * @param preview 预览入口；移动端传 MImagePreview
 */
export const previewImages = (e: MouseEvent, preview: NonNullable<EditorComponents['ImagePreview']> = ImagePreview) => {
	const target = e.target as HTMLImageElement;
	if (target.nodeName !== 'IMG') return;
	const images = Array.from((e.currentTarget as Element).querySelectorAll('img'));
	preview.open({
		current: images.indexOf(target),
		data: images.map(img => ({ source: img.currentSrc || img.src, element: img }))
	});
};

/**
 * 监听内容与选区的变化
 * @param editor 编辑器
 * @param handler 变化时调用；一次输入会先后触发两次
 * @returns 取消函数
 */
export const listen = (editor: EditorHandle, handler: () => void) => {
	const offs = [editor.on('change', handler), editor.on('selection', handler)];
	return () => offs.forEach(off => off());
};

/**
 * 弹层的锚点：绝对定位在 Editor 根节点内，盖住编辑区里的一段内容
 * @param props ~
 * @param props.editor 编辑器
 * @param props.root Editor 的根节点
 * @returns 锚点的样式，以及移到某个选区的方法
 */
export const useAnchor = (props: { editor: EditorHandle; root?: HTMLElement }) => {
	const style = shallowRef<Record<string, string>>({ position: 'absolute' });

	const place = (range: EditorRange) => {
		const bounds = props.editor.getBounds(range);
		if (!bounds || !props.root) return;
		const rect = props.root.getBoundingClientRect();
		style.value = {
			position: 'absolute',
			top: `${bounds.top - rect.top}px`,
			left: `${bounds.left - rect.left}px`,
			width: `${bounds.width}px`,
			height: `${bounds.height}px`
		};
	};

	return { style, place };
};
