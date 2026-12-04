/** @jsxImportSource vue */

import { defineComponent, shallowRef, getCurrentInstance, onMounted, onUnmounted, watch, toRaw } from 'vue';
import { debounce, isEqual } from 'lodash-es';
import { Resize } from '@deot/helper-resize';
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

		const chart = shallowRef<any>(null);
		const echartsInstance = shallowRef<any>(null);

		let resizeHandler: any;
		// 实例是否有过有效尺寸；在 0 尺寸容器中初始化的图表首次可见时重播一次入场动画
		let hasSize = false;

		const handleResize = () => {
			const el = instance.vnode.el as HTMLElement;
			const width = el.clientWidth;
			const height = el.clientHeight;
			// 0 尺寸（被 KeepAlive 移出 DOM、display: none）直接忽略，恢复后再与实例尺寸比较
			if (!chart.value || !width || !height) return;
			if (width === chart.value.getWidth() && height === chart.value.getHeight()) return;

			if (hasSize) {
				chart.value.resize();
				return;
			}

			hasSize = true;
			const option = chart.value.getOption();
			chart.value.clear();
			chart.value.resize();
			option && chart.value.setOption(option, true);
		};

		const unbindResize = () => {
			if (!resizeHandler) return;
			Resize.off(instance.vnode.el as any, resizeHandler);
			resizeHandler.cancel?.();
			resizeHandler = null;
		};

		const bindResize = () => {
			unbindResize();
			if (!chart.value || props.resize === false) return;

			resizeHandler = props.resize === 0 || props.resize === true
				? handleResize
				: debounce(handleResize, props.resize, { leading: true });
			Resize.on(instance.vnode.el as any, resizeHandler);
		};

		const emitReady = () => {
			emit('ready', {
				instance: chart.value,
				dependencies: {
					echarts: echartsInstance.value
				}
			});
		};

		const init = () => {
			if (chart.value || !echartsInstance.value || instance.isUnmounted) {
				return;
			}

			chart.value = echartsInstance.value.init(instance.vnode.el, props.theme, props.pluginOptions);
			if (props.group) {
				chart.value.group = props.group;
			}

			// 响应式 options 先取原始对象：echarts 会深拷贝 option，经 Proxy 拷贝大数据很慢
			chart.value.setOption(toRaw(props.options) || {}, true);
			// 用容器尺寸判断：0 尺寸时 zrender 会退回读取 computed style（如 100% → 100），getWidth() 不可靠
			const el = instance.vnode.el as HTMLElement;
			hasSize = !!(el.clientWidth && el.clientHeight);

			// expose ECharts events as custom events
			EVENTS.forEach((event) => {
				chart.value.on(event, (params) => {
					emit(event, params);
				});
			});

			bindResize();
			// 每次创建实例都通知（含 options 晚到、refresh 重建），避免外部持有已销毁的实例
			emitReady();
		};

		const destroy = () => {
			if (!chart.value) return;

			unbindResize();
			chart.value.dispose();
			chart.value = null;
		};

		const refresh = () => {
			if (!chart.value) return;

			destroy();
			init();
		};

		watch(
			() => props.group,
			(v) => {
				chart.value && (chart.value.group = v);
			}
		);

		if (!props.manualUpdate) {
			watch(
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
		}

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

		watch(() => props.resize, bindResize);

		// 模板里内联的对象（如 :plugin-options="{ renderer }"）每次渲染都是新引用，值相同时不重建
		const watched = ['pluginOptions', 'manualUpdate', 'watchShallow'];
		watched.forEach(prop => watch(
			() => props[prop],
			(v, oldV) => !isEqual(v, oldV) && refresh(),
			{ deep: true }
		));

		onMounted(async () => {
			const echarts = (window as any).echarts || await import('echarts');
			// 加载期间已卸载：不再创建实例，否则实例建在游离节点上且永远不会 dispose
			if (instance.isUnmounted) return;
			echartsInstance.value = echarts.default ? echarts.default : echarts;

			// 没有 options 时不创建实例，仍通知 echarts 已就绪；之后创建实例时会再次发出
			props.options ? init() : emitReady();
		});

		expose({
			chart,
			refresh
		});

		onUnmounted(destroy);
		return () => {
			return (
				<div class="vc-chart" style="width: 100%; height: 100%">
					{ slots?.default?.() }
				</div>
			);
		};
	}
});
