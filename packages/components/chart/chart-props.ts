import type { ExtractPropTypes, PropType } from 'vue';

// echarts 是可选的 peer 依赖，这里不引用它的类型
export type ChartOptions = Record<string, any>;

// echarts.init 的第三个参数
export type ChartInitOptions = {
	renderer?: 'canvas' | 'svg';
	devicePixelRatio?: number;
	width?: number;
	height?: number;
	locale?: string | Record<string, any>;
	useDirtyRect?: boolean;
	useCoarsePointer?: boolean;
	pointerSize?: number;
	[key: string]: any;
};

export const props = {
	options: Object as PropType<ChartOptions>,
	initOptions: Object as PropType<ChartInitOptions>,
	theme: [String, Object] as PropType<string | Record<string, any>>,
	group: String,
	resize: {
		type: [Boolean, Number],
		default: 100
	},
	watchShallow: Boolean,
	manualUpdate: Boolean,
	loading: Boolean,
	// chart.showLoading('default', loadingOptions) 的第二个参数
	loadingOptions: Object as PropType<Record<string, any>>,
	// 进入所在滚动容器的可视区（含 200px 预加载距离）时才加载 echarts 并创建实例
	lazy: Boolean
};
export type Props = ExtractPropTypes<typeof props>;
