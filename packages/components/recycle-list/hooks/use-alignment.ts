import { onBeforeUnmount } from 'vue';
import type { Store } from '../store';
import type { Viewport } from '../viewport';
import type { DirectionKeys } from './use-direction-keys';

/**
 * 定位到某一项之后重新定位的时长（ms）：覆盖随后几帧内的渲染测量与预估值调整
 */
const ALIGNMENT_HOLD = 500;

/**
 * 向末端滚动时，离末端不超过这个距离（px）就算到了：触摸、平滑滚动不一定停得准，期间末端也可能又远了一点
 */
const END_DISTANCE = 40;

/**
 * 滚轮离开末端时，等待滚动开始的时长（ms）
 */
const WHEEL_PAUSE = 100;

/**
 * 定位之后保持：行的数量与尺寸、前后内容、视口尺寸变化时重新定位，滚动到别处就放弃
 * 	- 定位到某一项（scrollToIndex）：定位时它与之前的行可能还是估计尺寸，随后渲染出来逐个校正；按首个可见项补偿时，
 * 	  两者之间的行变高变矮会把它推离定位的位置（如居中的已选项偏到一边）。只保持一小段时间
 * 	- 贴在末端（inverted）：最新的一项在末端，停在那里就一直跟随，直到滚动到别处；回到末端时恢复
 * @param options ~
 * @param options.store 数据中枢
 * @param options.viewport 滚动源
 * @param options.keys 主轴相关的属性名
 * @param options.onAlign 重新定位之后：滚动事件要到下一帧才派发，在这里先刷新可见范围
 * @returns 定位的保持、放弃与重新执行
 */
export const useAlignment = (options: { store: Store; viewport: Viewport; keys: DirectionKeys; onAlign: () => void }) => {
	const { store, viewport, keys, onAlign } = options;

	let current: (() => unknown) | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let isPaused = false;
	// 上一次的滚动位置，据此判断滚动方向；贴住末端时也要记：写入的位置与用户随后的滚动可能合并成一次滚动事件
	let lastOffset = 0;

	const release = () => {
		current = null;
		isPaused = false;
		clearTimeout(timer);
	};

	/**
	 * 保持对某一项的定位
	 * @param align 重新定位
	 */
	const hold = (align: () => unknown) => {
		release();
		current = align;
		timer = setTimeout(release, ALIGNMENT_HOLD);
	};

	// 列表末端贴住视口末端时的滚动位置；没有内容、列表隐藏时为 undefined
	const getEndOffset = () => {
		const { clientSize, listEnd } = viewport;
		if (!clientSize || listEnd === undefined || store.states.contentMaxSize <= 0) return;
		return Math.max(0, listEnd - clientSize);
	};

	const alignToEnd = () => {
		const end = getEndOffset();
		if (end === undefined) return;
		viewport.scrollTo(end);
		lastOffset = end;
	};

	/**
	 * inverted：贴住末端，内容变化后跟随；只登记，不写滚动位置
	 */
	const pin = () => {
		if (!store.props.inverted) return;
		release();
		current = alignToEnd;
	};

	const isPinned = () => current === alignToEnd;

	/**
	 * 停在末端时贴住
	 * @param distance 离末端不超过多少算停在末端；默认的 1px 兼容小数取整
	 */
	const pinIfAtEnd = (distance = 1) => {
		const end = store.props.inverted ? getEndOffset() : undefined;
		if (end === undefined) return;
		const { offset, external, maxOffset } = viewport;
		// 外部滚动源里越过列表末端、停在后置内容上的不算；回弹时位置会短暂越过边界
		const isBeyond = external && Math.min(offset, maxOffset) - end > 1;
		!isBeyond && end - offset <= distance && pin();
	};

	/**
	 * 按保持的定位重新定位；在内容渲染完之后调用（终点取自 DOM）
	 */
	const realign = () => {
		if (!current || isPaused) return;
		viewport.invalidate();
		current();
		onAlign();
	};

	// 贴住末端时才重新定位
	const realignEnd = () => {
		isPinned() && realign();
	};

	/**
	 * 滚动事件：滚动到别处就放弃，滚到末端则贴住
	 */
	const track = () => {
		if (!current && !store.props.inverted) return;
		const { offset } = viewport;
		const isForward = offset > lastOffset;
		lastOffset = offset;
		// 还没有内容（只有骨架）、列表隐藏时，滚动的不是它
		if (viewport.isWritten || (isPinned() && (!store.nodes.real.size || getEndOffset() === undefined))) return;
		release();
		pinIfAtEnd(isForward ? END_DISTANCE : 1);
	};

	/**
	 * 滚轮要离开末端、滚动还没开始：此时写入滚动位置会打断它（Firefox 的平滑滚动），内容不断增加时这一下就白滚了。
	 * 先不重新定位，由随后的滚动事件决定是否放弃；没有滚动起来再补上
	 * @param e 滚轮事件
	 */
	const handleWheel = (e: WheelEvent) => {
		if (!isPinned() || e[keys.axis === 'y' ? 'deltaY' : 'deltaX'] >= 0) return;
		isPaused = true;
		clearTimeout(timer);
		timer = setTimeout(() => {
			isPaused = false;
			realignEnd();
		}, WHEEL_PAUSE);
	};

	onBeforeUnmount(release);

	return {
		hold,
		release,
		pin,
		isPinned,
		pinIfAtEnd,
		// 是否有保持的定位
		isHeld: () => !!current,
		realign,
		realignEnd,
		track,
		handleWheel
	};
};
