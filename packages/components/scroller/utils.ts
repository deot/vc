import { getScroller as getScroller$ } from '@deot/helper-dom';

let scrollBarWidth: number;

/**
 * 浏览器滚动条占用的宽度，只测量一次
 * @returns 宽度，单位 px；不占宽时为 0；只能在浏览器中调用
 */
export const getScrollBarWidth = () => {
	if (scrollBarWidth !== undefined) return scrollBarWidth;

	const outer = document.createElement('div');
	outer.className = 'vc-scrollbar__wrap';
	outer.style.visibility = 'hidden';
	outer.style.width = '100px';
	outer.style.position = 'absolute';
	outer.style.top = '-9999px';
	document.body.appendChild(outer);

	const widthNoScroll = outer.offsetWidth;
	outer.style.overflow = 'scroll';

	const inner = document.createElement('div');
	inner.style.width = '100%';
	outer.appendChild(inner);

	const widthWithScroll = inner.offsetWidth;
	outer.parentNode?.removeChild?.(outer);
	scrollBarWidth = widthNoScroll - widthWithScroll;

	return scrollBarWidth;
};

// Scroller 的根节点即滚动容器；按 class 识别，不依赖样式是否已加载（滚轮驱动时为 overflow: hidden）
// getScroller 以整个 className 字符串匹配，须按完整 class 匹配，避免命中 vc-scroller__content、vc-scroller-track 等
/**
 * 是否为 Window（含 jsdom：全局 window 是代理，instanceof 不成立）；普通对象与元素均返回 false
 * @param target 滚动承载目标
 * @returns 是否 Window
 */
export const isWindow = (target: object): target is Window => {
	return (target as Window).window === target;
};

/**
 * Window 实际承载滚动的元素（优先 scrollingElement，兼容旧内核回退到 documentElement）
 * @param win Window
 * @returns 滚动元素
 */
export const getScrollingElement = (win: Window) => {
	return (win.document.scrollingElement || win.document.documentElement) as HTMLElement;
};

export const SCROLLER_REG = /(?:^|\s)vc-scroller(?:\s|$)/;
export const getScroller = (el: any) => {
	return getScroller$(el, { className: SCROLLER_REG });
};

/**
 * 元素的 padding
 * @param el ~
 * @returns [上, 右, 下, 左]，单位 px
 */
export const getPadding = (el: Element) => {
	const style = getComputedStyle(el);
	return ['top', 'right', 'bottom', 'left'].map(key => parseFloat(style.getPropertyValue(`padding-${key}`)) || 0);
};

/**
 * 元素的布局尺寸：与 offsetHeight / offsetWidth 一样含 padding 与边框、不受 transform 影响，但不取整
 *
 * 多个元素首尾相接时用它：行高带小数（移动端多数屏宽、浏览器缩放时）时，取整的误差会逐行累积
 * @param el 目标元素
 * @param vertical 取高度还是宽度
 * @returns 尺寸，单位 px；没有渲染时为 0
 */
export const getLayoutSize = (el: HTMLElement, vertical = true) => {
	const rounded = vertical ? el.offsetHeight : el.offsetWidth;
	if (!rounded) return 0;
	const style = getComputedStyle(el);
	const size = parseFloat(vertical ? style.height : style.width);
	// 行内元素没有计算后的尺寸（auto）
	if (Number.isNaN(size)) return rounded;
	if (style.boxSizing === 'border-box') return size;
	const [paddings, borders] = vertical
		? [[style.paddingTop, style.paddingBottom], [style.borderTopWidth, style.borderBottomWidth]]
		: [[style.paddingLeft, style.paddingRight], [style.borderLeftWidth, style.borderRightWidth]];
	const sum = (values: string[]) => values.reduce((total, value) => total + (parseFloat(value) || 0), 0);
	const border = sum(borders);
	const total = size + sum(paddings) + border;
	if (rounded - total < 1) return total;
	// Chrome 里 content-box 的计算样式不含占位的滚动条（Firefox 含）
	return total + rounded - (vertical ? el.clientHeight : el.clientWidth) - border;
};

/**
 * 浏览器布局时取整的最大误差：以 1/64px（Firefox 为 1/60px）为单位，页面缩小到 50% 时翻倍
 */
const LAYOUT_PRECISION = 1 / 32;

/**
 * 要求精确时的容差：只排除计算样式转成数字的误差（保留三位小数）
 */
export const EXACT_PRECISION = 0.001;

/**
 * 两个布局尺寸是否相同；默认只差在浏览器的取整上也算
 * @param a 尺寸
 * @param b 尺寸
 * @param precision 相差多少以内算相同
 * @returns 是否视为相同
 */
export const isSameSize = (a: number, b: number, precision = LAYOUT_PRECISION) => Math.abs(a - b) < precision;

/**
 * 元素受祖先 transform（如 scale）影响的缩放比例：视口中的尺寸与 CSS 尺寸之比
 *
 * 与不取整的布局尺寸相比：按比例换算滚动距离时误差随距离放大。400px 高的容器滚到 2 万像素处，用取整的 offsetHeight 会差出十几像素；
 * 也不能放宽到差不多就算没有缩放，弹层展开动画的末尾缩放很接近 1
 * @param el 目标元素
 * @param axis 按哪个方向的尺寸计算
 * @param rect 已读取的 rect，省去再读一次
 * @returns 缩放比例；尺寸为 0 时为 1
 */
export const getScale = (el: HTMLElement, axis: 'x' | 'y' = 'y', rect = el.getBoundingClientRect()) => {
	const vertical = axis === 'y';
	const rounded = vertical ? el.offsetHeight : el.offsetWidth;
	const size = vertical ? rect.height : rect.width;
	// 恰好是整数：没有缩放，不必读样式
	if (!rounded || !size || size === rounded) return 1;
	const layoutSize = getLayoutSize(el, vertical);
	return isSameSize(size, layoutSize, EXACT_PRECISION) ? 1 : size / layoutSize;
};

/**
 * 滚动容器的可视区：去掉边框与 padding 后的区域（即 position: sticky 的参照区域），坐标相对浏览器视口
 * 祖先存在 transform: scale 时，边框与 padding 按同一比例换算，scale 用于把 CSS px 换算为视口 px
 * @param el 滚动容器或 window
 * @returns 可视区四边与缩放比例
 */
export const getViewportRect = (el: HTMLElement | Window) => {
	if (isWindow(el)) {
		return { top: 0, right: el.innerWidth, bottom: el.innerHeight, left: 0, scale: 1 };
	}
	const rect = el.getBoundingClientRect();
	const scale = getScale(el, 'y', rect);
	const [paddingTop, paddingRight, paddingBottom, paddingLeft] = getPadding(el);
	const top = rect.top + (el.clientTop + paddingTop) * scale;
	const left = rect.left + (el.clientLeft + paddingLeft) * scale;
	return {
		top,
		right: left + (el.clientWidth - paddingLeft - paddingRight) * scale,
		bottom: top + (el.clientHeight - paddingTop - paddingBottom) * scale,
		left,
		scale
	};
};
