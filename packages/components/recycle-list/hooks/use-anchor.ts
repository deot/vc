import { nextTick, onBeforeMount, onBeforeUnmount, toRaw } from 'vue';
import type { RecycleListItemNodeRaw, Store } from '../store';
import type { Viewport } from '../viewport';
import type { useAlignment } from './use-alignment';
import type { useSticky } from './use-sticky';

/**
 * 浏览器写入滚动位置时会取整，行的位置则带小数（如内容的起点不是整数）：
 * 露出、裁掉不到 1px 的行只是取整的误差，按看不见、完整可见处理
 */
const ROUNDING_DISTANCE = 1;

/**
 * 重排前后画面保持不动：重排之前记下看得见的一行，重排之后按它的位移补偿滚动
 *
 * 所有重排都经 store.relayout 走到这里，调用方不必各自补偿；共用 store 的各个列表各补各的。
 * inverted 的首部（加载状态、header 插槽）在内容之前，它变高变矮时同样补偿：随重排一起变的并在一次里，单独变的见 syncHead
 * @param options ~
 * @param options.store 数据中枢
 * @param options.viewport 滚动源
 * @param options.alignment 定位之后的保持
 * @param options.trackPinned 重排前后让正吸顶的标题留在原处，见 useSticky
 * @param options.onShift 刷新可见范围；补偿之前、之后各一次
 * @returns 平移滚动位置、首部变化时的补偿，与还没有补的位移
 */
export const useAnchor = (options: {
	store: Store;
	viewport: Viewport;
	alignment: ReturnType<typeof useAlignment>;
	trackPinned: ReturnType<typeof useSticky>['trackPinned'];
	onShift: () => void;
}) => {
	const { store, viewport, alignment, trackPinned, onShift } = options;
	const { layout, nodes } = store;

	// 重排之后、DOM 更新之前，滚动位置还差多少没有补；base 为重排时的滚动位置（精确值，见 getOffset）
	let pending: { base: number; delta: number } | null = null;

	/**
	 * 滚动位置写入后会被取整：记下差了多少，停在这个位置期间，连续的小平移（如前置内容的展开动画）不会越积越偏，
	 * 来回的亚像素抖动相互抵消，不写滚动位置
	 */
	let rounded = { offset: 0, rest: 0 };
	// 滚动位置的精确值：期间滚动到了别处时就是读到的值
	const getOffset = () => {
		const { offset } = viewport;
		return offset + (offset === rounded.offset ? rounded.rest : 0);
	};
	const moveTo = (target: number) => {
		const delta = target - viewport.offset;
		Math.abs(delta) >= ROUNDING_DISTANCE && viewport.shift(delta);
		// 写入被夹到边界时差值会很大，不再累计
		const { offset } = viewport;
		rounded = { offset, rest: Math.abs(target - offset) < ROUNDING_DISTANCE ? target - offset : 0 };
	};

	/**
	 * 平移滚动位置；还有没补的位移时并在一起，DOM 更新之后一次写入
	 * @param delta 平移量
	 */
	const shift = (delta: number) => {
		pending ? (pending.delta += delta) : moveTo(getOffset() + delta);
	};

	// 内容之前的首部的尺寸；还没有量过时为 undefined
	let headSize: number | undefined;
	/**
	 * 量一次 inverted 的首部
	 * @returns 与上一次相比变了多少
	 */
	const measureHead = () => {
		if (!store.props.inverted) return 0;
		viewport.invalidate();
		// 列表隐藏时量不到
		if (!viewport.state() || !viewport.fillSize) return 0;
		const size = viewport.headSize;
		const delta = size - (headSize ?? size);
		headSize = size;
		return delta;
	};

	/**
	 * inverted 的首部变高变矮（加载中 → 没有更多）：内容整体被推走，滚动位置随之平移
	 */
	const syncHead = () => {
		const delta = measureHead();
		if (!delta || alignment.isHeld()) return;
		shift(delta);
		onShift();
	};

	const flush = () => {
		if (!pending) return;
		shift(measureHead());
		const { base, delta } = pending;
		pending = null;
		const { offset } = viewport;
		// 内容变短时浏览器会先把位置收回到末端；除此之外位置变了，就是期间滚动到了别处，以它为准
		const isClamped = offset < base && viewport.isAtEnd;
		const isMoved = Math.abs(offset - base) >= ROUNDING_DISTANCE && !isClamped;
		if (!alignment.isHeld() && !isMoved) {
			// 不需要写入时也记下：浏览器收回位置引起的滚动事件，不算用户滚动
			viewport.shift(0);
			moveTo(base + delta);
		}
		onShift();
	};

	/**
	 * 重排之前记下锚点
	 * 	- change（增删行）：压在视口起点的行，它之后插入的行（如展开这一行）才会露出来；它被删掉时以后面第一个还在的行为准；
	 * 	  由别的行代替时，正吸顶的标题仍留在原处（如点它收起这一组，后面的组接上来）
	 * 	- resize（只是尺寸变了）：完整可见的第一行，压在起点的行自己变高时下面的行不动；一行比视口还高时仍以它为准
	 * 	- inverted 从末端往起点增长，两种原因都以视口末端的行为准：上方插入、变高的行都往起点一侧撑开，停在顶部也一样；
	 * 	  这一行压在视口末端时对齐它的起点，它自己变高（如正在逐字输出）往末端一侧撑开
	 * @param type 重排的原因
	 * @returns 重排之后调用，补偿滚动
	 */
	const capture = (type: 'change' | 'resize') => {
		const isResize = type === 'resize';
		const isReversed = !!store.props.inverted;
		syncHead();
		// 刚定位过、停在末端：只是尺寸变了就重新定位；换了数据时由内容的尺寸回调处理，调用方可能随即滚动到别处
		if (alignment.isHeld()) return () => void (isResize && nextTick(alignment.realign));

		viewport.invalidate();
		const state = viewport.state();
		const position = state ? state.viewportStart - state.contentStart + (pending?.delta || 0) : 0;
		// 停在顶部（或还看得到列表之前的内容）时不补偿，插在最前面的行露出来
		if (!state || (position <= 0 && !isReversed)) return () => {};
		const start = position + getOffset() - viewport.offset;
		const end = start + state.clientSize;
		const isRetained = nodes.trackRetained();

		const { firstItemIndex, lastItemIndex } = store.states;
		// 换数据时整个替换数组，重排之后这里仍是原来的顺序
		const rows = toRaw(store.states.rebuildData);
		// 看得见的行对齐哪一边、那一边原来的位置
		const edges = new Map<RecycleListItemNodeRaw, { isEnd: boolean; offset: number }>();
		let anchorIndex = -1;
		for (let i = firstItemIndex; i <= lastItemIndex; i++) {
			const raw = rows[i]?.raw;
			// 还没有排过版的位置为负
			if (!raw || raw.position < 0) continue;
			const size = layout.sizeAt(i);
			const rowEnd = raw.position + size;
			// 行本身不足 1px 高时（视口极小，rem 随之缩小）按露出一半算
			const threshold = Math.min(ROUNDING_DISTANCE, size / 2);
			if (rowEnd - start < threshold || end - raw.position < threshold) continue;
			(anchorIndex === -1 || isReversed || (isResize && start - rows[anchorIndex].raw.position >= ROUNDING_DISTANCE)) && (anchorIndex = i);
			const isEnd = isReversed && rowEnd - end < ROUNDING_DISTANCE;
			edges.set(rows[i], { isEnd, offset: isEnd ? rowEnd : raw.position });
		}

		// 从锚点起，沿一个方向找第一个还在的行
		const findRetained = (step: 1 | -1) => {
			for (let i = anchorIndex; i >= 0 && i < rows.length; i += step) {
				if (rows[i] && isRetained(rows[i])) return rows[i];
			}
		};

		const pinned = isResize ? undefined : trackPinned(start);

		return () => {
			if (anchorIndex === -1) return;
			// inverted 前面没有还在的行（收回首部的骨架）时，才看后面的
			const anchor = (isReversed && findRetained(-1)) || findRetained(1);
			const held = pinned && isRetained(pinned.title) ? pinned : undefined;
			if (!anchor && !held) return;
			let delta = 0;
			if (anchor) {
				// 看得见的行都删了：最近的还在的行放到视口的这一边
				const { isEnd, offset } = edges.get(anchor) ?? { isEnd: isReversed, offset: isReversed ? end : start };
				delta = anchor.raw.position + (isEnd ? anchor.raw.size : 0) - offset;
			}
			// 原来的行还在时它不动，哪怕吸顶的换成了别的标题（如在它前面插入新的标题）；压在视口起点的就是标题自己时，以它画出来的位置为准
			if (held && (anchor !== rows[anchorIndex] || anchor === held.title)) delta = held.clamp(delta);
			// inverted 的首部可能随这次重排一起变，要等 DOM 更新之后才量得到
			if (!delta && !isReversed) return;
			pending = { base: getOffset(), delta: delta + (pending?.delta || 0) };
			onShift();
			Promise.resolve().then(flush);
		};
	};

	onBeforeMount(() => store.anchors.add(capture));
	onBeforeUnmount(() => store.anchors.delete(capture));

	return {
		shift,
		syncHead,
		getPendingShift: () => pending?.delta || 0
	};
};
