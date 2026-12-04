import type { ExtractPropTypes, PropType } from 'vue';
import type { ChartProvider, ChartTheme } from './provider/types';

// 由 Provider 解释的配置；图表库是可选依赖，这里不引用它们的类型
export type ChartOptions = Record<string, any>;

export const props = {
	// 图表库接入；不传时为 VcInstance.options.Chart.provider，再缺省为内置的 echartsProvider
	provider: Function as PropType<ChartProvider>,
	options: Object as PropType<ChartOptions>,
	// 创建实例时交给 Provider，如 ECharts 的 echarts.init 第三个参数（渲染器、像素比等）
	initOptions: Object as PropType<Record<string, any>>,
	theme: [String, Object] as PropType<ChartTheme>,
	resize: {
		type: [Boolean, Number],
		default: 100
	},
	watchShallow: Boolean,
	manualUpdate: Boolean,
	loading: Boolean,
	// Provider 实现了 setLoading 时作为它的参数（ECharts 为 showLoading 的第二个参数）；否则作为兜底 Spin 的属性
	loadingOptions: Object as PropType<Record<string, any>>,
	// 进入所在滚动容器的可视区（含 200px 预加载距离）时才创建实例（图表库也在此时加载）
	lazy: Boolean
};
export type Props = ExtractPropTypes<typeof props>;
