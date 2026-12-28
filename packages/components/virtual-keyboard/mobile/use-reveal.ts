import { onBeforeUnmount } from 'vue';
import type { Ref } from 'vue';
import { getScroller } from '@deot/helper-dom';
import { getScale, getScrollingElement, isWindow, SCROLLER_REG } from '../../scroller/utils';

// 输入框与键盘之间留出的距离（px）
const GAP = 12;

/**
 * 输入框（或点开键盘的元素）被键盘挡住时滚动到键盘上方
 * 	- 由内到外滚动所在的滚动容器，直到露出
 * 	- 已经滚到底仍被挡住时，给最内层的滚动容器临时加下内边距，收起时还原
 * @param wrapper 键盘的定位元素：不参与动画，位置即键盘弹出后的位置
 * @returns ~
 */
export const useReveal = (wrapper: Ref<HTMLElement | undefined>) => {
	let restore: (() => void) | undefined;

	const reset = () => {
		restore?.();
		restore = undefined;
	};

	const getScrollers = (el: Element) => {
		const list: HTMLElement[] = [];
		let node: Node | null = el.parentNode;
		while (node) {
			const scroller = getScroller(node as HTMLElement, { direction: 'y', className: SCROLLER_REG }) as HTMLElement | Window | null;
			if (!scroller) break;
			if (isWindow(scroller)) {
				list.push(getScrollingElement(scroller));
				break;
			}
			list.push(scroller);
			node = scroller.parentNode;
		}
		return list;
	};

	const reveal = (el: Element) => {
		if (!wrapper.value) return;
		const limit = wrapper.value.getBoundingClientRect().top - GAP;
		const getOverlap = () => el.getBoundingClientRect().bottom - limit;
		if (getOverlap() <= 0) return;

		const scrollers = getScrollers(el);
		const scroll = (scroller: HTMLElement) => {
			const { scrollHeight, clientHeight, scrollTop } = scroller;
			// 不超过还能滚动的距离：iOS Safari 会先滚过底部再弹回，固定定位的键盘也随之偏移，量出来像是已经露出
			const top = Math.min(Math.ceil(getOverlap() / getScale(scroller)), scrollHeight - clientHeight - scrollTop);
			// 立即到位：页面设了平滑滚动时，后面量到的才是滚动后的位置；jsdom 没有 scrollBy
			top > 0 && scroller.scrollBy?.({ top, behavior: 'instant' });
		};
		scrollers.forEach(scroll);

		const overlap = getOverlap();
		if (overlap <= 0 || !scrollers.length) return;
		const [scroller] = scrollers;
		const box = scroller === getScrollingElement(window) ? document.body : scroller;
		let padding = parseFloat(getComputedStyle(box).paddingBottom) || 0;
		if (!restore) {
			const original = box.style.paddingBottom;
			restore = () => (box.style.paddingBottom = original);
		}
		const extend = (distance: number) => {
			padding += distance;
			box.style.paddingBottom = `${padding}px`;
		};
		const distance = Math.ceil(overlap / getScale(scroller));
		extend(distance);
		// 内容不足一屏时，先填上的是底部的空白，没有变成可滚动的距离：补上差的部分
		const lack = distance - (scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop);
		lack > 0 && extend(lack);
		scroll(scroller);
	};

	onBeforeUnmount(reset);

	return { reveal, reset };
};
