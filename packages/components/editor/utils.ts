import type { EditorBounds } from './provider/types';
import { ImagePreview } from '../file-preview/image-preview';

/**
 * 预览容器内的全部图片，并定位到被点击的那张；按节点定位，相同地址的图片也能对上。
 * 每张图都作为缩略图传入：切到哪一张，关闭时就回到哪一张
 * @param container 图片所在的容器
 * @param target 被点击的图片
 * @param preview 预览入口；移动端传 MImagePreview
 * @param preview.open 打开预览
 */
export const previewImages = (container: Element, target: Element, preview: { open: (options: any) => any } = ImagePreview) => {
	const images = Array.from(container.querySelectorAll('img'));
	preview.open({
		current: images.indexOf(target as HTMLImageElement),
		data: images.map(img => ({ source: img.currentSrc || img.src, element: img }))
	});
};

/**
 * 弹层锚点的样式：绝对定位在编辑器根节点内，盖住给定的位置
 * @param bounds 视口中的位置
 * @param root 编辑器根节点
 * @returns ~
 */
export const getAnchorStyle = (bounds: EditorBounds, root: HTMLElement) => {
	const rect = root.getBoundingClientRect();
	return {
		top: `${bounds.top - rect.top}px`,
		left: `${bounds.left - rect.left}px`,
		width: `${bounds.width}px`,
		height: `${bounds.height}px`
	};
};
