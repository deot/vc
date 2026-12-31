import { onBeforeMount, onBeforeUnmount } from 'vue';
import type { ScrollLeaf, ScrollPosition, Store } from '../store';
import type { Viewport } from '../viewport';

/**
 * 共用 store 的列表之间的滚动联动
 *
 * 谁在滚动，谁就是活动列表（store.scroll.currentLeaf）：由它处理加载与可见范围，并把位置同步给其余列表。
 * 只看滚动本身，不看指针或触摸落在哪个列表上：键盘、页内查找、代码滚动、指针在列表之外时外部容器的滚动同样有效
 * @param options ~
 * @param options.store 数据中枢
 * @param options.viewport 滚动源
 * @param options.scrollTo 写入滚动位置（两个轴）
 * @returns activate 成为活动列表；isFollowing 滚动事件是否由同步引起
 */
export const useScrollLeaf = (options: {
	store: Store;
	viewport: Viewport;
	scrollTo: (position: ScrollPosition) => void;
}) => {
	const { store: { scroll }, viewport, scrollTo } = options;

	// 正在写入同步过来的位置：Scroller 会同步通知，此时两个轴可能只写了一个
	let isSyncing = false;

	const leaf: ScrollLeaf = {
		sync: (position) => {
			isSyncing = true;
			scrollTo(position);
			isSyncing = false;
			viewport.markWritten();
		}
	};

	const activate = () => {
		scroll.currentLeaf = leaf;
	};

	/**
	 * 不是活动列表，且停在程序写入的位置（活动列表同步过来的、布局变化时补偿的）：滚动事件由写入引起，不处理。
	 * 停在别的位置说明它自己被滚动了，由它接手
	 * @returns 是否在跟随活动列表
	 */
	const isFollowing = () => scroll.currentLeaf !== leaf && (isSyncing || viewport.isWritten);

	onBeforeMount(() => scroll.add(leaf));
	onBeforeUnmount(() => scroll.remove(leaf));

	return { activate, isFollowing };
};
