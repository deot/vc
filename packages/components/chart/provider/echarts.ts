import type { ChartProvider } from './types';

let loading: Promise<any> | undefined;

/**
 * 优先使用 window.echarts（可赋值为按需引入的 echarts/core 构建），否则动态导入完整的 echarts
 * @returns echarts
 */
const load = () => {
	const global = (window as any).echarts;
	if (global) return global;
	loading ||= import('echarts').then(module => (module as any).default || module);
	return loading;
};

/**
 * 内置的 ECharts Provider
 *
 * 事件：组件上监听的事件名原样交给 chart.on（ECharts 内部转小写）；以 zr: 开头的交给 zrender（如 `@zr:click` 监听空白处点击）
 * ECharts 6 派发的事件：
 * 	- 鼠标：click、dblclick、mousedown、mousemove、mouseup、mouseover、mouseout、globalout、contextmenu
 * 	- 图例：legendselectchanged、legendselected、legendunselected、legendselectall、legendinverseselect、legendscroll
 * 	- 选中与高亮：selectchanged、highlight、downplay；
 * 		已废弃但仍会派发：pieselectchanged、pieselected、pieunselected、mapselectchanged、mapselected、mapunselected
 * 	- 组件：datazoom、datarangeselected、timelinechanged、timelineplaychanged、restore、dataviewchanged、magictypechanged、
 * 		geoselectchanged、geoselected、geounselected、georoam、axisareaselected、focusnodeadjacency、unfocusnodeadjacency、
 * 		treeexpandandcollapse、brush、brushend、brushselected、globalcursortaken、showtip、hidetip、updateaxispointer
 * 	- 渲染：rendered、finished
 * @param context ~
 * @param context.el 图表容器
 * @param context.options 初始配置
 * @param context.theme 主题
 * @param context.initOptions echarts.init 的第三个参数
 * @returns ~
 */
export const echartsProvider: ChartProvider = async ({ el, options, theme, initOptions }) => {
	const echarts = await load();
	const chart = echarts.init(el, theme, initOptions);
	chart.setOption(options, true);

	return {
		instance: chart,
		dependencies: { echarts },
		// lazyUpdate：渲染推迟到下一帧，同一轮里的 setTheme 会吸收这次挂起的更新，只渲染一次
		update: (value, { replace }) => chart.setOption(value, { notMerge: replace, lazyUpdate: true }),
		// ECharts 自己读取容器尺寸
		resize: () => chart.resize(),
		on: (event, handler) => {
			const target = event.startsWith('zr:') ? chart.getZr() : chart;
			const name = event.startsWith('zr:') ? event.slice(3) : event;
			target.on(name, handler);
			return () => target.off(name, handler);
		},
		destroy: () => chart.dispose(),
		// ECharts 6 起支持原地切换；更早的版本不提供，组件会重建实例
		setTheme: typeof chart.setTheme === 'function'
			? value => chart.setTheme(value || 'default')
			: void 0,
		// showLoading 会把默认值写进传入的对象，传副本以免改动外部的 loadingOptions
		setLoading: (value, loadingOptions) => {
			value
				? chart.showLoading('default', { ...loadingOptions })
				: chart.hideLoading();
		}
	};
};
