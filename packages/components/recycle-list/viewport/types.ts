import type { DirectionKeys } from '../hooks/use-direction-keys';
import type { ScrollerScrollEvent } from '../../scroller/types';

// 主轴相关的 DOM 属性名映射，见 scroller/core/carrier 的 getAxisKeys
export type { AxisKeys } from '../../scroller/core/carrier';

/**
 * 主轴几何快照：所有值均以滚动源自身的滚动坐标为原点
 *
 * - 内部滚动源（fill=true）：原点是内部 Scroller wrapper 的 scrollTop/Left
 * - 外部滚动源（fill=false）：原点是 Window / 外部容器的 scrollTop/Left
 */
export type ViewportState = {
	/**
	 * 视口起点，即滚动源当前的 scrollTop / scrollLeft
	 */
	viewportStart: number;
	/**
	 * 视口终点，viewportStart + clientSize
	 */
	viewportEnd: number;
	clientSize: number;
	/**
	 * 列表根元素在滚动源中的起止；内部滚动源恒为 [0, scrollSize]
	 */
	listStart: number;
	listEnd: number;
	/**
	 * content 元素起点；item.position 以它为原点
	 */
	contentStart: number;
};

/**
 * 几何快照中由滚动源自行测量的部分；视口相关的三项由 Viewport 统一计算
 */
export type Bounds = Pick<ViewportState, 'listStart' | 'listEnd' | 'contentStart'>;

/**
 * 组件提供给 Viewport 的元素访问器；全部惰性读取，避免持有过期 DOM
 */
export type ViewportAnchors = {
	/**
	 * 列表根元素（Container 渲染的最外层 div）
	 */
	root: () => HTMLElement | undefined;
	/**
	 * 内部 Scroller 的 wrapper
	 */
	wrapper: () => HTMLElement | undefined;
	/**
	 * 承载各列的 content 元素
	 */
	content: () => HTMLElement | undefined;
	/**
	 * 当前布局的主轴内容总尺寸（store.states.contentMaxSize）
	 */
	contentSize: () => number;
	/**
	 * 元素尺寸读不到（未挂载 / display:none）时的兜底 clientSize
	 */
	fallbackClientSize: () => number;
};

/**
 * 外部滚动源需要回调组件的事件
 */
export type ViewportHandlers = {
	onScroll: (e: any) => void;
	onResize: () => void;
	/**
	 * 列表在承载者里的位置变了（列表之前的内容伸缩），视口与列表的尺寸都没变
	 */
	onShift: () => void;
	/**
	 * 重新测量时发现列表整体平移了 delta，且视口起点原本落在列表范围内
	 *
	 * 承载者的滚动锚定已关闭（见 registry），由组件把滚动位置同步平移，列表在视口中保持不动
	 */
	onDisplace: (delta: number) => void;
	/**
	 * 重新测量时发现列表由隐藏变为显示；在测量过程中调用，组件应异步处理
	 */
	onShow: () => void;
};

/**
 * 两种滚动源统一的构造参数；各取所需，内部滚动源用不到 handlers / root
 */
export type ViewportOptions = {
	anchors: ViewportAnchors;
	handlers: ViewportHandlers;
	keys: DirectionKeys;
	/**
	 * 列表根元素；仅外部滚动源需要，用于向上寻找滚动祖先
	 */
	root?: HTMLElement;
};

/**
 * 虚拟化主轴的滚动源
 *
 * 由 InnerViewport / ExternalViewport 实现，按 fill 二选一，经 Viewport 对外；
 * 只读写主轴几何，不关心承载者是内部 Scroller 还是外部容器，
 * 交叉轴始终由内部 Scroller 承载，不经过这里
 */
export interface ScrollSource {
	/**
	 * 是否外部滚动源（fill=false）
	 */
	readonly external: boolean;
	/**
	 * 主轴滚动位置
	 */
	readonly offset: number;
	/**
	 * 主轴滚动内容的总尺寸；外部滚动源为承载者自身的 scrollHeight / scrollWidth
	 */
	readonly scrollSize: number;
	readonly clientSize: number;
	/**
	 * 滚动容器主轴起点一侧的内边距：position: sticky 从它之内算起
	 */
	readonly paddingStart: number;
	/**
	 * 判定"内容不足一屏"时用的尺寸；与 clientSize 的取法可能不同
	 */
	readonly fillSize: number;
	/**
	 * 几何是否要等 DOM patch 完成后再量
	 */
	readonly deferred: boolean;
	/**
	 * 列表末端的位置，用于贴到末端；按布局尺寸取，不含动画位移等临时溢出。外部滚动源下列表隐藏时为 undefined
	 */
	readonly listEnd: number | undefined;
	/**
	 * 自行测量的几何；DOM 未就绪、外部滚动源下列表隐藏时为 undefined，Viewport 据此返回空快照
	 */
	bounds(): Bounds | undefined;
	/**
	 * 写入主轴滚动位置，不比较当前值（由 Viewport 判断）；外部滚动源下列表隐藏时不写
	 * @param value 目标位置
	 */
	writeOffset(value: number): void;
	/**
	 * 平移主轴滚动位置，用于补偿，见 shiftScroll；外部滚动源下列表隐藏时不写
	 * @param delta 平移量
	 */
	shiftOffset(delta: number): void;
	/**
	 * 视口是否与列表相交（不相交则无需加载）
	 * @param state 已取得的几何快照
	 * @param threshold 触发阈值
	 * @returns 是否相交
	 */
	intersects(state: ViewportState, threshold: number): boolean;
	/**
	 * 距尾部阈值线的剩余距离是否已触发加载
	 * @param remain 剩余距离
	 * @returns 是否触发
	 */
	reachedEnd(remain: number): boolean;
	/**
	 * 量几何前的等待；内部滚动源无需等待
	 */
	settle(): Promise<void>;
	/**
	 * 标记几何缓存失效（外部滚动源会同时通知共享同一承载者的其他列表）
	 */
	invalidate(): void;
	/**
	 * 组装滚动事件；内部滚动源返回 undefined，直接沿用内部 Scroller 的事件
	 * @returns 假事件
	 */
	createScrollEvent(): ScrollerScrollEvent | undefined;
	/**
	 * 绑定承载者的 scroll / resize 监听
	 */
	bind(): void;
	unbind(): void;
}
