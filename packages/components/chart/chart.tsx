/** @jsxImportSource vue */

import { defineComponent, shallowRef, getCurrentInstance, onMounted, onUnmounted, watch, toRaw } from 'vue';
import type { WatchStopHandle } from 'vue';
import { debounce, isEqual } from 'lodash-es';
import { Resize } from '@deot/helper-resize';
import { useAttrs } from '@deot/vc-hooks';
import { IntersectionManager } from '../intersection/core/manager';
import { getScroller } from '../scroller/utils';
import { Spin } from '../spin';
import { VcInstance } from '../vc/index';
import { echartsProvider } from './provider/echarts';
import type { ChartHandle } from './provider/types';
import { props as chartProps } from './chart-props';
import { defineEvents } from '../_internal/events';
import type { DefaultSlots } from '../_internal/slots';

interface Events {
	ready: [payload: { instance: any; dependencies: Record<string, any> }];
}

const emits = defineEvents<Events>({ ready: null });

const COMPONENT_NAME = 'vc-chart';

// 监听名还原为事件原名：onLegendselectchanged → legendselectchanged，onElement:click → element:click
const toEventName = (key: string) => key.charAt(2).toLowerCase() + key.slice(3);

export const Chart = defineComponent({
	name: COMPONENT_NAME,
	inheritAttrs: false,
	props: chartProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, { emit, slots, expose }) {
		const instance = getCurrentInstance()!;
		// 监听交给图表库；class、style 与其余属性落到根节点
		const its = useAttrs({ merge: false });

		const current = shallowRef<HTMLElement>();
		const handle = shallowRef<ChartHandle | null>(null);
		const chart = shallowRef<any>(null);

		// 已挂载，且不是 lazy 或已进入可视区
		let active = false;
		// 创建的序号：销毁或重建时递增，使进行中的创建作废
		let creating = 0;
		let pending = false;
		// 创建期间 options 发生过变化
		let dirty = false;
		// 上次交给 Provider 的尺寸
		let size = { width: 0, height: 0 };
		let resizeHandler: any;
		// 绑定尺寸监听的节点：卸载时模板 ref 已置空，解绑要用绑定时的节点
		let resizeTarget: HTMLElement | undefined;
		const offEvents = new Map<string, () => void>();

		const getSize = () => ({ width: current.value!.clientWidth, height: current.value!.clientHeight });
		const hasSize = () => !!(current.value!.clientWidth && current.value!.clientHeight);

		const getProvider = () => props.provider || VcInstance.options.Chart?.provider || echartsProvider;

		/**
		 * 按当前监听绑定 / 解绑图表库事件；处理函数在触发时读取，替换处理函数无需重新绑定
		 */
		const bindEvents = () => {
			const listeners = handle.value ? (its.value.listeners || {}) : {};
			offEvents.forEach((off, key) => {
				if (listeners[key]) return;
				off();
				offEvents.delete(key);
			});
			if (!handle.value) return;

			Object.keys(listeners).forEach((key) => {
				if (offEvents.has(key)) return;
				offEvents.set(key, handle.value!.on(toEventName(key), (...args: any[]) => {
					const listener = its.value.listeners?.[key];
					// 同名监听合并时为数组
					[].concat(listener as any || []).forEach((fn: any) => fn(...args));
				}));
			});
		};

		const syncLoading = () => {
			handle.value?.setLoading?.(props.loading, props.loadingOptions);
		};

		const applyTheme = () => {
			const target = handle.value;
			if (!target) return;
			target.setTheme
				? target.setTheme(toRaw(props.theme))
				// 不支持原地切换：重建
				: refresh();
		};

		const create = async () => {
			if (!active || handle.value || pending || instance.isUnmounted) return;
			// 容器为 0 尺寸（如祖先 display: none）时等首次有尺寸再创建，入场动画随之正常播放；关闭 resize 时无从得知，直接创建
			if (props.resize !== false && !hasSize()) return;

			const id = ++creating;
			pending = true;
			dirty = false;
			// 响应式 options 先取原始对象：图表库通常会深拷贝配置，经 Proxy 拷贝大数据很慢
			const options = toRaw(props.options) || {};
			const theme = toRaw(props.theme);
			const initial = getSize();

			let target: ChartHandle;
			try {
				target = await getProvider()({
					el: current.value!,
					...initial,
					options,
					theme,
					initOptions: toRaw(props.initOptions)
				});
			} finally {
				id === creating && (pending = false);
			}

			// 创建期间已卸载或已被销毁 / 重建：作废，否则实例建在游离节点上且永远不会释放
			if (id !== creating || instance.isUnmounted) {
				target.destroy();
				return;
			}

			handle.value = target;
			chart.value = target.instance;
			size = initial;

			// 创建期间的变化
			const latest = toRaw(props.options) || {};
			(dirty || latest !== options) && target.update(latest, { replace: latest !== options });
			if (!isEqual(toRaw(props.theme), theme)) {
				applyTheme();
				if (handle.value !== target) return;
			}

			bindEvents();
			props.loading && syncLoading();

			// 每次创建实例都通知（含 options 晚到、refresh 重建），避免外部持有已销毁的实例
			emit('ready', {
				instance: target.instance,
				dependencies: target.dependencies
			});
		};

		const destroy = () => {
			creating++;
			pending = false;

			const target = handle.value;
			if (!target) return;

			handle.value = null;
			bindEvents();
			chart.value = null;
			target.destroy();
		};

		const refresh = () => {
			if (!handle.value && !pending) return;

			destroy();
			create();
		};

		const handleResize = () => {
			// 0 尺寸（被 KeepAlive 移出 DOM、display: none）直接忽略，恢复后再与上次的尺寸比较
			if (!hasSize()) return;
			if (!handle.value) {
				// 有 options 才创建；manualUpdate 下同样以初始 options 为准
				props.options && create();
				return;
			}

			const next = getSize();
			if (next.width === size.width && next.height === size.height) return;
			size = next;
			handle.value.resize(next);
		};

		const unbindResize = () => {
			if (!resizeHandler) return;
			Resize.off(resizeTarget!, resizeHandler);
			resizeHandler.cancel?.();
			resizeHandler = null;
			resizeTarget = void 0;
		};

		const bindResize = () => {
			unbindResize();
			if (!active || props.resize === false) return;

			resizeHandler = props.resize === 0 || props.resize === true
				? handleResize
				: debounce(handleResize, props.resize, { leading: true });
			resizeTarget = current.value!;
			Resize.on(resizeTarget, resizeHandler);
		};

		// options 的监听策略随 manualUpdate / watchShallow 切换，无需重建实例
		let stopOptions: WatchStopHandle | undefined;
		const watchOptions = () => {
			stopOptions?.();
			stopOptions = undefined;
			if (props.manualUpdate) return;

			stopOptions = watch(
				() => props.options,
				(val, oldVal) => {
					if (!handle.value) {
						// 创建中：记下，创建完成后补一次；未创建：有配置时创建，清空配置等同于传入空对象
						pending ? (dirty = true) : val && create();
						return;
					}
					handle.value.update(toRaw(val) || {}, { replace: val !== oldVal });
				},
				{ deep: !props.watchShallow }
			);
		};
		watchOptions();

		watch(
			() => props.manualUpdate,
			(v) => {
				watchOptions();
				// 切回自动更新时同步一次当前 options
				!v && handle.value?.update(toRaw(props.options) || {}, { replace: true });
			}
		);
		watch(() => props.watchShallow, watchOptions);

		// flush: 'post' 保证排在 options 的 watch 之后：ECharts 的 setTheme 会吸收挂起的 lazyUpdate，同时变化只渲染一次
		watch(() => props.theme, applyTheme, { deep: true, flush: 'post' });

		watch(() => props.resize, () => {
			bindResize();
			// 已有实例：尺寸可能在关闭期间变化，补一次比较；还没有实例：关闭 resize 后不再等尺寸，直接创建
			handle.value ? handleResize() : props.options && create();
		});

		// 模板里内联的对象（如 :init-options="{ renderer }"）每次渲染都是新引用，值相同时不重建
		watch(
			() => props.initOptions,
			(v, oldV) => !isEqual(v, oldV) && refresh(),
			{ deep: true }
		);
		watch(() => props.provider, refresh);

		watch(() => props.loading, syncLoading);
		// 内联对象每次渲染都是新引用：值相同时不重新显示加载态（会重启加载动画）
		watch(
			() => props.loadingOptions,
			(v, oldV) => props.loading && !isEqual(v, oldV) && syncLoading(),
			{ deep: true }
		);

		// 只在监听增减时重新绑定
		watch(() => Object.keys(its.value.listeners || {}).join('|'), bindEvents);

		const activate = () => {
			if (active) return;
			active = true;
			bindResize();
			props.options && create();
		};

		// lazy：进入可视区前不创建实例（图表库也不加载）；可见一次后即解除监听
		let offLazy: (() => void) | undefined;
		const unbindLazy = () => {
			offLazy?.();
			offLazy = void 0;
		};
		const bindLazy = () => {
			unbindLazy();
			if (active) return;
			if (!props.lazy || !IntersectionManager.supported) {
				activate();
				return;
			}

			// 从父节点开始找：自身是滚动容器时，参照的仍是外层
			const scroller = getScroller(current.value!.parentElement);
			offLazy = IntersectionManager.observe(current.value!, {
				root: scroller instanceof HTMLElement ? scroller : null,
				rootMargin: '200px',
				threshold: 0
			}, ({ visible }) => {
				if (!visible) return;
				unbindLazy();
				activate();
			});
		};

		watch(() => props.lazy, bindLazy);
		onMounted(bindLazy);

		expose({
			chart,
			refresh
		});

		onUnmounted(() => {
			unbindLazy();
			stopOptions?.();
			unbindResize();
			destroy();
		});

		return () => {
			// Provider 没有实现 setLoading：用 Spin 包裹空内容盖在图表上，延迟、蒙层、提示与过渡都交给 Spin
			const hasFallback = !!handle.value && !handle.value.setLoading;
			return (
				<div
					ref={current}
					class={['vc-chart', its.value.class]}
					style={[{ width: '100%', height: '100%' }, its.value.style as any]}
					{...its.value.attrs}
				>
					{ slots.default?.() }
					{
						hasFallback && (
							<Spin {...props.loadingOptions} loading={props.loading} class="vc-chart__loading">
								{{ default: () => null }}
							</Spin>
						)
					}
				</div>
			);
		};
	}
});
