import { computed, ref, shallowReactive, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import { useGesture } from '@deot/vc-hooks';
import type { GestureMoveEndEvent, GestureMoveEvent, GestureMoveStartEvent, GesturePinchEvent, GestureTapEvent } from '@deot/vc-hooks';
import { VcInstance } from '../../vc';
import type { FilePreviewImageFit, FilePreviewItem } from '../types';
import type { FileSlideExposed } from './file-slide';
import type { ImageSlideExposed } from './image-slide';
import { waitTransition } from './utils';
import type { Point, Size } from './utils';

type Mode = 'pan' | 'swipe' | 'close' | 'pinch' | null;

export type Slide = {
	// 由地址得出：数据变化后地址没变的页沿用，不重新加载
	key: string;
	index: number;
	row: FilePreviewItem;
	isActive: boolean;
	// 不在当前页左右，只为留住已加载的 iframe 而挂着
	isHidden: boolean;
	style: Record<string, string>;
};

export type StageOptions = {
	data: () => FilePreviewItem[];
	current: () => number;
	change: (index: number) => void;
	viewport: Ref<Size>;
	// 为真时不响应手势与切换
	isLocked?: () => boolean;
	// 切换开始前
	beforeGo?: () => void;
	// 传入后，纵向拖动、捏合缩小、点空白可以关闭，拖动与捏合期间 dim 由 1 变小
	close?: () => void;
	// 鼠标点图片（缩放）以外的点按
	tap?: (e: GestureTapEvent, isMedia: boolean) => void;
};

// 横向超过该距离（px）或快速甩动时切换
const SWIPE_DISTANCE = 80;
const FLICK_VELOCITY = 0.5;
// PhotoSwipe 纵向拖动只跟手指的 60%，蒙层按这段位移相对视口高度的 1/3 变淡
const VERTICAL_DRAG_FRICTION = 0.6;
// 预测位置越过视口高度 1/3 的该比例就关闭，向上和向下同一条线
const MIN_RATIO_TO_CLOSE = 0.4;
// 松手速度按 0.995 的衰减投成位移：v * 0.995 / (1 - 0.995)
const VERTICAL_PROJECT = 199;
// 不循环时拖过两端的阻尼
const EDGE_RESISTANCE = 0.35;
// 捏合到初始尺寸的该比例以下松手即关闭
const PINCH_CLOSE = 0.8;
const WHEEL_RATE = 0.002;
const IGNORE = 'video, audio, iframe, button, a, input, textarea';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const positive = (value: unknown, fallback: number) => {
	const n = Number(value);
	return Number.isFinite(n) && n > 0 ? n : fallback;
};

const isMedia = (target: EventTarget | null) => target instanceof Element && !!target.closest('.vc-image-slide__media');

/**
 * 舞台：挂哪些页、左右切换、图片的缩放与平移。全屏查看器（use-viewer）与容器内的 FilePreviewView 共用，
 * 坐标与视口都相对舞台所在的元素，由调用方给出尺寸
 * @param options ~
 * @returns ~
 */
export const useStage = (options: StageOptions) => {
	const { data, viewport, isLocked = () => false } = options;
	const element = shallowRef<HTMLElement>();
	const offset = ref<Point>({ x: 0, y: 0 });
	const dim = ref(1);
	const isSliding = ref(false);
	const isDragging = ref(false);
	let mode: Mode = null;
	let base = 0;
	let pinchRatio = 1;
	// 每次位移加一：被打断的位移不再收尾
	let slideId = 0;

	const current = computed(options.current);
	const count = computed(() => data().length);
	const row = computed<FilePreviewItem | undefined>(() => data()[current.value]);
	// 两项也循环：左右都是另一项，箭头保持。一项没有另一项
	const isLoop = computed(() => count.value >= 2);
	// 两项时另一项只有一份，放在即将滑入的一侧
	const lead = ref(1);

	// 同一地址出现多次时按先后区分
	const keys = computed(() => {
		const seen = new Map<string, number>();
		return data().map(({ source }) => {
			const nth = seen.get(source) || 0;
			seen.set(source, nth + 1);
			return `${nth}:${source}`;
		});
	});
	const activeKey = computed(() => keys.value[current.value]);

	// 各页暴露的方法，按页登记；自定义页没有，视频、音频页只有开合
	const contents = shallowReactive(new Map<string, ImageSlideExposed | FileSlideExposed>());
	const register = (key: string, vm: unknown) => {
		vm ? contents.set(key, vm as ImageSlideExposed | FileSlideExposed) : contents.delete(key);
	};
	const activeImage = computed(() => (
		row.value?.type === 'image' ? contents.get(activeKey.value) as ImageSlideExposed | undefined : void 0
	));
	const activeFile = computed(() => (
		row.value?.type === 'file' ? contents.get(activeKey.value) as FileSlideExposed | undefined : void 0
	));

	// configure 会整对象替换，缺省或非法的倍数回退到默认值
	const imageOptions = computed(() => {
		const { fit, max: maxOption, min } = VcInstance.options.FilePreview?.imageOptions || {};
		const max = positive(maxOption, 10);
		return {
			fit: (fit === 'actual' ? 'actual' : 'max-edge') as FilePreviewImageFit,
			max,
			min: Math.min(positive(min, 1), max)
		};
	});

	const indexOf = (step: number) => {
		const next = current.value + step;
		if (isLoop.value) return (next % count.value + count.value) % count.value;
		return next >= 0 && next < count.value ? next : -1;
	};
	const hasPrev = computed(() => indexOf(-1) >= 0);
	const hasNext = computed(() => indexOf(1) >= 0);

	// 到过的文件页：离开后仍挂着，切回来不重新加载；已从数据里移除的不再记
	const visited = shallowRef(new Set<string>());
	watch(
		[activeKey, keys],
		() => {
			const next = new Set(keys.value.filter(key => visited.value.has(key)));
			row.value?.type === 'file' && next.add(activeKey.value);
			visited.value = next;
		},
		{ immediate: true }
	);

	// 相对当前页的位置：左右相邻为 ∓1，循环时首尾也相邻；两项时另一项在 lead 一侧
	const stepOf = (index: number) => {
		if (index === current.value) return 0;
		if (count.value === 2) return lead.value;
		return [-1, 1].find(step => indexOf(step) === index) ?? index - current.value;
	};

	// 挂当前页、左右相邻页和到过的文件页。iframe 在 DOM 里一挪动就会重新加载：
	// 已挂着的保持先后，新的接在后面，左右位置只由 transform 决定，数据重新排序也不挪动
	let order: string[] = [];
	const slides = computed(() => {
		const mounted = new Map<string, Slide>();
		keys.value.forEach((key, index) => {
			const step = stepOf(index);
			const isHidden = Math.abs(step) > 1;
			if (isHidden && !visited.value.has(key)) return;
			mounted.set(key, {
				key,
				index,
				row: data()[index],
				isActive: step === 0,
				isHidden,
				style: { transform: `translate3d(${step * 100}%, 0, 0)` }
			});
		});
		const kept = order.filter(key => mounted.has(key));
		order = [...new Set([...kept, ...mounted.keys()])];
		return order.map(key => mounted.get(key)!);
	});

	const stageStyle = computed(() => ({ transform: `translate3d(${offset.value.x}px, ${offset.value.y}px, 0)` }));

	// 返回是否走完：中途被打断时为 false
	const slideTo = async (x: number) => {
		const id = ++slideId;
		isSliding.value = true;
		offset.value = { x, y: 0 };
		await waitTransition(element.value);
		if (id !== slideId) return false;
		isSliding.value = false;
		return true;
	};

	// 打断进行中的位移，舞台停在指定的位置
	const stop = (at: Point = { x: 0, y: 0 }) => {
		slideId++;
		isSliding.value = false;
		offset.value = at;
	};

	const go = async (step: number) => {
		const index = indexOf(step);
		if (isSliding.value || isLocked() || index < 0) return;
		options.beforeGo?.();
		// 两项时先把另一项放到滑入的一侧，和位移同一拍生效
		lead.value = step;
		if (!await slideTo(-step * viewport.value.w)) return;
		offset.value = { x: 0, y: 0 };
		options.change(index);
	};

	// 当前页由外部改变（点小图、改 current、换数据）：不再等进行中的位移与手势
	watch(activeKey, () => {
		cancel();
		stop();
	});

	const handleMoveStart = ({ axis }: GestureMoveStartEvent) => {
		if (isSliding.value || isLocked()) return;
		mode = activeImage.value?.isZoomed ? 'pan' : axis === 'x' ? 'swipe' : options.close ? 'close' : null;
		isDragging.value = mode === 'close';
		base = 0;
	};

	const handleMove = ({ deltaX, deltaY, offsetX, offsetY }: GestureMoveEvent) => {
		if (mode === 'pan') {
			const leftover = activeImage.value?.panBy(deltaX, deltaY) || 0;
			if (!leftover) return;
			// 平移到边缘后剩余的位移转为切换
			mode = 'swipe';
			base = offsetX - leftover;
		}
		if (mode === 'swipe') {
			const x = offsetX - base;
			const isEdge = (x > 0 && !hasPrev.value) || (x < 0 && !hasNext.value);
			// 两项时另一项跟着拖动方向换边，换边时位移在 0 附近，看不到
			x && (lead.value = x > 0 ? -1 : 1);
			offset.value = { x: isEdge ? x * EDGE_RESISTANCE : x, y: 0 };
		} else if (mode === 'close') {
			const y = offsetY * VERTICAL_DRAG_FRICTION;
			offset.value = { x: 0, y };
			dim.value = clamp01(1 - Math.abs(y) / (viewport.value.h / 3));
		}
	};

	const handleMoveEnd = ({ velocityX, velocityY, canceled }: GestureMoveEndEvent) => {
		const last = mode;
		mode = null;
		isDragging.value = false;
		const { x, y } = offset.value;
		if (last === 'swipe') {
			const isNext = x < 0 && (x <= -SWIPE_DISTANCE || velocityX < -FLICK_VELOCITY);
			const isPrev = x > 0 && (x >= SWIPE_DISTANCE || velocityX > FLICK_VELOCITY);
			const step = canceled ? 0 : isNext ? 1 : isPrev ? -1 : 0;
			void (step && indexOf(step) >= 0 ? go(step) : slideTo(0));
		} else if (last === 'close') {
			// 速度是手指速度，加在已经乘过阻尼的位移上，和 PhotoSwipe 的投影一致
			const flung = y + velocityY * VERTICAL_PROJECT;
			const limit = (viewport.value.h / 3) * MIN_RATIO_TO_CLOSE;
			if (!canceled && ((y < 0 && flung < -limit) || (y > 0 && flung > limit))) {
				options.close?.();
				return;
			}
			dim.value = 1;
			void slideTo(0);
		}
	};

	const handlePinchStart = ({ center }: GesturePinchEvent) => {
		if (isLocked()) return;
		mode = 'pinch';
		pinchRatio = 1;
		isDragging.value = true;
		activeImage.value?.pinchStart(center);
	};

	const handlePinch = ({ scale, center }: GesturePinchEvent) => {
		if (mode !== 'pinch') return;
		pinchRatio = activeImage.value?.pinch(scale, center) ?? 1;
		// 双指缩小到初始尺寸以下时，按超出的比例压暗蒙层
		dim.value = pinchRatio < 1 ? clamp01(1 - (1 - pinchRatio) * 1.2) : 1;
	};

	const handlePinchEnd = () => {
		if (mode !== 'pinch') return;
		mode = null;
		isDragging.value = false;
		if (options.close && pinchRatio < PINCH_CLOSE) {
			options.close();
			return;
		}
		dim.value = 1;
		activeImage.value?.pinchEnd();
	};

	const handleTap = (e: GestureTapEvent) => {
		if (isLocked()) return;
		const isOnMedia = isMedia(e.target);
		if (isOnMedia && e.pointerType === 'mouse') activeImage.value?.toggleZoom({ x: e.x, y: e.y });
		else options.tap?.(e, isOnMedia);
	};

	const handleDoubleTap = ({ target, x, y }: GestureTapEvent) => {
		isMedia(target) && activeImage.value?.toggleZoom({ x, y });
	};

	const gesture = useGesture({
		ignore: IGNORE,
		moveStart: handleMoveStart,
		move: handleMove,
		moveEnd: handleMoveEnd,
		pinchStart: handlePinchStart,
		pinch: handlePinch,
		pinchEnd: handlePinchEnd,
		tap: handleTap,
		doubleTap: handleDoubleTap,
		immediateTap: e => !isMedia(e.target),
		wheel: ({ deltaY, x, y }) => activeImage.value?.zoomBy(Math.exp(-deltaY * WHEEL_RATE), { x, y })
	});

	const cancel = () => {
		gesture.cancel();
		mode = null;
		isDragging.value = false;
	};

	return {
		element,
		current,
		count,
		row,
		slides,
		stageStyle,
		dim,
		isSliding,
		isDragging,
		imageOptions,
		viewport,
		register,
		activeKey,
		activeImage,
		activeFile,
		hasPrev,
		hasNext,
		listeners: gesture.listeners,
		go,
		stop,
		cancel
	};
};

export type Stage = ReturnType<typeof useStage>;
