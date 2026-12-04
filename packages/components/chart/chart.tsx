/** @jsxImportSource vue */

import { defineComponent, shallowRef, getCurrentInstance, onMounted, onUnmounted, watch, toRaw } from 'vue';
import type { WatchStopHandle } from 'vue';
import { debounce, isEqual } from 'lodash-es';
import { Resize } from '@deot/helper-resize';
import { IntersectionManager } from '../intersection/core/manager';
import { getScroller } from '../scroller/utils';
import { EVENTS } from './constants';
import { props as chartProps } from './chart-props';

const COMPONENT_NAME = 'vc-chart';

export const Chart = defineComponent({
	name: COMPONENT_NAME,
	props: chartProps,
	emits: [
		...EVENTS,
		'ready'
	],
	setup(props, { emit, slots, expose }) {
		const instance = getCurrentInstance()!;

		const current = shallowRef<HTMLElement>();
		const chart = shallowRef<any>(null);
		const echartsInstance = shallowRef<any>(null);

		let resizeHandler: any;

		const hasSize = () => !!(current.value!.clientWidth && current.value!.clientHeight);

		const emitReady = () => {
			emit('ready', {
				instance: chart.value,
				dependencies: {
					echarts: echartsInstance.value
				}
			});
		};

		const init = () => {
			if (chart.value || !echartsInstance.value || instance.isUnmounted) return;
			// 容器为 0 尺寸（如祖先 display: none）时等首次有尺寸再创建，入场动画随之正常播放；关闭 resize 时无从得知，直接创建
			if (props.resize !== false && !hasSize()) return;

			chart.value = echartsInstance.value.init(current.value, props.theme, props.initOptions);
			if (props.group) {
				chart.value.group = props.group;
			}

			// 响应式 options 先取原始对象：echarts 会深拷贝 option，经 Proxy 拷贝大数据很慢
			chart.value.setOption(toRaw(props.options) || {}, true);

			EVENTS.forEach((event) => {
				chart.value.on(event, (params: any) => {
					emit(event, params);
				});
			});

			props.loading && syncLoading();

			// 每次创建实例都通知（含 options 晚到、refresh 重建），避免外部持有已销毁的实例
			emitReady();
		};

		const syncLoading = () => {
			if (!chart.value) return;
			props.loading
				// showLoading 会把默认值写进传入的对象，传副本以免改动外部的 loadingOptions
				? chart.value.showLoading('default', { ...props.loadingOptions })
				: chart.value.hideLoading();
		};

		const destroy = () => {
			if (!chart.value) return;

			chart.value.dispose();
			chart.value = null;
		};

		const refresh = () => {
			if (!chart.value) return;

			destroy();
			init();
		};

		const handleResize = () => {
			// 0 尺寸（被 KeepAlive 移出 DOM、display: none）直接忽略，恢复后再与实例尺寸比较
			if (!hasSize()) return;
			if (!chart.value) {
				// 有 options 才创建；manualUpdate 下同样以初始 options 为准
				props.options && init();
				return;
			}

			const { clientWidth, clientHeight } = current.value!;
			if (clientWidth === chart.value.getWidth() && clientHeight === chart.value.getHeight()) return;
			chart.value.resize();
		};

		const unbindResize = () => {
			if (!resizeHandler) return;
			Resize.off(current.value!, resizeHandler);
			resizeHandler.cancel?.();
			resizeHandler = null;
		};

		const bindResize = () => {
			unbindResize();
			if (!echartsInstance.value || props.resize === false) return;

			resizeHandler = props.resize === 0 || props.resize === true
				? handleResize
				: debounce(handleResize, props.resize, { leading: true });
			Resize.on(current.value!, resizeHandler);
		};

		watch(
			() => props.group,
			(v) => {
				chart.value && (chart.value.group = v);
			}
		);

		// options 的监听策略随 manualUpdate / watchShallow 切换，无需重建实例
		let stopOptions: WatchStopHandle | undefined;
		const watchOptions = () => {
			stopOptions?.();
			stopOptions = undefined;
			if (props.manualUpdate) return;

			stopOptions = watch(
				() => props.options,
				(val, oldVal) => {
					// 未初始化（如 echarts 仍在加载）时只在有配置时初始化；清空配置等同于传入空对象
					if (!chart.value) {
						val && init();
						return;
					}
					// lazyUpdate：渲染推迟到下一帧，同一轮里的 setTheme 会吸收这次挂起的更新，只渲染一次
					chart.value.setOption(toRaw(val) || {}, { notMerge: val !== oldVal, lazyUpdate: true });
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
				!v && chart.value && chart.value.setOption(toRaw(props.options) || {}, { notMerge: true, lazyUpdate: true });
			}
		);
		watch(() => props.watchShallow, watchOptions);

		// flush: 'post' 保证排在 options 的 watch 之后
		watch(
			() => props.theme,
			(v) => {
				if (!chart.value) return;
				// echarts >= 6 原地切换主题；更早的版本只能重建
				typeof chart.value.setTheme === 'function'
					? chart.value.setTheme(v || 'default')
					: refresh();
			},
			{ deep: true, flush: 'post' }
		);

		watch(() => props.resize, () => {
			bindResize();
			// 已有实例：尺寸可能在关闭期间变化，补一次比较；还没有实例：关闭 resize 后不再等尺寸，直接创建
			chart.value ? handleResize() : props.options && init();
		});

		// 模板里内联的对象（如 :init-options="{ renderer }"）每次渲染都是新引用，值相同时不重建
		watch(
			() => props.initOptions,
			(v, oldV) => !isEqual(v, oldV) && refresh(),
			{ deep: true }
		);

		watch(() => props.loading, syncLoading);
		// 内联对象每次渲染都是新引用：值相同时不重新 showLoading（会重启加载动画）
		watch(
			() => props.loadingOptions,
			(v, oldV) => props.loading && !isEqual(v, oldV) && syncLoading(),
			{ deep: true }
		);

		let loaded = false;
		const load = async () => {
			if (loaded) return;
			loaded = true;

			const echarts = (window as any).echarts || await import('echarts');
			// 加载期间已卸载：不再创建实例，否则实例建在游离节点上且永远不会 dispose
			if (instance.isUnmounted) return;
			echartsInstance.value = echarts.default || echarts;

			bindResize();
			props.options && init();
			// 依赖已就绪但没有创建实例（无 options 或容器为 0 尺寸）时也通知一次；之后创建实例时会再次发出
			!chart.value && emitReady();
		};

		// lazy：进入可视区前不加载 echarts，也不创建实例；可见一次后即解除监听
		let offLazy: (() => void) | undefined;
		const unbindLazy = () => {
			offLazy?.();
			offLazy = void 0;
		};
		const bindLazy = () => {
			unbindLazy();
			if (loaded) return;
			if (!props.lazy || !IntersectionManager.supported) {
				load();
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
				load();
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
			return (
				<div ref={current} class="vc-chart" style="width: 100%; height: 100%">
					{ slots.default?.() }
				</div>
			);
		};
	}
});
