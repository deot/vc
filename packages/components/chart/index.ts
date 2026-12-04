import { Chart } from './chart.tsx';
import { echartsProvider } from './provider/echarts';
import './style.scss';

export type { ChartProvider, ChartProviderContext, ChartHandle, ChartTheme } from './provider/types';
export type { ChartOptions } from './chart-props';

export {
	Chart,
	echartsProvider
};
