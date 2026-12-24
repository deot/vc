/** @jsxImportSource vue */

import {
	defineComponent,
	getCurrentInstance,
	ref,
	computed,
	watch,
	provide,
	onMounted,
	onUnmounted,
	Comment,
	Fragment,
	isVNode
} from 'vue';
import type { ComponentInternalInstance } from 'vue';
import { Resize } from '@deot/helper-resize';
import { isEqual } from 'lodash-es';
import type { PopoverViewStyle } from './types';
import { props as popoverViewProps } from './popover-view-props';
import usePos, { getClip, fitMaxSize, getMount } from './use-pos';
import { setTrigger, isInArea, getIsolatedContexts, keepFocus } from './utils';
import { TransitionScale } from '../transition';
import { Customer } from '../customer';
import { Portal } from '../portal';
import { Scroller } from '../scroller';
import { ScrollerManager } from '../scroller/core/manager';
import { defineEvents } from '../vc/events';

interface Events {
	'portal-fulfilled': [];
	'close': [];
}

const emits = defineEvents<Events>({ 'portal-fulfilled': null, 'close': null });

// 同时是 CSS 块名、主题变量前缀（--vc-popover-wrapper-*）与 Popover.open 的默认 Portal 名
const COMPONENT_NAME = 'vc-popover-wrapper';

// 插槽是否渲染出了内容：条件不成立时得到的是注释节点或空片段（片段的子节点此时尚未规范化，可能是 null / false）
const hasContent = (node: unknown): boolean => {
	if (Array.isArray(node)) return node.some(hasContent);
	if (!isVNode(node)) return node != null && typeof node !== 'boolean' && node !== '';
	return node.type === Fragment ? hasContent(node.children) : node.type !== Comment;
};

export const PopoverView = defineComponent({
	name: COMPONENT_NAME,
	inheritAttrs: false,
	props: popoverViewProps,
	emits,
	setup(props, { emit, slots, expose, attrs }) {
		const {
			getPopupStyle,
			getFitPos,
			getRect
		} = usePos();
		const instance = getCurrentInstance() as (ComponentInternalInstance & { vnode: any });
		const { vnode } = instance;
		// 浮层内容继承外层的上下文，但不属于外层的表单、组与布局，见 getIsolatedContexts
		Object.entries(getIsolatedContexts()).forEach(([key, value]) => provide(key, value));
		const isActive = ref(false);
		const wrapperStyle = ref({} as PopoverViewStyle);
		const arrowStyle = ref({});
		const fitPos = ref(props.placement);
		const wrapperW = ref({ width: 'auto' });
		const containerRef = ref<HTMLElement>();
		// 内容区（Scroller）：容器达到上限时由它滚动，见 fitMaxSize；未达到上限时不挂载滚动条
		// scrollable=false 时没有 Scroller，容器仍限制尺寸，由内容自行收缩并滚动
		const scrollerRef = ref<{ wrapper: HTMLElement }>();
		const isReached = ref(false);
		// 调用方限定了内容区高度：始终由内容区滚动，与容器是否达到上限无关
		const isLimited = computed(() => !!(props.scrollerOptions?.height || props.scrollerOptions?.maxHeight));
		// 触发节点所在的滚动容器（由内到外，不含 window）及取消订阅，见 onMounted
		let scrollers: HTMLElement[] = [];
		let unbindScrollers = () => {};

		const themeClasses = computed(() => {
			return {
				'is-light': /light/.test(props.theme),
				'is-dark': /dark/.test(props.theme),
			};
		});

		// 只按主方向：箭头所在一侧留出 padding（如 top-left 只算 top，否则右侧也会多出 8px，内容区比预期窄）
		const wrapperClasses = computed(() => {
			const main = fitPos.value.split('-')[0];
			return {
				'is-top': props.arrow && main === 'top',
				'is-right': props.arrow && main === 'right',
				'is-bottom': props.arrow && main === 'bottom',
				'is-left': props.arrow && main === 'left',
			};
		});

		const posClasses = computed(() => {
			return {
				[`is-${fitPos.value.split('-')[0]}-basic`]: true,
				[`is-${fitPos.value}`]: true
			};
		});

		// hack 外层高度没有撑开时
		const getHackContainer = () => {
			let container = props.triggerElement!;
			try {
				if (
					slots.content
					&& container.children.length === 1
				) {
					const hackEl = container.children[0];
					const slotHeight = hackEl.getBoundingClientRect().height;
					const parentHeight = container.getBoundingClientRect().height;
					if (slotHeight > parentHeight) {
						container = hackEl;
					}
				}
				return container;
			} catch {
				return container;
			}
		};

		// alone 时 hover 移入 / 移出的延时，见 handleTriggerChange
		let timer: any;

		/**
		 * 关闭：alone 时由弹层自身关闭，并通知调用方（Popover 组件据此同步 v-model）
		 * @param e 事件
		 * @param options ~
		 * @param options.visible 为 undefined 时按外部点击处理（见 Popover 的 handleChange）
		 * @param options.immediate 不走 hover 的延时关闭
		 */
		const close = (e: any, options: { visible?: boolean; immediate?: boolean } = {}) => {
			clearTimeout(timer);
			props.alone && (isActive.value = false);
			props.onChange(e, { ...options, context: instance });
		};

		/**
		 * 触发节点已被移除（如列表按 key 重新渲染、调用方卸载）：不再定位，直接关闭
		 * 否则弹层残留，且按全 0 的位置跳到页面左上角；移除的节点也不会再触发 mouseleave
		 */
		let isTriggerRemoved = false;
		const handleTriggerRemoved = () => {
			if (isTriggerRemoved) return;
			isTriggerRemoved = true;
			close({}, { visible: false, immediate: true });
		};

		// 弹层尺寸（上次计算后），见 handlePopupResize
		let popupSize = '';
		// 指针在弹层内时，交叉轴保持上次的位置（相对触发节点），尺寸变小时补足到按方向算出的位置，见 getPopupStyle 的 keep；移出后按当前尺寸重新对齐
		// 如贴边靠右的 Cascader 收起列：左缘不动、空出的部分由弹层的底色占满，内容不在指针下平移（否则指针下换了一项，又引起展开 / 收起）
		let isPointerIn = false;
		let keptEdge: number | undefined;
		// 上次计算是否保持了位置或补足了尺寸：移出时只在此时重新计算
		let isHeld = false;
		const getPopupSize = () => `${vnode.el.offsetWidth}x${vnode.el.offsetHeight}`;

		/**
		 * 滚动、尺寸变化时同步计算，与滚动同一帧生效
		 * 	- scroll 事件每帧最多派发一次，ResizeObserver 在绘制前回调，本身已与帧对齐
		 * 	- 不节流：高刷屏（如 120Hz）下 scroll 间隔不足 16ms，被推迟的计算落在绘制之后，弹层先随页面移动一帧再被拉回（贴边修正时尤为明显）
		 */
		const setPopupStyle = () => {
			if (!vnode.el) return;
			if (!props.triggerElement!.isConnected) {
				handleTriggerRemoved();
				return;
			}

			// 补足的尺寸先去掉：方向与上限按内容的实际尺寸计算
			const container = containerRef.value!;
			const { style } = container;
			(style.minWidth || style.minHeight) && (style.minWidth = style.minHeight = '');

			const triggerEl = getHackContainer();
			const triggerRect = triggerEl.getBoundingClientRect();
			const { hidden, viewport, boundary } = getClip(scrollers, triggerRect);

			const mount = getMount(vnode.el, props.triggerElement as Element);
			const rect = getRect({ mount, triggerEl, el: vnode.el, hidden });

			// 挂在 body 上的 hover 弹层（提示等）只按视口翻转：不受容器裁剪，而朝下翻转会挡住向下移动的鼠标（如 Table 前几行）
			// 其余弹层按容器可视区翻转：click 弹层（下拉）尽量留在容器内，挂在容器内的弹层会被容器裁剪
			const fit = () => getFitPos({
				triggerEl,
				el: vnode.el,
				placement: props.placement,
				boundary: props.hover && mount === 'body' ? viewport : boundary
			});
			// 容器尺寸不超过实际方向所在一侧的可用空间
			const { placement: result, reached } = fitMaxSize(container, {
				scroller: scrollerRef.value?.wrapper,
				el: vnode.el,
				placement: props.placement,
				triggerRect,
				fit
			});
			isReached.value = reached;

			const { wrapperStyle: $wrapperStyle, arrowStyle: $arrowStyle, edge, fill, vertical, held } = getPopupStyle({
				rect,
				el: vnode.el,
				placement: result,
				keep: isPointerIn ? keptEdge : void 0,
				keepEnd: props.keepEdge === 'end'
			});
			keptEdge = edge;
			isHeld = held;
			// 触发节点滚出滚动容器可视区时隐藏（不关闭），滚回后恢复
			hidden && ($wrapperStyle.visibility = 'hidden');

			// 结果不变时不赋新对象，避免滚动时每帧重新渲染弹层内容
			fitPos.value = result;
			isEqual(wrapperStyle.value, $wrapperStyle) || (wrapperStyle.value = $wrapperStyle);
			isEqual(arrowStyle.value, $arrowStyle) || (arrowStyle.value = $arrowStyle);
			// autoWidth 为 false 时与触发节点同宽
			const width = props.autoWidth ? 'auto' : `${triggerEl.getBoundingClientRect().width}px`;
			wrapperW.value.width !== width && (wrapperW.value = { width });

			// 补足的尺寸最后直接写入容器：此前的读取都不必重新布局；去掉、补回在同一次计算内完成，尺寸不变时不触发 Resize
			// 补足后的尺寸可由当前尺寸推出（最小尺寸优先于上限），不再读取
			const { offsetWidth, offsetHeight } = vnode.el;
			if (fill) {
				vertical
					? (style.minWidth = `${container.offsetWidth + fill}px`)
					: (style.minHeight = `${container.offsetHeight + fill}px`);
			}
			popupSize = vertical ? `${offsetWidth + fill}x${offsetHeight}` : `${offsetWidth}x${offsetHeight + fill}`;
		};

		let isPressMouse = false;
		const handleTriggerChange = (e: Event) => {
			const visible = e.type === 'mouseenter';

			timer && clearTimeout(timer);
			timer = setTimeout(() => {
				isActive.value = visible;
				props.onChange(e, { visible, context: instance });
			}, 200);
		};

		const handleMouseDown = (e: MouseEvent) => {
			props.keepFocus && keepFocus(e);
			!props.hover && (isPressMouse = true);
		};

		/**
		 * 不会销毁的两种情况
		 * 1. 在容器内的点击（含触发节点在容器内的子弹层，如内容区内嵌的 Select 下拉）
		 * 2. 内部按下，外部释放
		 * @param e ~
		 */
		const handleClick = (e: Event) => {
			const isIn = isInArea(e, vnode.el);
			const isPress = isPressMouse;

			isPressMouse = false;
			if (isIn || isPress) {
				return;
			}

			close(e);
		};

		const handleChange = (e: Event, { visible }) => {
			props.alone && handleTriggerChange(e);
			!props.alone && props.onChange(e, { visible, context: instance });
		};

		// 指针进出弹层：保持 / 释放交叉轴的位置（见 isPointerIn），hover 弹层同时控制显示
		const handleMouseEnter = (e: MouseEvent) => {
			isPointerIn = true;
			props.hover && handleChange(e, { visible: true });
		};

		const handleMouseLeave = (e: MouseEvent) => {
			isPointerIn = false;
			isHeld && setPopupStyle();
			props.hover && handleChange(e, { visible: false });
		};

		/**
		 * 动画执行后关闭
		 * 同时close兼容portal设计
		 */
		const handleRemove = () => {
			!instance.isUnmounted && (
				emit('close'),
				emit('portal-fulfilled')
			);
		};

		/**
		 * for alone, 方法直接调用
		 */
		const bindEvents = () => {
			props.triggerElement!.addEventListener('mouseenter', handleTriggerChange);
			props.triggerElement!.addEventListener('mouseleave', handleTriggerChange);
		};
		const removeEvents = () => {
			props.triggerElement!.removeEventListener('mouseenter', handleTriggerChange);
			props.triggerElement!.removeEventListener('mouseleave', handleTriggerChange);
		};

		props.alone && props.hover && bindEvents();

		/**
		 * 滚动容器滚动时
		 * 	- hover 弹层立即关闭：跟随滚动会滑到静止的鼠标下并截住滚轮（如 Table 向上滚动），且此时用户在滚动而不是查看弹层
		 * 	- click 弹层（下拉）跟随重新定位
		 * @param e 原生 scroll 事件，或 Scroller 的滚动通知（{ target, currentTarget }）
		 */
		const handleScrollerScroll = (e: Event) => {
			if (!props.hover) {
				setPopupStyle();
			} else if (isActive.value) {
				close(e, { visible: false, immediate: true });
			}
		};

		/**
		 * 弹层自身的尺寸变化（如 Cascader 展开、图片加载）
		 * setPopupStyle 写入的内容区上限也会改变尺寸并回调这里（如贴边的弹层随滚动），与上次计算后一致时结果不变，跳过
		 */
		const handlePopupResize = () => {
			getPopupSize() !== popupSize && setPopupStyle();
		};

		// 打开期间影响位置的属性变化：DOM 更新后重新定位（内容、插槽的变化改变尺寸时由 Resize 处理）
		watch(
			() => [props.placement, props.arrow, props.autoWidth, props.portalStyle, props.scrollable, props.keepEdge],
			// 方向、内容的排布变化后保持的一边可能不同，不再沿用
			(v, old) => isEqual(v, old) || (keptEdge = void 0, setPopupStyle()),
			{ flush: 'post' }
		);

		onMounted(() => {
			isActive.value = true;
			// 登记触发节点，供外层弹层判断点击区域
			setTrigger(vnode.el, props.triggerElement as Element);
			// 捕获阶段执行
			!props.hover && document.addEventListener('click', handleClick, true);
			// 监听body的滚动
			document.addEventListener('scroll', setPopupStyle);
			// 可视区变化（移动端软键盘弹出、收起，双指缩放）：布局视口不变、不一定触发 scroll / resize，按可视区重新定位，见 use-pos 的 getViewport
			window.visualViewport?.addEventListener('resize', setPopupStyle);
			window.visualViewport?.addEventListener('scroll', setPopupStyle);
			// 监听触发节点所在滚动容器的滚动（逐层向上，不含 window，window 由 document 的 scroll 处理），滚动时的处理见 handleScrollerScroll
			// 如 Modal、Table、Scroller；Scroller 订阅其滚动通知，其余监听原生 scroll，见 ScrollerManager.subscribe
			({ scrollers, off: unbindScrollers } = ScrollerManager.subscribe(props.triggerElement?.parentNode, handleScrollerScroll));
			// 监听触发节点的Resize（节点被移除时尺寸变为 0 也会回调，见 handleTriggerRemoved）
			Resize.on(props.triggerElement as any, setPopupStyle);
			// 监听弹层的Resize（如 Cascader 展开、图片加载）；弹层节点每次新建，首次回调即完成挂载后的定位
			Resize.on(vnode.el, handlePopupResize);

			props.onReady && props.onReady();
		});

		onUnmounted(() => {
			clearTimeout(timer);
			!props.hover && document.removeEventListener('click', handleClick, true);
			document.removeEventListener('scroll', setPopupStyle);
			window.visualViewport?.removeEventListener('resize', setPopupStyle);
			window.visualViewport?.removeEventListener('scroll', setPopupStyle);
			unbindScrollers();
			Resize.off(props.triggerElement as any, setPopupStyle);
			Resize.off(vnode.el, handlePopupResize);

			props.alone && props.hover && removeEvents();
		});

		expose({
			isActive,
			toggle(v?: boolean) {
				v = typeof v === 'boolean' ? v : !isActive.value;
				isActive.value = v;
			},
			// 触发节点只移动、尺寸不变时（滚动与 Resize 之外），由调用方触发重新定位
			update: setPopupStyle
		});
		// 固定区（header / footer）：没有渲染出内容时不输出外层节点
		const renderFixed = (name: 'header' | 'footer') => {
			const nodes = slots[name]?.();
			return hasContent(nodes) && (<div class={`vc-popover-wrapper__${name}`}>{nodes}</div>);
		};

		return () => {
			const content = (<Customer render={slots.content || props.content} />);

			return (
				<TransitionScale
					mode={props.animation || 'part'}
					duration={{ enter: 300, leave: 150 }}
					onAfterLeave={handleRemove}
				>
					<div
						{...attrs}
						vShow={isActive.value}
						style={[wrapperStyle.value, wrapperW.value, props.portalStyle]}
						class={[wrapperClasses.value, props.portalClass, 'vc-popover-wrapper']}
						onMousedown={handleMouseDown}
						onMouseenter={handleMouseEnter}
						onMouseleave={handleMouseLeave}
					>
						<div ref={containerRef} class={[themeClasses.value, 'vc-popover-wrapper__container']}>
							{renderFixed('header')}
							{
								props.scrollable
									? (
											<Scroller
												{...props.scrollerOptions}
												ref={scrollerRef}
												wrapperClass={[
													'vc-popover-wrapper__content',
													{ 'is-limited': isLimited.value },
													props.scrollerOptions?.wrapperClass
												] as any}
												showBar={(isReached.value || isLimited.value) && props.scrollerOptions?.showBar !== false}
											>
												{content}
											</Scroller>
										)
									: <div class="vc-popover-wrapper__content is-unscrollable">{content}</div>
							}
							{renderFixed('footer')}
						</div>
						{
							props.arrow && (
								<div
									style={arrowStyle.value}
									class={[themeClasses.value, posClasses.value, 'vc-popover-wrapper__arrow']}
								/>
							)
						}
					</div>
				</TransitionScale>

			);
		};
	}
});

export const PopoverPortal = new Portal(PopoverView, { leaveDelay: 0 });
