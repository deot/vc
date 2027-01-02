/** @jsxImportSource vue */

/**
 * 标签页类组件关闭按钮里的粗叉，按 6px 绘制（线宽约 1.5px）：图标库的 close 缩到这个大小，线宽不足 1px，普通屏上发虚
 * 图形占满画布，所在位置不是整数像素时边缘会被裁掉，因此不裁切
 * @param className 类名，由组件设置宽高与颜色
 * @returns ~
 */
export const renderCloseCross = (className: string) => (
	<svg class={className} aria-hidden="true" overflow="visible" viewBox="0 0 6 6" xmlns="http://www.w3.org/2000/svg">
		<path d="M0 1.09 1.91 3 0 4.91 1.09 6 3 4.09 4.91 6 6 4.91 4.09 3 6 1.09 4.91 0 3 1.91 1.09 0z" />
	</svg>
);
