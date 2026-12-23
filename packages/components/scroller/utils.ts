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
 * 元素受祖先 transform（如 scale）影响的缩放比例：视口中的尺寸与 CSS 尺寸之比
 * @param el 目标元素
 * @param axis 按哪个方向的尺寸计算
 * @param rect 已读取的 rect，省去再读一次
 * @returns 缩放比例；尺寸为 0 时为 1
 */
export const getScale = (el: HTMLElement, axis: 'x' | 'y' = 'y', rect = el.getBoundingClientRect()) => {
	const size = axis === 'y' ? el.offsetHeight : el.offsetWidth;
	return (size && (axis === 'y' ? rect.height : rect.width) / size) || 1;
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
