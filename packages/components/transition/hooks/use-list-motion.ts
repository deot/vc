import { nextTick, onBeforeUnmount } from 'vue';
import { prefersReducedMotion } from '@deot/vc-shared';
import { BODY_DRAGGING_CLASS } from '../../_internal/drag/drag-drop';
import { getScale } from '../../scroller/utils';
import { createRowKeyGetter, filterUpdatedInPlace, findRowIndexes } from '../../_internal/row-key';
import type { PrimaryKey } from '../../_internal/row-key';
import type { RectLike } from '../../vc/virtual-element';
import './list-motion.scss';

// 移动的时长；离开、进入的淡出淡入更短，让位给移动
const DURATION = 400;
const FADE_DURATION = 200;
const EASING = 'ease';
// 数据变化后，行的补渲染、行高校正在这段时间内并入同一次动画（ms）
const SESSION_DURATION = 1000;
// 位移小于它（px）视为没动
const EPSILON = 0.5;

// 正在移动的项，层级见 list-motion.scss；拖拽落下的一项取值为 dropped
const MOVING_ATTRIBUTE = 'data-vc-moving';

// 一项由一个或多个并列的元素组成（如表格的行与它的展开内容），各自动画
export type ListMotionItem = { row: unknown; els: HTMLElement[] };

export type ListMotionOptions = {
	isEnabled: () => boolean;
	// 主轴是否纵向，缺省为纵向
	isVertical?: () => boolean;
	// 各项所在的容器：离开的元素放在它里面淡出，随内容一起滚动
	getContainer: () => HTMLElement | null | undefined;
	// 渲染中的项，按数据顺序；项很多时可以只返回 viewport 附近的
	getItems: (viewport: RectLike, container: HTMLElement) => ListMotionItem[];
	// 全部数据：不在渲染中的项据此区分是删了，还是在视口之外
	getList: () => readonly unknown[];
	// 项的标识，没有时按数据本身认
	getPrimaryKey: () => PrimaryKey | undefined;
	// 高度由内容撑开的元素：内容变矮时高度随之过渡，不会先裁掉还在移动的行
	getFrame?: () => HTMLElement | null | undefined;
};

type Offset = { x: number; y: number };
// opacities：正在淡入淡出时的不透明度，没有在播放的为 undefined
type Snapshot = { els: HTMLElement[]; rects: RectLike[]; opacities: (number | undefined)[] };
type Pending = {
	container: HTMLElement;
	viewport: RectLike;
	items: Map<unknown, Snapshot>;
	// getFrame 的元素与它的高度；scrolls 为它之外各级滚动容器（含页面）的滚动位置，没有滚动过的不记
	frame?: { el: HTMLElement; size: number; scrolls: [Element, number][] };
	isFollow: boolean;
};
type Playing = { key: unknown; animation: Animation; isGhost: boolean };
// 离开的元素：offset 为移到视口之外的位移，没有时在原处淡出
type Ghost = { key: unknown; el: HTMLElement; rect: RectLike; opacity?: number; offset?: Offset };

const toRect = (el: Element): RectLike => {
	const { left, top, width, height } = el.getBoundingClientRect();
	return { left, top, width, height };
};

const isIntersecting = (a: RectLike, b: RectLike) => {
	return a.width > 0 && a.height > 0
		&& a.left < b.left + b.width && a.left + a.width > b.left
		&& a.top < b.top + b.height && a.top + a.height > b.top;
};

const unite = (a: RectLike, b: RectLike): RectLike => {
	const left = Math.min(a.left, b.left);
	const top = Math.min(a.top, b.top);
	return {
		left,
		top,
		width: Math.max(a.left + a.width, b.left + b.width) - left,
		height: Math.max(a.top + a.height, b.top + b.height) - top
	};
};

/**
 * 元素没被祖先与窗口裁掉的范围
 * @param el 元素
 * @returns 视口坐标下的范围，看不见时宽或高为 0
 */
const getVisibleRect = (el: HTMLElement): RectLike => {
	let { left, top, right, bottom } = el.getBoundingClientRect();
	const clip = (rect: { left: number; top: number; right: number; bottom: number }) => {
		left = Math.max(left, rect.left);
		top = Math.max(top, rect.top);
		right = Math.min(right, rect.right);
		bottom = Math.min(bottom, rect.bottom);
	};
	for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
		getComputedStyle(parent).overflow !== 'visible' && clip(parent.getBoundingClientRect());
	}
	clip({ left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight });
	return { left, top, width: Math.max(right - left, 0), height: Math.max(bottom - top, 0) };
};

/**
 * 列表增删、排序、展开收起时的过渡：更新前记下各项在屏幕上的位置，更新后从原处滑到新的位置
 *
 * 与列表的实现无关，只按 key 认元素：
 * 	- 移动：从原处滑到新位置；从视口之外来、到视口之外去的，紧接着视口边缘的项排列，不按真实距离飞入飞出
 * 	- 离开：原来的元素放回容器，在原处淡出（不克隆，画布、图片、输入的内容都保留）
 * 	- 进入：在新位置淡入
 * 	- 只处理更新前后看得见的项，与数据量无关
 * 	- 更新前后没有共同的项（首次有数据、翻页）时不播放
 * 	- 原地更新：同一个元素换成了新的行对象（见 filterUpdatedInPlace），不算离开与进入
 * 	- 播放途中再次更新：从当时的位置继续
 *
 * 用法：DOM 更新之前调用 capture()，更新之后调用 play()（或用 settle() 等更新完）；
 * 数据变化引起的补渲染、行高校正改用 follow() 记录，并入同一次动画
 * @param options ~
 * @returns ~
 */
export const useListMotion = (options: ListMotionOptions) => {
	const { isEnabled, isVertical, getItems, getList, getPrimaryKey, getFrame } = options;

	const playing = new Map<HTMLElement, Playing>();
	// 离开的元素所在的一层，播放期间存在
	let layer: HTMLElement | null = null;
	let frameAnimation: Animation | null = null;
	// 已记下、尚未播放的位置
	let pending: Pending | null = null;
	// 指定某项从哪里开始移动（如拖拽的跟随块松手时的上缘，视口坐标）
	const origins = new Map<unknown, number>();
	// 一次数据变化：变化之前的数据，以及当时第一个看得见的项；过期后放开，不一直占着旧数据
	let session: { list: readonly unknown[]; firstKey: unknown } | null = null;
	let sessionTimer: ReturnType<typeof setTimeout> | undefined;

	const expireSession = () => {
		if (playing.size || pending) {
			sessionTimer = setTimeout(expireSession, DURATION);
			return;
		}
		session = null;
	};

	const removeLayer = () => {
		layer?.remove();
		layer = null;
	};

	const finish = (el: HTMLElement, record: Playing) => {
		if (playing.get(el) !== record) return;
		playing.delete(el);
		el.removeAttribute(MOVING_ATTRIBUTE);
		record.isGhost && el.remove();
	};

	const cancel = (el: HTMLElement) => {
		const record = playing.get(el);
		if (!record) return;
		finish(el, record);
		record.animation.cancel();
	};

	const animate = (el: HTMLElement, key: unknown, keyframes: Keyframe[], duration: number, isGhost = false) => {
		cancel(el);
		const animation = el.animate(keyframes, { duration, easing: EASING });
		const record: Playing = { key, animation, isGhost };
		playing.set(el, record);
		// 被取消时（cancel）已经收尾
		animation.finished.then(() => {
			finish(el, record);
			!playing.size && !pending && removeLayer();
		}, () => {});
	};

	const stop = () => {
		pending = null;
		session = null;
		clearTimeout(sessionTimer);
		origins.clear();
		[...playing.keys()].forEach(cancel);
		frameAnimation?.cancel();
		frameAnimation = null;
		removeLayer();
	};

	// 正在播放的位移
	const getOffset = (el: HTMLElement): Offset => {
		if (!playing.has(el)) return { x: 0, y: 0 };
		const { m41, m42 } = new DOMMatrixReadOnly(getComputedStyle(el).transform);
		return { x: m41, y: m42 };
	};
	const getOpacity = (el: HTMLElement) => (playing.has(el) ? Number(getComputedStyle(el).opacity) : undefined);
	// 不写不透明度的关键帧取元素自身的值：项本来就是半透明或隐藏（如拖拽中）的，不会被带成不透明
	const toOpacity = (opacity?: number): Keyframe => (opacity === undefined ? {} : { opacity });

	const toSnapshot = (els: HTMLElement[]): Snapshot => ({
		els,
		rects: els.map(toRect),
		opacities: els.map(getOpacity)
	});

	const getKeyedItems = (viewport: RectLike, container: HTMLElement) => {
		const toKey = createRowKeyGetter(getPrimaryKey());
		return getItems(viewport, container).map(({ row, els }) => ({ key: toKey(row), els }));
	};

	// 自身不产生盒子的容器（如 UploadPicker 里，各项直接参与外层的排列）没有范围可取，改用它的父元素
	const getContainer = () => {
		const el = options.getContainer();
		return el && getComputedStyle(el).display === 'contents' ? el.parentElement : el;
	};

	const readFrame = (): Pending['frame'] => {
		const el = getFrame?.();
		if (!el) return;
		const scrolls: [Element, number][] = [];
		for (let parent = el.parentElement; parent; parent = parent.parentElement) {
			parent.scrollTop > 0 && scrolls.push([parent, parent.scrollTop]);
		}
		return { el, size: toRect(el).height, scrolls };
	};

	const readPending = () => {
		// 拖拽途中（悬停展开节点、调整尺寸等）位置由指针决定，不播放；落下时已经移除这个类
		if (!isEnabled() || document.hidden || prefersReducedMotion() || document.body.classList.contains(BODY_DRAGGING_CLASS)) return stop();
		const container = getContainer();
		if (!container?.animate) return stop();
		const viewport = getVisibleRect(container);
		// 隐藏、滚出视口：没有要播放的
		if (!viewport.width || !viewport.height) return stop();

		const items: Pending['items'] = new Map();
		getKeyedItems(viewport, container).forEach(({ key, els }) => {
			const item = toSnapshot(els);
			item.rects.some(rect => isIntersecting(rect, viewport)) && items.set(key, item);
		});
		// 还在播放、但不在渲染范围里的：正在离开的元素，移出视口的行
		const rest = new Map<unknown, HTMLElement[]>();
		playing.forEach(({ key }, el) => !items.has(key) && rest.set(key, [...(rest.get(key) || []), el]));
		rest.forEach((els, key) => items.set(key, toSnapshot(els)));

		pending = { container, viewport, items, frame: readFrame(), isFollow: true };
	};

	/**
	 * 数据要变了：记下各项此刻在屏幕上的位置；同一次更新里多次调用只有第一次有效
	 * @param list 变化之前的数据，缺省取当前的
	 * @returns 是否会播放（没有开启、看不见等情况为 false）
	 */
	const capture = (list = getList()) => {
		if (pending && !pending.isFollow) return true;
		// 等待播放的是补渲染时，记下的位置仍然有效
		pending || readPending();
		if (!pending) return false;
		pending.isFollow = false;
		session = { list, firstKey: pending.items.keys().next().value };
		clearTimeout(sessionTimer);
		sessionTimer = setTimeout(expireSession, SESSION_DURATION);
		return true;
	};

	/**
	 * 数据没变，只是补渲染或行高校正：有正在进行的动画时并入，否则忽略
	 */
	const follow = () => {
		!pending && session && readPending();
	};

	/**
	 * 高度由内容撑开时一起变矮，不裁掉还在移动的行。只在变矮时过渡：变高时没有内容被裁，
	 * 过渡反而会限制外层的可滚动范围，此时滚动到新的行（如 scrollToNode）会停在错误的位置。
	 * 每一帧都要重新布局：底边一直在窗口之外时看不出区别，不必过渡。
	 *
	 * 滚动到底时内容变矮，浏览器已经把外层的滚动位置收回到新的底部：高度撑回去的同时放回原处，
	 * 之后随着高度变矮由浏览器逐帧收回。期间主动滚动过的（不在新的底部）不动
	 * @param frame 更新前记下的元素、高度与外层的滚动位置
	 */
	const shrinkFrame = (frame: Pending['frame']) => {
		frameAnimation?.cancel();
		frameAnimation = null;
		if (!frame) return;
		const { el: target, size, scrolls } = frame;
		const rect = target.getBoundingClientRect();
		if (size - rect.height < 1 || rect.top + rect.height >= window.innerHeight) return;

		const scale = getScale(target, 'y', rect);
		const clamped = scrolls.filter(([el, top]) => el.scrollTop < top && el.scrollTop + el.clientHeight >= el.scrollHeight - 1);
		frameAnimation = target.animate([
			// clip 不会让另一个方向变成可滚动
			{ height: `${size / scale}px`, overflowY: 'clip' },
			{ height: `${rect.height / scale}px`, overflowY: 'clip' }
		], { duration: DURATION, easing: EASING });
		// 不受 scroll-behavior: smooth 影响
		clamped.forEach(([el, top]) => el.scrollTo?.({ top, behavior: 'instant' }));
	};

	const play = () => {
		if (!pending) return;
		const { container, items: from, viewport: oldViewport, frame } = pending;
		pending = null;
		if (!container.isConnected || !session || !from.size) return stop();

		// 有元素离开了页面：先放好收留它们的一层，随后与其余的位置一起读，中途不必再算一次布局
		if (!layer?.isConnected && [...from.values()].some(({ els }) => els.some(el => !el.isConnected))) {
			layer = document.createElement('div');
			layer.setAttribute('aria-hidden', 'true');
			layer.setAttribute('inert', '');
			layer.style.cssText = 'position: absolute; top: 0; left: 0; pointer-events: none;';
			// 放在最前面：垫在移动中的项下面
			container.insertBefore(layer, container.firstChild);
		}

		// 之后量到的是过渡开始时的位置
		shrinkFrame(frame);

		// ------------------------------- 读 -------------------------------
		const viewport = unite(oldViewport, getVisibleRect(container));
		const scale = getScale(container);
		const vertical = isVertical?.() ?? true;
		const [start, size, cross] = vertical ? ['top', 'height', 'left'] as const : ['left', 'width', 'top'] as const;
		const toMain = (value: number): Offset => (vertical ? { x: 0, y: value } : { x: value, y: 0 });

		const current = getKeyedItems(viewport, container);
		const currentKeys = new Set(current.map(item => item.key));
		// 更新前后有没有共同的项，原地更新的不算
		const hasShared = current.some(({ key }) => from.has(key));
		// 原地更新的项沿用旧项的位置与正在播放的动画
		const oldKeys = new Map([...from].map(([key, { els }]) => [els[0], key]));
		const pairs = current
			.filter(({ key, els }) => !from.has(key) && oldKeys.has(els[0]))
			.map(({ key, els }): [unknown, unknown] => [oldKeys.get(els[0]), key]);
		filterUpdatedInPlace(pairs, session.list, getList(), getPrimaryKey()).forEach(([oldKey, key]) => {
			from.set(key, from.get(oldKey)!);
			from.delete(oldKey);
			playing.forEach(record => record.key === oldKey && (record.key = key));
		});
		// 一项的元素换了（如行有了展开内容，改为逐块动画）：原来的动画会带着新的元素一起动，先停下
		const used = new Set(current.flatMap(item => item.els));
		[...playing].forEach(([el, { key, isGhost }]) => !isGhost && currentKeys.has(key) && !used.has(el) && cancel(el));

		// 更新后渲染中的项；rests 为去掉正在播放的位移后的位置，即最终位置
		const rendered = new Map<unknown, { els: HTMLElement[]; rects: RectLike[]; rests: RectLike[]; isVisible: boolean }>();
		const register = (key: unknown, els: HTMLElement[]) => {
			const rects = els.map(toRect);
			const rests = rects.map((rect, i) => {
				const { x, y } = getOffset(els[i]);
				return { ...rect, left: rect.left - x * scale, top: rect.top - y * scale };
			});
			rendered.set(key, { els, rects, rests, isVisible: rests.some(rect => isIntersecting(rect, viewport)) });
		};
		current.forEach(({ key, els }) => register(key, els));
		// 离开了可见范围、但元素还在原处的（全部渲染的列表只取可见的项）；元素已换给别的项时没有可以移动的
		from.forEach(({ els }, key) => {
			if (rendered.has(key) || playing.get(els[0])?.isGhost) return;
			els.every(el => el.isConnected && !used.has(el)) && register(key, els);
		});

		/**
		 * 视口之外的项的位置：按数据顺序紧接在看得见的项之后（之前）排列；多列时每列各排各的。
		 * 离它在屏幕上的位置最多一屏：整屏都换掉（如长列表倒序）时，移出与移入的项在途中始终有一部分看得见
		 * @param keys 不在渲染中的项
		 * @param list 据以判断去向的数据，不在其中的没有结果
		 * @param firstKey 第一个看得见的项，在它之前的排在前面
		 * @param visible 看得见的各项的位置
		 * @param getRects 取项的矩形（只用尺寸与所在的列）
		 * @returns key -> 主轴上的起点
		 */
		const line = (
			keys: unknown[],
			list: readonly unknown[],
			firstKey: unknown,
			visible: RectLike[][],
			getRects: (key: unknown) => RectLike[]
		) => {
			const result = new Map<unknown, number>();
			if (!keys.length) return result;

			const indexes = findRowIndexes(list, [...keys, firstKey], getPrimaryKey());
			const first = indexes.get(firstKey) ?? 0;

			const [min, max] = [viewport[start], viewport[start] + viewport[size]];
			const heads = new Map<number, number>();
			const tails = new Map<number, number>();
			visible.forEach((rects) => {
				const column = Math.round(rects[0][cross]);
				const last = rects[rects.length - 1];
				// 正在飞入的项可能离边缘很远：最多多出一项
				const head = Math.max(rects[0][start], min - rects[0][size]);
				const tail = Math.min(last[start] + last[size], max + last[size]);
				heads.set(column, Math.min(heads.get(column) ?? min, head));
				tails.set(column, Math.max(tails.get(column) ?? max, tail));
			});
			const place = (key: unknown, isBefore: boolean) => {
				const rects = getRects(key);
				const column = Math.round(rects[0][cross]);
				const length = rects.reduce((sum, rect) => sum + rect[size], 0);
				const position = isBefore ? (heads.get(column) ?? min) - length : tails.get(column) ?? max;
				isBefore ? heads.set(column, position) : tails.set(column, position + length);
				const limit = viewport[size] + length;
				result.set(key, Math.min(Math.max(position, rects[0][start] - limit), rects[0][start] + limit));
			};
			const sorted = keys.filter(key => indexes.has(key)).sort((a, b) => indexes.get(a)! - indexes.get(b)!);
			sorted.filter(key => indexes.get(key)! < first).reverse().forEach(key => place(key, true));
			sorted.filter(key => indexes.get(key)! >= first).forEach(key => place(key, false));
			return result;
		};

		// 不在渲染中的项据数据判断去向：旧数据里有的来自视口之外，新数据里有的移到了视口之外
		const visible = [...rendered].filter(([, item]) => item.isVisible);
		const sources = line(
			visible.map(([key]) => key).filter(key => !from.has(key) && !origins.has(key)),
			session.list,
			session.firstKey,
			[...from.values()].map(item => item.rects),
			key => rendered.get(key)!.rests
		);
		const targets = line(
			// 没有渲染的只取离开了页面的：其余的正在淡出，或元素已换给别的项
			[...from]
				.filter(([key, { els }]) => (rendered.get(key) ? !rendered.get(key)!.isVisible : els.some(el => !el.isConnected)))
				.map(([key]) => key),
			getList(),
			visible[0]?.[0],
			visible.map(([, item]) => item.rests),
			key => from.get(key)!.rects
		);
		// 更新前后没有共同的项
		if (!sources.size && !targets.size && !hasShared) return stop();

		const layerRect = layer && toRect(layer);
		const ghosts: Ghost[] = [];

		// ------------------------------- 写 -------------------------------
		const toTransform = ({ x, y }: Offset) => (x || y ? `translate(${x / scale}px, ${y / scale}px)` : 'none');
		const move = (el: HTMLElement, key: unknown, offset: Offset, end: Offset = { x: 0, y: 0 }, opacity?: number) => {
			animate(el, key, [{ transform: toTransform(offset), ...toOpacity(opacity) }, { transform: toTransform(end) }], DURATION);
			el.setAttribute(MOVING_ATTRIBUTE, '');
		};
		const fadeIn = (el: HTMLElement, key: unknown) => animate(el, key, [{ opacity: 0 }, {}], FADE_DURATION);

		rendered.forEach(({ els, rects, rests, isVisible }, key) => {
			const old = from.get(key);
			const origin = origins.get(key);
			// 重新渲染出来的项：不再需要正在离开的那一份
			old?.els.forEach((el, i) => el !== els[i] && playing.get(el)?.isGhost && cancel(el));
			if (!old && origin === undefined) {
				if (!isVisible) return;
				const source = sources.get(key);
				els.forEach((el) => {
					source === undefined ? fadeIn(el, key) : move(el, key, toMain(source - rests[0][start]));
				});
				return;
			}
			const target = isVisible ? undefined : targets.get(key);
			const end = target === undefined ? undefined : toMain(target - rests[0][start]);
			// 指定了起点的整项一起从那里开始
			const base = (old?.rects || rests)[0].top;
			const shift = (origin ?? base) - base;
			els.forEach((el, i) => {
				const rect = old ? old.rects[i] : rests[i];
				if (!rect) {
					isVisible && fadeIn(el, key);
					return;
				}
				const top = rect.top + shift;
				const isMoved = Math.abs(rect.left - rects[i].left) >= EPSILON || Math.abs(top - rects[i].top) >= EPSILON;
				// 画面是连续的：没动，或正在播放的动画的终点没变
				if (!isMoved && (!playing.has(el) || playing.get(el)!.key === key)) return;
				move(el, key, { x: rect.left - rests[i].left, y: top - rests[i].top }, end, old?.opacities[i]);
				// 盖在其他移动中的项上面，与拖拽时一致
				origin !== undefined && el.setAttribute(MOVING_ATTRIBUTE, 'dropped');
			});
			// 项还在、其中的元素没了（如收起的展开内容）
			old?.els.forEach((el, i) => {
				i >= els.length && !el.isConnected && ghosts.push({ key, el, rect: old.rects[i], opacity: old.opacities[i] });
			});
		});

		from.forEach(({ els, rects, opacities }, key) => {
			if (rendered.has(key)) return;
			const target = targets.get(key);
			const offset = target === undefined ? undefined : toMain(target - rects[0][start]);
			// 正在离开的继续播放；元素已换给别的项时没有可以淡出的
			els.forEach((el, i) => el.isConnected || ghosts.push({ key, el, rect: rects[i], opacity: opacities[i], offset }));
		});

		ghosts.forEach(({ key, el, rect, opacity, offset }) => {
			cancel(el);
			Object.assign(el.style, {
				position: 'absolute',
				left: `${(rect.left - layerRect!.left) / scale}px`,
				top: `${(rect.top - layerRect!.top) / scale}px`,
				width: `${rect.width / scale}px`,
				height: `${rect.height / scale}px`,
				margin: '0',
				boxSizing: 'border-box'
			});
			layer!.appendChild(el);
			if (offset) {
				animate(el, key, [{ transform: 'none' }, { transform: toTransform(offset) }], DURATION, true);
				el.setAttribute(MOVING_ATTRIBUTE, '');
				return;
			}
			animate(el, key, [toOpacity(opacity), { opacity: 0 }], FADE_DURATION, true);
		});

		origins.clear();
		playing.size || removeLayer();
	};

	onBeforeUnmount(stop);

	return {
		capture,
		follow,
		play,
		/**
		 * 本轮 DOM 更新之后播放
		 * @returns ~
		 */
		settle: () => nextTick(play),
		/**
		 * 指定某项从哪里开始移动，在下一次播放时生效；数据随后一定会变（如拖拽落下）时才调用
		 * @param row 列表里的数据
		 * @param top 起点的上缘（视口坐标）
		 */
		setOrigin: (row: unknown, top: number) => {
			origins.set(createRowKeyGetter(getPrimaryKey())(row), top);
		},
		stop
	};
};

export type ListMotion = ReturnType<typeof useListMotion>;
