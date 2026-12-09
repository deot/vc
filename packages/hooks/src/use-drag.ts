import { onBeforeUnmount } from 'vue';

// 鼠标事件与触点都带 screenX/Y、clientX/Y、pageX/Y
export type DragPoint = MouseEvent | Touch;

type DragHandler = (e: MouseEvent | TouchEvent, point: DragPoint) => void;
// withModifiers 与事件属性都按 Event 约束参数
type DragListener = (e: Event) => void;
type DragListenerName = 'onMousedown' | 'onTouchstart' | 'onTouchmove' | 'onTouchend' | 'onTouchcancel';

export interface DragOptions {
	// 返回 false 时不进入拖动
	start?: (e: MouseEvent | TouchEvent, point: DragPoint) => boolean | void;
	move?: DragHandler;
	end?: DragHandler;
	// 手势被打断（touchcancel、mouseup 丢失）；省略时按 end 处理
	cancel?: DragHandler;
	// 为 false 时，鼠标拖动期间不选中文本、不触发原生拖拽
	selectable?: boolean;
	// 松手后吞掉随之而来的 click（见 suppressClick）：true 为移动过就吞，数字为移动距离（横纵取大，px）超过该值才吞；手势被打断时不吞
	suppressClick?: boolean | number;
}

/**
 * 吞掉紧随其后的那一次 click：拖动松手后浏览器仍会派发 click（落在按下与松开处共同的祖先上），
 * 会误触拖动起点上的点击处理（行点击、幻灯片里的链接等）。
 * 在 document 上以捕获阶段拦下；同一任务结束后撤掉，没有随之而来的 click 时不影响之后的点击
 */
export const suppressClick = () => {
	const options = { capture: true, once: true };
	const swallow = (e: Event) => {
		e.preventDefault();
		e.stopImmediatePropagation();
	};
	document.addEventListener('click', swallow, options);
	setTimeout(() => document.removeEventListener('click', swallow, options), 0);
};

/**
 * 拖动手势：鼠标与触摸共用一组回调，move / end / cancel 只出现在被接受的 start 之后
 *
 * 鼠标只认主键，按下后改在 document 上跟踪移动与松开：指针拖出元素（或视口）后，元素自身收不到 mousemove / mouseup，状态会卡住；
 * 触摸事件始终派发给起点元素，直接在元素上监听，一次手势只跟发起它的那个触点
 * @param options 回调
 * @returns 绑到元素上的监听
 */
export const useDrag = (options: DragOptions) => {
	const preventDefault = (e: Event) => e.preventDefault();

	// 吞 click 的移动阈值（px）；不吞时为 null，不记录位移
	const threshold = options.suppressClick === true
		? 0
		: typeof options.suppressClick === 'number' ? options.suppressClick : null;
	// 本次手势的起点与最大位移
	let origin: { x: number; y: number } | null = null;
	let distance = 0;

	const begin = (point: DragPoint) => {
		if (threshold === null) return;
		origin = { x: point.clientX, y: point.clientY };
		distance = 0;
	};

	const track = (point: DragPoint) => {
		if (!origin) return;
		distance = Math.max(distance, Math.abs(point.clientX - origin.x), Math.abs(point.clientY - origin.y));
	};

	const finish = (point: DragPoint, commit: boolean) => {
		track(point);
		commit && origin && distance > threshold! && suppressClick();
		origin = null;
	};

	const end: DragHandler = (e, point) => {
		finish(point, true);
		options.end?.(e, point);
	};

	const cancel: DragHandler = (e, point) => {
		finish(point, false);
		(options.cancel || options.end)?.(e, point);
	};

	// 鼠标拖动期间的 document 监听
	const toggleMouseListeners = (add: boolean) => {
		const fn = (add ? document.addEventListener : document.removeEventListener).bind(document);
		fn('mousemove', handleMouseMove as EventListener);
		fn('mouseup', handleMouseUp as EventListener);
		if (options.selectable === false) {
			fn('selectstart', preventDefault);
			fn('dragstart', preventDefault);
		}
	};

	const handleMouseMove = (e: MouseEvent) => {
		// 主键已松开但没收到 mouseup（右键菜单、原生拖拽等会吞掉它）：按打断处理
		if (!(e.buttons & 1)) {
			toggleMouseListeners(false);
			cancel(e, e);
			return;
		}
		track(e);
		options.move?.(e, e);
	};

	const handleMouseUp = (e: MouseEvent) => {
		if (e.button !== 0) return;
		toggleMouseListeners(false);
		end(e, e);
	};

	const handleMouseDown = (e: MouseEvent) => {
		if (e.button !== 0 || options.start?.(e, e) === false) return;
		begin(e);
		toggleMouseListeners(true);
	};

	// 当前手势的触点
	let touchId: number | null = null;

	const findTouch = (touches?: TouchList) => {
		for (let i = 0; touchId !== null && i < (touches?.length || 0); i++) {
			if (touches![i].identifier === touchId) return touches![i];
		}
	};

	const handleTouchStart = (e: TouchEvent) => {
		// 手势中再按下的其它手指不参与；原触点没收到结束就再次出现在按下里时，重新开始
		if (findTouch(e.touches) && !findTouch(e.changedTouches)) return;

		const point = e.changedTouches?.[0] || e.touches?.[0];
		touchId = point && options.start?.(e, point) !== false ? point.identifier : null;
		touchId !== null && begin(point!);
	};

	const handleTouchMove = (e: TouchEvent) => {
		const point = findTouch(e.touches);
		if (!point) return;
		track(point);
		options.move?.(e, point);
	};

	const createTouchEnd = (handler: DragHandler) => (e: TouchEvent) => {
		const point = findTouch(e.changedTouches);
		if (!point) return;

		touchId = null;
		handler(e, point);
	};

	onBeforeUnmount(() => toggleMouseListeners(false));

	return {
		listeners: {
			onMousedown: handleMouseDown,
			onTouchstart: handleTouchStart,
			onTouchmove: handleTouchMove,
			onTouchend: createTouchEnd(end),
			onTouchcancel: createTouchEnd(cancel)
		} as Record<DragListenerName, DragListener>
	};
};
