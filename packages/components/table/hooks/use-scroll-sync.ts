import { ref, watch, onUpdated } from 'vue';
import type { Ref } from 'vue';
import { rAF } from '@deot/helper-utils';
import type { Store } from '../store';

type Options = {
	tableWrapper: Ref<any>;
	headerWrapper: Ref<any>;
	footerWrapper: Ref<any>;
	// 表体的 Scroller 实例
	bodyScroller: Ref<any>;
	store: Store;
};

/**
 * 横向滚动同步：表头 / 合计行与表体保持一致，并在根节点维护 is-scrolling-* 类名
 * @param options 相关元素与布局
 * @returns 表体滚动、表头与合计行滚动时的处理函数
 */
export const useScrollSync = (options: Options) => {
	const { tableWrapper, headerWrapper, footerWrapper, bodyScroller, store } = options;
	const { layout } = store;
	const scrollPosition = ref('left');

	// 表头 / 合计行由表体同步到的位置
	const synced = new WeakMap<HTMLElement, number>();

	// 同步滚动：sticky 模式只剩一份 DOM，仅需保持 header / footer 横向滚动跟随 body
	const handleScrollX = () => {
		const body = bodyScroller.value?.wrapper;
		if (!body) return;
		const { scrollLeft, offsetWidth, scrollWidth } = body;
		[headerWrapper.value, footerWrapper.value].forEach((el) => {
			if (!el) return;
			el.scrollLeft = scrollLeft;
			// 记实际位置：表体有占位的纵向滚动条时，表头滚不到表体的终点
			synced.set(el, el.scrollLeft);
		});
		// 横向虚拟化：按新的滚动位置更新列窗口，与滚动位置同帧渲染
		layout.updateColumnRange();
		const maxScrollLeftPosition = scrollWidth - offsetWidth - 1;
		if (scrollLeft >= maxScrollLeftPosition) {
			scrollPosition.value = 'right';
		} else if (scrollLeft === 0) {
			scrollPosition.value = 'left';
		} else {
			scrollPosition.value = 'middle';
		}
	};

	/**
	 * 表头 / 合计行没有滚动条，但聚焦、scrollIntoView 会让浏览器滚动它们：表体跟过去。
	 * 由表体同步引起的 scroll 晚一帧才到，那时表体可能已经继续滚动，不能拿来写回
	 * @param e 表头 / 合计行的 scroll 事件
	 */
	const handleSectionScroll = (e: Event) => {
		const el = e.currentTarget as HTMLElement;
		if (!bodyScroller.value || el.scrollLeft === (synced.get(el) || 0)) return;
		// 同步写入并派发 scroll：滚动条、列窗口与另一处在同一帧更新
		bodyScroller.value.scrollTo({ x: el.scrollLeft });
		// 虚拟列表锁定期间不派发
		handleScrollX();
	};

	// 直接修改className（不使用render函数）, 解决临界值设置修改className时的顿挫。
	// 挂到 .vc-table 根节点上，让 header / body / footer 三处的 sticky 阴影都能共用同一个状态。
	const applyScrollingClass = () => {
		const el = tableWrapper.value;
		if (!el) return;
		const className = `is-scrolling-${layout.states.scrollX ? scrollPosition.value : 'none'}`;

		if (el.classList.contains(className)) return;

		el.classList.remove(...['left', 'middle', 'right', 'none'].map(i => `is-scrolling-${i}`));
		el.classList.add(className);
	};

	watch(
		() => [scrollPosition.value, store.states.data.length],
		() => rAF(applyScrollingClass),
		{ immediate: true }
	);

	// 根节点重渲染（如 scrollX / scrollY 变化带来的类名变化）时 Vue 会整体重写 class，须立即补回
	onUpdated(applyScrollingClass);

	return { handleScrollX, handleSectionScroll };
};
