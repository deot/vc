import type { DirectionKeys } from '../hooks/use-direction-keys';
import { getScale } from '../../scroller/utils';
import { ExternalViewport } from './external';
import { InnerViewport } from './inner';
import type {
	ScrollSource,
	ViewportAnchors,
	ViewportHandlers,
	ViewportState
} from './types';

/**
 * 组件持有的滚动源
 *
 * 组件只认这一个对象，不关心当前主轴由内部 Scroller 还是外部承载者驱动；
 * fill / vertical 变化时调 rebind 换掉内部的滚动源，对象本身不替换
 */
export class Viewport {
	/**
	 * 当前滚动源；fill 决定是 InnerViewport 还是 ExternalViewport
	 */
	private source: ScrollSource;

	/**
	 * 重绑代次；只经 mark 暴露
	 */
	private epoch = 0;

	/**
	 * 程序最近一次写入的位置；只经 isWritten 使用
	 */
	private written = { main: 0, cross: 0 };

	constructor(
		private anchors: ViewportAnchors,
		private handlers: ViewportHandlers,
		private keys: DirectionKeys
	) {
		this.source = new InnerViewport({ anchors, handlers, keys });
	}

	/**
	 * 主轴几何快照：视口三项在此统一计算，其余由滚动源自行测量
	 * @returns 快照；DOM 未就绪、外部滚动源下列表隐藏时为 undefined
	 */
	state(): ViewportState | undefined {
		const bounds = this.source.bounds();
		if (!bounds) return;
		const viewportStart = this.source.offset;
		const clientSize = this.source.clientSize;
		return { viewportStart, viewportEnd: viewportStart + clientSize, clientSize, ...bounds };
	}

	/**
	 * 主轴可滚动的最大位置；外部滚动源为承载者的绝对末端
	 * @returns 最大滚动位置，不小于 0
	 */
	get maxOffset() {
		return Math.max(0, this.source.scrollSize - this.source.clientSize);
	}

	/**
	 * 写主轴滚动位置；只写主轴，不触碰交叉轴
	 * @param value 目标位置
	 * @param force 为 true 时即使与当前值相同也写入
	 */
	scrollTo(value: number, force?: boolean) {
		this.written.main = value;
		if (!force && this.source.offset === value) return;
		this.source.writeOffset(value);
	}

	/**
	 * 平移主轴滚动位置：视口之前的内容变长、变短后补上，画面不动
	 * @param delta 平移量
	 */
	shift(delta: number) {
		this.written.main = this.source.offset + delta;
		delta && this.source.shiftOffset(delta);
	}

	/**
	 * 记下程序写入的位置：由内部 Scroller 写入、不经过本类的 scrollTo 时使用
	 * @param position 将要写入的位置；写入之后调用时不传，取当前位置
	 */
	markWritten(position = { main: this.source.offset, cross: this.crossOffset }) {
		this.written = position;
	}

	/**
	 * 是否停在程序最近一次写入的位置，据此区分滚动事件是写入引起的还是用户滚动的
	 *
	 * 超出可滚动范围的位置会被浏览器收到边界上（写入时，或之后内容变短时）；容差 1px 兼容小数取整
	 * @returns 是否停在写入的位置
	 */
	get isWritten() {
		const { offset } = this.source;
		const { main, cross } = this.written;
		return Math.abs(cross - this.crossOffset) < 1
			&& (Math.abs(Math.max(0, main) - offset) < 1 || (main > offset && this.isAtEnd));
	}

	/**
	 * 交叉轴的滚动位置：始终在内部 Scroller 的 wrapper 上，与滚动源无关
	 * @returns 滚动位置
	 */
	get crossOffset() {
		return this.anchors.wrapper()?.[this.keys.crossScrollAxis] || 0;
	}

	/**
	 * 主轴是否在终点；容差 1px：高分屏下 scrollTop 可能是小数
	 * @returns 是否在终点
	 */
	get isAtEnd() {
		return this.source.offset >= this.maxOffset - 1;
	}

	/**
	 * 内容之前的首部（header 插槽、inverted 的加载状态）的尺寸，即内容的起点在内部滚动容器里的位置
	 *
	 * 不用 offsetTop：它取整，与带小数的行位置会错开不到 1px；也不受下拉时容器的位移影响
	 * @returns 尺寸；列表隐藏时为 0
	 */
	get headSize() {
		const { start, axis, scrollAxis } = this.keys;
		const content = this.anchors.content();
		const wrapper = content?.offsetParent as HTMLElement | null | undefined;
		if (!content || !wrapper) return 0;
		const rect = wrapper.getBoundingClientRect();
		return (content.getBoundingClientRect()[start] - rect[start]) / getScale(wrapper, axis, rect) + wrapper[scrollAxis];
	}

	// 以下原样转发给当前滚动源，语义与参数说明见 ScrollSource
	get external() { return this.source.external; }
	get offset() { return this.source.offset; }
	get clientSize() { return this.source.clientSize; }
	get fillSize() { return this.source.fillSize; }
	get paddingStart() { return this.source.paddingStart; }
	get deferred() { return this.source.deferred; }
	get listEnd() { return this.source.listEnd; }
	invalidate() { this.source.invalidate(); }
	createScrollEvent() { return this.source.createScrollEvent(); }
	unbind() { this.source.unbind(); }
	settle() { return this.source.settle(); }
	intersects(state: ViewportState, threshold: number) { return this.source.intersects(state, threshold); }
	reachedEnd(remain: number) { return this.source.reachedEnd(remain); }

	/**
	 * 按 fill 换掉滚动源；外部模式但根元素尚未挂载时退回内部滚动源
	 * @param external 是否使用外部滚动源（!props.fill）
	 * @param root 列表根元素；外部模式下用于向上寻找滚动祖先
	 */
	rebind(external: boolean, root?: HTMLElement) {
		const { anchors, handlers, keys } = this;
		this.source.unbind();
		this.source = external && root
			? new ExternalViewport({ anchors, handlers, keys, root })
			: new InnerViewport({ anchors, handlers, keys });
		this.source.bind();
		this.epoch++;
	}

	/**
	 * 记下当前滚动源代次
	 *
	 * 异步过程跨过 await 后，滚动源可能已被 rebind 换掉，此时续算会落到新滚动源上
	 * @returns 此后发生过重绑则返回 true 的探针
	 */
	mark() {
		const epoch = this.epoch;
		return () => this.epoch !== epoch;
	}
}
