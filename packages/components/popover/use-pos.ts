import { VcError } from '../vc/index';
import type { PopoverRect } from './types';
import { getPadding } from '../scroller/utils';

const EXTRA_DISTANCE = 4; // 额外的距离
export const VIEWPORT_GAP = 8; // 与视口边缘的留白
const ARROW_INSET = 14; // 箭头中心距弹层边缘的最小距离（避开圆角）
const ARROW_OFFSET = 20.5; // 角落方向箭头中心距对齐边的距离

// 可视边界（视口坐标）
type Boundary = { top: number; right: number; bottom: number; left: number };
type ArrowSide = keyof Boundary;

/**
 * 可见的视口，不含滚动条：布局视口与可视区（visualViewport）的交集
 * 	- 移动端软键盘弹出、双指缩放时布局视口不变，只有可视区变小或移动；按它计算，弹层的翻转与限高才对得上看得见的区域
 * 	- 可视区的位置用 pageTop - scrollY（与 getBoundingClientRect 同一原点），不用 offsetTop：iOS 上软键盘弹出后可视区下移时，
 * 	  元素坐标已经以可视区为原点，再加 offsetTop 会算到键盘下面；其它浏览器两者相等
 * 	- 没有 visualViewport 或两者一致（桌面端）时即布局视口
 * @param inset 四周内缩的距离
 * @returns 视口坐标的四边
 */
export const getViewport = (inset = 0): Boundary => {
	const { clientWidth, clientHeight } = document.documentElement;
	const viewport = typeof window !== 'undefined' ? window.visualViewport : null;
	let top = 0;
	let left = 0;
	let right = clientWidth || window.innerWidth;
	let bottom = clientHeight || window.innerHeight;
	if (viewport && viewport.width && viewport.height) {
		const y = viewport.pageTop - window.scrollY;
		const x = viewport.pageLeft - window.scrollX;
		top = Math.max(top, y);
		left = Math.max(left, x);
		right = Math.min(right, x + viewport.width);
		bottom = Math.min(bottom, y + viewport.height);
	}
	return { top: top + inset, left: left + inset, right: right - inset, bottom: bottom - inset };
};

// 内容区的最大宽高：实际方向所在一侧的可用空间（四周留白），扣除弹层自身的 padding（有箭头时朝向触发节点一侧留出的空间）
const getMaxSize = (placement: string, triggerRect: DOMRect, padding: { x: number; y: number }) => {
	const viewport = getViewport();
	const width = viewport.right - viewport.left;
	const height = viewport.bottom - viewport.top;
	const distance = EXTRA_DISTANCE + VIEWPORT_GAP;
	const sizes: Record<string, [number, number]> = {
		top: [width - VIEWPORT_GAP * 2, triggerRect.top - viewport.top - distance],
		bottom: [width - VIEWPORT_GAP * 2, viewport.bottom - triggerRect.bottom - distance],
		left: [triggerRect.left - viewport.left - distance, height - VIEWPORT_GAP * 2],
		right: [viewport.right - triggerRect.right - distance, height - VIEWPORT_GAP * 2]
	};
	const [w, h] = sizes[placement.split('-')[0]] || sizes.bottom;
	return { maxWidth: Math.max(w - padding.x, 0), maxHeight: Math.max(h - padding.y, 0) };
};

/**
 * 判断实际方向，并按该方向所在一侧的可用空间限制容器尺寸，达到上限时内容区（Scroller）滚动，header / footer 不滚动
 * 	- 方向只在同一轴上翻转（上下 / 左右）：已达到上限时先去掉主轴上限，按内容的实际尺寸判断方向（如图片加载后变高需翻转）并恢复内容区的滚动位置；
 * 	  未达到上限时当前尺寸即实际尺寸，上限不变时不写样式
 * 	- 在计算位置前调用：位置依赖弹层尺寸，同一次计算内即可生效
 * 	- 直接写入节点样式：上限随滚动变化，避免每帧重新渲染弹层内容
 * 	- 未达到上限时保持 overflow 可见，不裁剪内容中 portal=false 的嵌套弹层
 * @param container 容器（.vc-popover-wrapper__container）
 * @param options ~
 * @param options.scroller 内容区（.vc-popover-wrapper__content，Scroller 的根节点）；scrollable=false 时没有，只限制容器尺寸
 * @param options.el 弹层节点
 * @param options.placement 首选方向
 * @param options.triggerRect 触发节点的矩形（视口坐标）
 * @param options.fit 按当前尺寸判断实际方向
 * @returns placement：实际方向；reached：容器是否达到上限
 */
export const fitMaxSize = (container: HTMLElement, { scroller, el, placement, triggerRect, fit }) => {
	const { style } = container;
	const { scrollTop, scrollLeft } = scroller || {};
	const getReached = () => container.offsetWidth >= (parseFloat(style.maxWidth) || Infinity) - 1
		|| container.offsetHeight >= (parseFloat(style.maxHeight) || Infinity) - 1;
	const wasReached = getReached();
	if (wasReached) {
		/^(top|bottom)/.test(placement) ? (style.maxHeight = '') : (style.maxWidth = '');
	}

	const result: string = fit();
	const [top, right, bottom, left] = getPadding(el);
	const { maxWidth, maxHeight } = getMaxSize(result, triggerRect, { x: left + right, y: top + bottom });
	const width = `${maxWidth}px`;
	const height = `${maxHeight}px`;
	const isOverflowing = scroller?.style.overflow === 'auto';
	if (!wasReached && !isOverflowing && style.maxWidth === width && style.maxHeight === height) {
		return { placement: result, reached: false };
	}

	style.maxWidth = width;
	style.maxHeight = height;
	const reached = getReached();
	if (scroller) {
		scroller.style.overflow = reached ? 'auto' : '';
		if (wasReached) {
			scroller.scrollTop = scrollTop;
			scroller.scrollLeft = scrollLeft;
		}
	}
	return { placement: result, reached };
};

/**
 * 箭头样式：中心距 side 一边 distance，并限制在弹层内（避开圆角）；写入的是箭头中心的位置，样式的负外边距把箭头移到以它为中心
 * @param side 计算距离的一边
 * @param distance 箭头中心距该边的距离
 * @param size 弹层在箭头移动方向上的尺寸
 * @returns 箭头样式
 */
const getArrowStyle = (side: ArrowSide, distance: number, size: number) => {
	const value = `${Math.min(Math.max(distance, ARROW_INSET), size - ARROW_INSET)}px`;
	switch (side) {
		case 'left':
			return { left: value, right: 'auto' };
		case 'right':
			return { left: 'auto', right: value };
		case 'top':
			return { top: value, bottom: 'auto' };
		default:
			return { top: 'auto', bottom: value };
	}
};

// 是否支持独立的 translate 属性（不影响过渡动画使用的 transform）
const canTranslate = () => typeof CSS !== 'undefined' && !!CSS.supports?.('translate', '0 -100%');

const intersect = (a: Boundary, b: Boundary): Boundary => ({
	top: Math.max(a.top, b.top),
	right: Math.min(a.right, b.right),
	bottom: Math.min(a.bottom, b.bottom),
	left: Math.max(a.left, b.left)
});

// 滚动容器的可视区：padding box（overflow 在此裁剪）
const getPaddingBox = (el: HTMLElement): Boundary => {
	const rect = el.getBoundingClientRect();
	const top = rect.top + el.clientTop;
	const left = rect.left + el.clientLeft;
	return { top, right: left + el.clientWidth, bottom: top + el.clientHeight, left };
};

// 是否裁剪内容：弹层的内容区未达到上限时 overflow 为 visible（见 fitMaxSize），此时内嵌的弹层可以伸到它外面
const isClipping = (el: HTMLElement) => getComputedStyle(el).overflow !== 'visible';

/**
 * 触发节点所在滚动容器的裁剪；overflow 随内容多少变化，每次计算时判断，不裁剪的不算
 * @param scrollers 触发节点所在的滚动容器（由内到外）
 * @param triggerRect 触发节点的矩形（视口坐标）
 * @returns
 * 	- hidden：触发节点完全滚出容器可视区
 * 	- viewport：视口扣掉留白与间隙，与 fitMaxSize 的上限同一口径（放得下即不会被限制）
 * 	- boundary：翻转判断的边界（viewport 与容器可视区的交集）
 */
export const getClip = (scrollers: HTMLElement[], triggerRect: DOMRect) => {
	const viewport = getViewport(VIEWPORT_GAP + EXTRA_DISTANCE);
	const clippers = scrollers.filter(isClipping);
	if (!clippers.length) return { hidden: false, viewport, boundary: viewport };

	const clip = clippers.map(getPaddingBox).reduce(intersect);
	const hidden = triggerRect.bottom <= clip.top
		|| triggerRect.top >= clip.bottom
		|| triggerRect.right <= clip.left
		|| triggerRect.left >= clip.right;
	return { hidden, viewport, boundary: intersect(viewport, clip) };
};

/**
 * 弹层的挂载位置，决定定位的坐标系
 * 	- body：页面坐标（默认）
 * 	- inline：触发器根节点内（Popover 的 portal=false），以触发器为原点
 * 	- container：其它容器（Popover 的 to、Popover.open 的 element），以容器为原点，容器应包含触发器
 * @param el 弹层节点
 * @param root 触发器根节点
 * @returns ~
 */
export const getMount = (el: HTMLElement, root: Element) => {
	const parent = el.parentElement;
	return !parent || parent === document.body ? 'body' : parent === root ? 'inline' : 'container';
};

export default () => {
	// inline、container：绝对定位以父节点边框的内侧为原点，父节点的边框要扣掉
	const getRect = ({ mount, triggerEl, el, hidden }) => {
		let rect: PopoverRect;
		if (mount === 'container') {
			const elRect = triggerEl.getBoundingClientRect();
			const parentRect = el.parentElement.getBoundingClientRect();
			const y = elRect.y - parentRect.y - el.parentElement.clientTop;
			const x = elRect.x - parentRect.x - el.parentElement.clientLeft;

			// 触发节点在容器内滚出时坐标可以为负，不算配置错误
			if ((x < 0 || y < 0) && !hidden && !el.parentElement.contains(triggerEl)) {
				throw new VcError('popover', '浮层的挂载容器应包含触发器');
			}
			rect = {
				y,
				x,
				height: elRect.height,
				width: elRect.width
			};
		} else if (mount === 'inline') {
			rect = {
				y: -triggerEl.clientTop,
				x: -triggerEl.clientLeft,
				height: triggerEl.offsetHeight,
				width: triggerEl.offsetWidth
			};
		} else {
			rect = triggerEl.getBoundingClientRect(); // 基于body（页面坐标，横纵都加上滚动距离）
			rect.y = (document?.scrollingElement?.scrollTop || 0) + rect.y;
			rect.x = (document?.scrollingElement?.scrollLeft || 0) + rect.x;
		}

		return rect || {};
	};

	const getYAssistFitPos = ({ direction, popupRect, placement, bottomDistance, bottomSurplus, topSurplus, el, boundary }) => {
		// Y轴辅助方向上的自适应
		if (direction.length === 1) {
			if (popupRect.top - boundary.top + popupRect.height / 2 < el.offsetHeight / 2) {
				placement = `${placement}-top`;
			} else if (bottomDistance < el.offsetHeight / 2) {
				placement = `${placement}-bottom`;
			}
		} else if (direction[1] === 'top' && bottomSurplus < 0 && bottomSurplus < topSurplus) {
			placement = placement.replace('top', 'bottom');
		} else if (direction[1] === 'bottom' && topSurplus < 0 && topSurplus < bottomSurplus) {
			placement = placement.replace('bottom', 'top');
		}
		return placement;
	};

	const getXAssistFitPos = ({ direction, popupRect, placement, rightDistance, leftSurplus, rightSurplus, el, boundary }) => {
		// X轴辅助方向上的自适应
		if (direction.length === 1) {
			if (popupRect.left - boundary.left + popupRect.width / 2 < el.offsetWidth / 2) {
				placement = `${placement}-left`;
			} else if (rightDistance - popupRect.width / 2 < el.offsetWidth / 2) {
				placement = `${placement}-right`;
			}
		} else if (direction[1] === 'left' && rightSurplus < 0 && rightSurplus < leftSurplus) {
			placement = placement.replace('left', 'right');
		} else if (direction[1] === 'right' && leftSurplus < 0 && leftSurplus < rightSurplus) {
			placement = placement.replace('right', 'left');
		}
		return placement;
	};

	/**
	 * 空间不足时调整方向
	 * @param options ~
	 * @param options.placement 首选方向
	 * @param options.triggerEl 触发节点
	 * @param options.el 弹层节点
	 * @param options.boundary 可视边界（视口坐标），见 getClip
	 * @returns 实际方向
	 */
	const getFitPos = ({ placement, triggerEl, el, boundary }) => {
		const popupRect = triggerEl.getBoundingClientRect();

		let remanentW: number;
		let remanentH: number;

		const direction = placement.split('-');
		const rightDistance = boundary.right - popupRect.left; // 触发节点左侧距离边界右侧的距离
		const leftDistance = popupRect.right - boundary.left; // 触发节点右侧距离边界左侧的距离
		const rightSurplus = rightDistance - el.offsetWidth; // 右侧剩余的距离
		const leftSurplus = leftDistance - el.offsetWidth; // 左侧剩余的距离

		const bottomDistance = boundary.bottom - popupRect.top; // 触发节点顶部距离边界底部的距离
		const topDistance = popupRect.bottom - boundary.top; // 触发节点底部距离边界顶部的距离
		const bottomSurplus = bottomDistance - el.offsetHeight;
		const topSurplus = topDistance - el.offsetHeight;

		switch (direction[0]) {
			case 'left':
				if (popupRect.x - boundary.left - el.offsetWidth < 0 && leftSurplus < rightSurplus) {
					placement = placement.replace('left', 'right');
				}
				placement = getYAssistFitPos({
					direction, popupRect, placement, bottomDistance, bottomSurplus, topSurplus, el, boundary
				});
				break;
			case 'right':
				remanentW = boundary.right - popupRect.x - popupRect.width - el.offsetWidth;
				if (remanentW < 0 && rightSurplus < leftSurplus) {
					placement = placement.replace('right', 'left');
				}
				placement = getYAssistFitPos({
					direction, popupRect, placement, bottomDistance, bottomSurplus, topSurplus, el, boundary
				});
				break;
			case 'top':
				// 主轴方向的自适应
				if (popupRect.y - boundary.top - el.offsetHeight < 0 && topSurplus < bottomSurplus) {
					placement = placement.replace('top', 'bottom');
				}
				placement = getXAssistFitPos({
					direction, popupRect, placement, rightDistance, leftSurplus, rightSurplus, el, boundary
				});
				break;
			case 'bottom':
				remanentH = boundary.bottom - popupRect.y - popupRect.height - el.offsetHeight;
				// 主轴方向的自适应
				if (remanentH < 0 && bottomSurplus < topSurplus) {
					placement = placement.replace('bottom', 'top');
				}
				placement = getXAssistFitPos({
					direction, popupRect, placement, rightDistance, leftSurplus, rightSurplus, el, boundary
				});
				break;
			default:
				break;
		}

		return placement;
	};
	/**
	 * 弹层位置与箭头样式
	 * @param options ~
	 * @param options.rect 触发节点的矩形（弹层坐标系），见 getRect
	 * @param options.placement 实际方向
	 * @param options.el 弹层节点
	 * @param options.keep 交叉轴上保持的一边相对触发节点的位置（上次返回的 edge）：传入时保持在此处（只在超出视口时修正），
	 * 	并补足尺寸使弹层仍伸到按方向算出的位置的另一边，用于指针在弹层内时内容不平移，也不脱离对齐的位置
	 * @param options.keepEnd 上下方向保持末尾边（Popover 的 keepEdge 为 end，如 Cascader 向左展开），否则保持起始边；左右方向的内容从上往下排，总是保持上缘
	 * @returns wrapperStyle / arrowStyle；edge：本次保持的一边相对触发节点的位置；fill：交叉轴上需补足的尺寸；
	 * 	vertical：交叉轴为横向（补足宽度）；held：位置或尺寸与按方向算出的不同（释放时需重新计算）
	 */
	const getPopupStyle = ({ rect, placement, el, keep = void 0 as number | undefined, keepEnd = false }) => {
		let wrapperStyle: any;
		let arrowStyle: any;
		// top / left 方向以靠近触发节点的一边定位，再用 translate 移开自身尺寸：内容长高 / 变宽时朝远离触发节点的方向伸展
		// 不支持 translate 时按原方式（减去自身尺寸）定位
		const hasTranslate = canTranslate();
		const above = hasTranslate
			? { top: `${rect.y - EXTRA_DISTANCE}px`, translate: '0 -100%' }
			: { top: `${rect.y - el.offsetHeight - EXTRA_DISTANCE}px` };
		const before = hasTranslate
			? { left: `${rect.x - EXTRA_DISTANCE}px`, translate: '-100% 0' }
			: { left: `${rect.x - el.offsetWidth - EXTRA_DISTANCE}px` };

		switch (placement) {
			case 'bottom':
				wrapperStyle = {
					top: `${rect.y + rect.height + EXTRA_DISTANCE}px`,
					left: `${rect.x + (rect.width - el.offsetWidth) / 2}px`,
					transformOrigin: `${el.offsetWidth / 2}px 0px`
				};
				break;
			case 'bottom-left':
				wrapperStyle = {
					top: `${rect.y + rect.height + EXTRA_DISTANCE}px`,
					left: `${rect.x}px`,
					transformOrigin: `16px 0px`
				};
				break;
			case 'bottom-right':
				wrapperStyle = {
					top: `${rect.y + rect.height + EXTRA_DISTANCE}px`,
					left: `${rect.x + rect.width - el.offsetWidth}px`,
					transformOrigin: `${el.offsetWidth - 16}px 0px`
				};
				break;
			case 'top':
				wrapperStyle = {
					...above,
					left: `${rect.x + (rect.width - el.offsetWidth) / 2}px`,
					transformOrigin: `${el.offsetWidth / 2}px 100%`
				};
				break;
			case 'top-left':
				wrapperStyle = {
					...above,
					left: `${rect.x}px`,
					transformOrigin: `16px 100%`
				};
				break;
			case 'top-right':
				wrapperStyle = {
					...above,
					left: `${rect.x + rect.width - el.offsetWidth}px`,
					transformOrigin: `${el.offsetWidth - 16}px 100%`
				};
				break;
			case 'right':
				wrapperStyle = {
					top: `${rect.y + (rect.height - el.offsetHeight) / 2}px`,
					left: `${rect.x + rect.width + EXTRA_DISTANCE}px`,
					transformOrigin: `0px ${el.offsetHeight / 2}px`
				};
				break;
			case 'right-top':
				wrapperStyle = {
					top: `${rect.y}px`,
					left: `${rect.x + rect.width + EXTRA_DISTANCE}px`,
					transformOrigin: `0px 12px`
				};
				break;
			case 'right-bottom':
				wrapperStyle = {
					top: `${rect.y + rect.height - el.offsetHeight}px`,
					left: `${rect.x + rect.width + EXTRA_DISTANCE}px`,
					transformOrigin: `0px ${el.offsetHeight - 12}px`
				};
				break;
			case 'left':
				wrapperStyle = {
					top: `${rect.y + (rect.height - el.offsetHeight) / 2}px`,
					...before,
					transformOrigin: `100% ${el.offsetHeight / 2}px`
				};
				break;
			case 'left-top':
				wrapperStyle = {
					top: `${rect.y}px`,
					...before,
					transformOrigin: `100% 12px`
				};
				break;
			case 'left-bottom':
				wrapperStyle = {
					top: `${rect.y + rect.height - el.offsetHeight}px`,
					...before,
					transformOrigin: `100% ${el.offsetHeight - 12}px`
				};
				break;
			default:
				break;
		}

		if (!wrapperStyle) return { wrapperStyle, arrowStyle, edge: void 0, fill: 0, vertical: false, held: false };

		const vertical = /^(top|bottom)/.test(placement);
		const size = vertical ? el.offsetWidth : el.offsetHeight;
		// 角落方向：上下方向距对齐边 ARROW_OFFSET（触发节点较窄时指向其中心），左右方向指向触发节点中心
		const [, align] = placement.split('-');
		if (align) {
			arrowStyle = getArrowStyle(align as ArrowSide, vertical ? Math.min(ARROW_OFFSET, rect.width / 2) : rect.height / 2, size);
		}

		// 交叉轴限制在视口内（四周留白，如 Cascader 展开、内容变宽后）：上下方向修正 left，左右方向修正 top
		// 传入 keep 时保持的一边从保持的位置开始修正，另一边伸到按方向算出的位置；位置或尺寸与按方向算出的不同时，箭头改为指向触发节点中心
		const key = vertical ? 'left' : 'top';
		const start = vertical ? rect.x : rect.y;
		const isEnd = vertical && keepEnd;
		const container = el.parentElement;
		// 弹层坐标系原点的视口坐标：挂 body 时为页面滚动的反向，否则为挂载容器的位置
		const origin = !container || container === document.body
			? -((vertical ? document.scrollingElement?.scrollLeft : document.scrollingElement?.scrollTop) || 0)
			: container.getBoundingClientRect()[key];
		const viewport = getViewport(VIEWPORT_GAP);
		const value = parseFloat(wrapperStyle[key]);
		const min = viewport[key] - origin;
		const max = viewport[vertical ? 'right' : 'bottom'] - size - origin;
		const clamp = (v: number) => Math.max(min, Math.min(v, max));
		// 按方向算出的位置；保持时的位置（起始边）
		const fixed = clamp(value);
		const kept = keep === undefined ? fixed : clamp(isEnd ? start + keep - size : start + keep);
		// 保持起始边时向后补足，保持末尾边时向前补足
		const fill = Math.max(isEnd ? kept - fixed : fixed - kept, 0);
		const position = isEnd ? kept - fill : kept;
		if (position !== value || fill) {
			wrapperStyle[key] = `${position}px`;
			const triggerCenter = vertical ? rect.x + rect.width / 2 : rect.y + rect.height / 2;
			arrowStyle = getArrowStyle(key, triggerCenter - position, size + fill);
		}

		return {
			wrapperStyle,
			arrowStyle,
			edge: (isEnd ? position + size + fill : position) - start,
			fill,
			vertical,
			held: position !== fixed || !!fill
		};
	};

	return {
		getYAssistFitPos,
		getXAssistFitPos,
		getPopupStyle,
		getFitPos,
		getRect
	};
};
