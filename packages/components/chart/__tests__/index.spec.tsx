// @vitest-environment jsdom

import { Chart } from '@deot/vc-components';
import { Resize } from '@deot/helper-resize';
import { IntersectionManager } from '../../intersection/core/manager';
import { mount } from '@vue/test-utils';
import * as echarts from 'echarts';
import { defineComponent, nextTick, ref, reactive, isReactive, toRaw } from 'vue';
import { vi, beforeEach, afterEach } from 'vitest';

// 捕获组件注册到 Resize 上的回调，便于手动触发 handleResize。
let resizeHandlers: Array<(...args: any[]) => any> = [];

const pieOptions = (value = 1) => ({
	series: [{
		type: 'pie',
		data: [{ name: 'A', value }]
	}]
});

const getExposedChart = (source: any) => {
	const vm = source?.vm || source?.value || source;
	const exposed = vm?.chart ?? vm?.$?.exposed?.chart;
	if (exposed?.__v_isRef) return exposed.value || null;
	return exposed || null;
};

const sleep = (ms = 0) => new Promise<void>(resolve => setTimeout(resolve, ms));

const mockClientSize = (el: any, size: number) => {
	Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => size });
	Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => size });
};

// 覆盖 jsdom 下始终为 0 的尺寸，让 getArea() 返回非 0 值。
const mockSize = (el: any, size: number) => {
	Object.defineProperty(el, 'offsetWidth', { configurable: true, get: () => size });
	Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => size });
	mockClientSize(el, size);
};

const mountChart = (options: any = {}) => {
	const wrapper = mount(Chart, {
		attachTo: document.body,
		...options
	});
	mockSize(wrapper.element, 200);
	return wrapper;
};

// 多次让出微任务，等待 onMounted 中的异步 import 及后续 nextTick 完成。
const flush = async () => {
	for (let i = 0; i < 5; i++) {
		await nextTick();
		await Promise.resolve();
		await sleep();
	}
};

beforeEach(() => {
	resizeHandlers = [];

	// Resize 依赖 ResizeObserver，jsdom 下 mock 掉并捕获回调，专注测试 chart 逻辑。
	vi.spyOn(Resize, 'on').mockImplementation((_el: any, fn: any) => {
		resizeHandlers.push(fn);
		return () => {};
	});
	vi.spyOn(Resize, 'off').mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
	delete (window as any).echarts;
});

describe('index.ts', () => {
	it('basic', () => {
		expect(typeof Chart).toBe('object');
	});

	it('create', () => {
		const wrapper = mount(() => (<Chart />));

		expect(wrapper.classes()).toContain('vc-chart');
	});

	it('render: 渲染默认插槽内容', () => {
		const wrapper = mount(() => (
			<Chart v-slots={{ default: () => <span class="inner">child</span> }} />
		));

		expect(wrapper.find('.inner').text()).toBe('child');
	});

	it('ready: 挂载后触发 ready 并携带 window.echarts 依赖', async () => {
		(window as any).echarts = echarts;
		const onReady = vi.fn();
		const wrapper = mountChart({
			attrs: { onReady }
		});
		await flush();

		expect(onReady).toHaveBeenCalledTimes(1);
		const payload = onReady.mock.calls[0][0];
		expect(payload.dependencies.echarts).toBe(echarts);

		wrapper.unmount();
	});

	it('无 options 时不初始化 echarts 实例', async () => {
		const wrapper = mountChart();
		await flush();

		expect(getExposedChart(wrapper)).toBeNull();
		expect(echarts.getInstanceByDom(wrapper.element as HTMLElement)).toBeUndefined();
		wrapper.unmount();
	});

	it('options: 挂载时初始化并 setOption', async () => {
		const onReady = vi.fn();
		const options = pieOptions(3);
		const wrapper = mountChart({
			props: {
				options
			},
			attrs: { onReady }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		expect(chart).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));
		expect(chart.getOption().series[0].type).toBe('pie');
		expect(chart.getOption().series[0].data[0].value).toBe(3);

		const payload = onReady.mock.calls[0][0];
		expect(payload.instance).toBe(chart);

		wrapper.unmount();
	});

	it('theme & initOptions: 透传给 echarts.init', async () => {
		const initOptions = { renderer: 'svg' };
		const wrapper = mountChart({
			props: {
				options: {},
				theme: 'dark',
				initOptions
			}
		});
		await flush();

		const chart = getExposedChart(wrapper);
		expect((chart as any)._theme.darkMode).toBe(true);
		expect(chart.getZr().painter.type).toBe('svg');

		wrapper.unmount();
	});

	it('group: 初始化时设置分组', async () => {
		const wrapper = mountChart({
			props: {
				options: {},
				group: 'g1'
			}
		});
		await flush();

		expect(getExposedChart(wrapper).group).toBe('g1');
		wrapper.unmount();
	});

	it('group: 变更后同步到 chart 实例', async () => {
		const group = ref('g1');
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart options={{}} group={group.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const chart = getExposedChart(wrapper.findComponent(Chart));
		expect(chart.group).toBe('g1');

		group.value = 'g2';
		await flush();

		expect(chart.group).toBe('g2');
		wrapper.unmount();
	});

	it('events: echarts 事件转发为组件事件', async () => {
		const onClick = vi.fn();
		const wrapper = mountChart({
			props: {
				options: {},
				onClick
			}
		});
		await flush();

		(getExposedChart(wrapper) as any).trigger('click', { name: 'a' });

		expect(onClick).toHaveBeenCalledWith({ name: 'a' });
		wrapper.unmount();
	});

	it('resize: 默认注册 Resize 监听', async () => {
		const wrapper = mountChart({
			props: { options: {} }
		});
		await flush();

		expect(Resize.on).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});

	it('resize=false: 不注册 Resize 监听', async () => {
		const wrapper = mountChart({
			props: {
				options: {},
				resize: false
			}
		});
		await flush();

		expect(Resize.on).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it('options 变更: chart 已存在时调用 setOption', async () => {
		const options = ref<any>(pieOptions(1));
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart options={options.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const chart = getExposedChart(wrapper.findComponent(Chart));
		const setOption = vi.spyOn(chart, 'setOption');

		const next = pieOptions(2);
		options.value = next;
		await flush();

		expect(setOption).toHaveBeenCalledWith(next, { notMerge: true, lazyUpdate: true });

		wrapper.unmount();
	});

	it('options 变更: chart 不存在时触发初始化', async () => {
		const options = ref<any>(undefined);
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart options={options.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		// 初始无 options，未初始化
		expect(getExposedChart(wrapper.findComponent(Chart))).toBeNull();

		options.value = { series: [] };
		await flush();

		expect(getExposedChart(wrapper.findComponent(Chart))).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));
		wrapper.unmount();
	});

	it('options 变更早于 echarts 加载时延迟初始化', async () => {
		const options = ref<any>(undefined);
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart options={options.value} />);
			}
		}));
		mockSize(wrapper.element, 200);

		options.value = { series: [] };
		await nextTick();

		expect(getExposedChart(wrapper.findComponent(Chart))).toBeNull();

		await flush();

		expect(getExposedChart(wrapper.findComponent(Chart))).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));
		wrapper.unmount();
	});

	it('manualUpdate: 不监听 options 变化', async () => {
		const options = ref<any>(pieOptions(1));
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart options={options.value} manualUpdate />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const chart = getExposedChart(wrapper.findComponent(Chart));
		const setOption = vi.spyOn(chart, 'setOption');

		options.value = pieOptions(2);
		await flush();

		// manualUpdate 下不会因 options 变化自动 setOption
		expect(setOption).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it('unmount: 销毁 chart 并移除 Resize 监听', async () => {
		const wrapper = mountChart({
			props: { options: {} }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		const dispose = vi.spyOn(chart, 'dispose');
		wrapper.unmount();

		expect(dispose).toHaveBeenCalledTimes(1);
		expect(Resize.off).toHaveBeenCalled();
	});

	it('refresh: 销毁旧实例并重新初始化', async () => {
		const chartRef = ref<any>();
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart ref={chartRef} options={{}} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const first = getExposedChart(chartRef);
		const dispose = vi.spyOn(first, 'dispose');

		chartRef.value.refresh();
		await flush();

		const second = getExposedChart(chartRef);
		expect(dispose).toHaveBeenCalledTimes(1);
		expect(second).not.toBe(first);
		expect(second).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));

		wrapper.unmount();
	});

	it('resize 触发: 0 尺寸直接忽略', async () => {
		const wrapper = mountChart({
			props: { options: pieOptions(), resize: 0 }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		const resize = vi.spyOn(chart, 'resize');
		const setOption = vi.spyOn(chart, 'setOption');

		// KeepAlive 停用：元素移出 DOM，尺寸为 0
		mockSize(wrapper.element, 0);
		resizeHandlers[0]();

		expect(resize).not.toHaveBeenCalled();
		expect(setOption).not.toHaveBeenCalled();

		// 再激活：尺寸与实例一致，不 resize、不重建
		mockSize(wrapper.element, 200);
		resizeHandlers[0]();

		expect(chart.getWidth()).toBe(200);
		expect(resize).not.toHaveBeenCalled();
		expect(setOption).not.toHaveBeenCalled();

		wrapper.unmount();
	});

	it('resize 触发: 尺寸与实例不同时才 resize', async () => {
		const wrapper = mountChart({
			props: { options: pieOptions(), resize: 0 }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		const resize = vi.spyOn(chart, 'resize');
		const setOption = vi.spyOn(chart, 'setOption');

		mockSize(wrapper.element, 300);
		resizeHandlers[0]();

		expect(resize).toHaveBeenCalledTimes(1);
		expect(setOption).not.toHaveBeenCalled();
		expect(chart.getWidth()).toBe(300);
		expect(chart.getHeight()).toBe(300);

		// 尺寸未再变化
		resizeHandlers[0]();
		expect(resize).toHaveBeenCalledTimes(1);

		wrapper.unmount();
	});

	it('0 尺寸容器: 首次有尺寸时才创建实例并发出 ready', async () => {
		const onReady = vi.fn();
		const wrapper = mount(Chart, {
			attachTo: document.body,
			props: { options: pieOptions(3), resize: 0 },
			attrs: { onReady }
		});
		await flush();

		// 依赖就绪但未创建实例
		expect(getExposedChart(wrapper)).toBeNull();
		expect(onReady).toHaveBeenCalledTimes(1);
		expect(onReady.mock.calls[0][0].instance).toBeNull();

		// 仍为 0 尺寸：继续等待
		resizeHandlers[0]();
		expect(getExposedChart(wrapper)).toBeNull();

		mockSize(wrapper.element, 200);
		resizeHandlers[0]();

		const chart = getExposedChart(wrapper);
		expect(chart).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));
		expect(chart.getWidth()).toBe(200);
		expect(chart.getOption().series[0].data[0].value).toBe(3);
		expect(onReady).toHaveBeenCalledTimes(2);
		expect(onReady.mock.calls[1][0].instance).toBe(chart);

		wrapper.unmount();
	});

	it('0 尺寸容器 + resize=false: 直接创建实例', async () => {
		const wrapper = mount(Chart, {
			attachTo: document.body,
			props: { options: pieOptions(), resize: false }
		});
		await flush();

		expect(getExposedChart(wrapper)).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));
		wrapper.unmount();
	});

	it('0 尺寸容器: resize 改为 false 时直接创建实例', async () => {
		const wrapper = mount(Chart, {
			attachTo: document.body,
			props: { options: pieOptions(), resize: 0 }
		});
		await flush();
		expect(getExposedChart(wrapper)).toBeNull();

		await wrapper.setProps({ resize: false });
		await flush();

		expect(getExposedChart(wrapper)).toBeTruthy();
		wrapper.unmount();
	});

	it('resize 为数字: 使用防抖注册监听', async () => {
		const wrapper = mountChart({
			props: {
				options: {},
				resize: 50
			}
		});
		await flush();

		// leading 防抖首次调用即触发 handleResize
		expect(resizeHandlers.length).toBe(1);
		const resize = vi.spyOn(getExposedChart(wrapper), 'resize');
		mockSize(wrapper.element, 300);
		resizeHandlers[0]();
		expect(resize).toHaveBeenCalledTimes(1);

		wrapper.unmount();
	});

	it('resize=true: 注册非防抖监听', async () => {
		const wrapper = mountChart({
			props: {
				options: {},
				resize: true
			}
		});
		await flush();

		expect(Resize.on).toHaveBeenCalledTimes(1);
		expect(resizeHandlers.length).toBe(1);

		wrapper.unmount();
	});

	it('window.echarts 不存在时动态 import echarts', async () => {
		delete (window as any).echarts;
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: {
				options: {}
			},
			attrs: { onReady }
		});
		for (let i = 0; i < 20; i++) {
			await nextTick();
			await Promise.resolve();
		}

		expect(onReady.mock.calls[0][0].dependencies.echarts).toBe(echarts);
		expect(getExposedChart(wrapper)).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));

		wrapper.unmount();
	});

	it('watchShallow: options 深层变化时使用浅监听', async () => {
		const options = ref<any>(pieOptions(1));
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart options={options.value} watchShallow />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const chart = getExposedChart(wrapper.findComponent(Chart));
		const setOption = vi.spyOn(chart, 'setOption');

		// 替换整个引用应触发 setOption
		options.value = pieOptions(2);
		await flush();

		expect(setOption).toHaveBeenCalled();
		wrapper.unmount();
	});

	it('theme 变化: 用 setTheme 原地切换，不重建实例', async () => {
		const chartRef = ref<any>();
		const theme = ref<string>();
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart ref={chartRef} options={{}} theme={theme.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const first = getExposedChart(chartRef);
		const setTheme = vi.spyOn(first, 'setTheme');

		theme.value = 'dark';
		await flush();

		expect(getExposedChart(chartRef)).toBe(first);
		expect(setTheme).toHaveBeenCalledWith('dark');
		expect((first as any)._theme.darkMode).toBe(true);

		// 去掉主题时回到默认主题
		theme.value = undefined;
		await flush();

		expect(setTheme).toHaveBeenLastCalledWith('default');
		expect((first as any)._theme.darkMode).toBeFalsy();

		wrapper.unmount();
	});

	it('options 与 theme 同时变化: 只渲染一次', async () => {
		const chartRef = ref<any>();
		const theme = ref<string>();
		const options = ref<any>(pieOptions(1));
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart ref={chartRef} options={options.value} theme={theme.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const chart = getExposedChart(chartRef);
		// echarts 每次 update 都会 restoreData 一次
		const update = vi.spyOn((chart as any)._scheduler, 'restoreData');

		options.value = pieOptions(2);
		theme.value = 'dark';
		await flush();
		await sleep(50);

		expect(update).toHaveBeenCalledTimes(1);
		expect(chart.getOption().series[0].data[0].value).toBe(2);
		expect((chart as any)._theme.darkMode).toBe(true);

		wrapper.unmount();
	});

	it('theme 变化: 实例没有 setTheme 时退回 refresh', async () => {
		const chartRef = ref<any>();
		const theme = ref<string>();
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart ref={chartRef} options={{}} theme={theme.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const first = getExposedChart(chartRef);
		// 模拟 echarts < 6
		(first as any).setTheme = undefined;

		theme.value = 'dark';
		await flush();

		const second = getExposedChart(chartRef);
		expect(second).not.toBe(first);
		expect((second as any)._theme.darkMode).toBe(true);

		wrapper.unmount();
	});

	it('resize 变化: 只重新绑定监听，不重建实例', async () => {
		const chartRef = ref<any>();
		const resize = ref<boolean | number>(100);
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart ref={chartRef} options={{}} resize={resize.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const first = getExposedChart(chartRef);
		expect(Resize.on).toHaveBeenCalledTimes(1);

		resize.value = false;
		await flush();
		expect(Resize.off).toHaveBeenCalledTimes(1);

		resize.value = true;
		await flush();
		expect(Resize.on).toHaveBeenCalledTimes(2);
		expect(getExposedChart(chartRef)).toBe(first);

		wrapper.unmount();
	});

	it('initOptions 内联对象值不变时不重建实例', async () => {
		const chartRef = ref<any>();
		const count = ref(0);
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart ref={chartRef} options={{}} initOptions={{ renderer: 'svg' }} data-count={count.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const first = getExposedChart(chartRef);

		count.value++;
		await flush();

		expect(getExposedChart(chartRef)).toBe(first);
		wrapper.unmount();
	});

	it('initOptions 变化触发 refresh 重建实例', async () => {
		const chartRef = ref<any>();
		const initOptions = ref<any>();
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart ref={chartRef} options={{}} initOptions={initOptions.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const first = getExposedChart(chartRef);

		initOptions.value = { renderer: 'svg' };
		await flush();

		const second = getExposedChart(chartRef);
		expect(second).not.toBe(first);
		expect(second.getZr().painter.type).toBe('svg');

		wrapper.unmount();
	});
});

describe('options 置空', () => {
	it('未初始化时置空不报错；已初始化时置空等同于清空', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const wrapper = mountChart({ props: { options: null as any } });
		await flush();

		await wrapper.setProps({ options: undefined });
		await flush();
		expect(error).not.toHaveBeenCalled();

		await wrapper.setProps({ options: pieOptions() });
		await flush();
		const chart = getExposedChart(wrapper);
		expect(chart).toBeTruthy();
		const setOption = vi.spyOn(chart, 'setOption');

		await wrapper.setProps({ options: null as any });
		await flush();
		expect(setOption).toHaveBeenLastCalledWith({}, { notMerge: true, lazyUpdate: true });
		expect(error).not.toHaveBeenCalled();
		wrapper.unmount();
	});
});

describe('实例生命周期', () => {
	it('manualUpdate / watchShallow 变化: 切换监听策略，不重建实例', async () => {
		const options = ref<any>(pieOptions(1));
		const manualUpdate = ref(true);
		const watchShallow = ref(false);
		const chartRef = ref<any>();
		const wrapper = mount(defineComponent({
			setup() {
				return () => (
					<Chart
						ref={chartRef}
						options={options.value}
						manualUpdate={manualUpdate.value}
						watchShallow={watchShallow.value}
					/>
				);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const chart = getExposedChart(chartRef);
		const setOption = vi.spyOn(chart, 'setOption');

		// 手动模式：不跟随
		options.value = pieOptions(2);
		await flush();
		expect(setOption).not.toHaveBeenCalled();

		// 切回自动：同步一次当前 options，此后跟随深层变化
		manualUpdate.value = false;
		await flush();
		expect(setOption).toHaveBeenCalledTimes(1);
		expect(setOption.mock.calls[0][0]).toBe(toRaw(options.value));

		options.value.series[0].data[0].value = 3;
		await flush();
		expect(setOption).toHaveBeenCalledTimes(2);

		// 浅监听：深层变化不再触发，替换引用仍触发
		watchShallow.value = true;
		await flush();
		options.value.series[0].data[0].value = 4;
		await flush();
		expect(setOption).toHaveBeenCalledTimes(2);

		options.value = pieOptions(5);
		await flush();
		expect(setOption).toHaveBeenCalledTimes(3);

		expect(getExposedChart(chartRef)).toBe(chart);
		wrapper.unmount();
	});

	it('echarts 加载完成前卸载：不创建实例、不注册 Resize', async () => {
		const wrapper = mount(Chart, {
			attachTo: document.body,
			props: { options: pieOptions() }
		});
		mockSize(wrapper.element, 200);
		const el = wrapper.element as HTMLElement;

		// 动态 import 尚未 resolve 时卸载
		wrapper.unmount();
		await flush();

		expect(echarts.getInstanceByDom(el)).toBeUndefined();
		expect(Resize.on).not.toHaveBeenCalled();
	});

	it('ready: options 晚到时随实例创建发出', async () => {
		const onReady = vi.fn();
		const wrapper = mountChart({
			attrs: { onReady }
		});
		await flush();

		await wrapper.setProps({ options: pieOptions() });
		await flush();

		const last = onReady.mock.calls.at(-1)![0];
		expect(last.instance).toBeTruthy();
		expect(last.instance).toBe(getExposedChart(wrapper));

		wrapper.unmount();
	});

	it('ready: refresh 重建后再次发出新实例', async () => {
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: { options: {} },
			attrs: { onReady }
		});
		await flush();

		const first = getExposedChart(wrapper);
		(wrapper.vm as any).refresh();
		await flush();

		const last = onReady.mock.calls.at(-1)![0];
		expect(last.instance).not.toBe(first);
		expect(last.instance).toBe(getExposedChart(wrapper));

		wrapper.unmount();
	});

	it('options 为响应式对象时以原始对象调用 setOption', async () => {
		const options = reactive<any>(pieOptions(1));
		const wrapper = mountChart({
			props: { options }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		const setOption = vi.spyOn(chart, 'setOption');
		options.series[0].data[0].value = 2;
		await flush();

		expect(setOption).toHaveBeenCalledTimes(1);
		expect(isReactive(setOption.mock.calls[0][0])).toBe(false);
		expect(setOption.mock.calls[0][0]).toBe(toRaw(options));

		wrapper.unmount();
	});
});

describe('loading', () => {
	it('创建实例时按 loading 显示加载态，变化时切换', async () => {
		const loadingOptions = { text: '加载中' };
		const wrapper = mountChart({
			props: { options: {}, loading: true, loadingOptions }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		const show = vi.spyOn(chart, 'showLoading');
		const hide = vi.spyOn(chart, 'hideLoading');
		// 创建时已显示：loading 组件存在
		expect((chart as any)._loadingFX).toBeTruthy();

		await wrapper.setProps({ loading: false });
		await flush();
		expect(hide).toHaveBeenCalledTimes(1);

		await wrapper.setProps({ loading: true });
		await flush();
		const [type, options] = show.mock.calls.at(-1)! as [string, any];
		expect(type).toBe('default');
		expect(options.text).toBe('加载中');
		expect(options).not.toBe(loadingOptions);
		// 不改动外部传入的对象
		expect(loadingOptions).toEqual({ text: '加载中' });

		wrapper.unmount();
	});

	it('loadingOptions 内联对象值不变时不重新 showLoading', async () => {
		const count = ref(0);
		const chartRef = ref<any>();
		const wrapper = mount(defineComponent({
			setup() {
				return () => (<Chart ref={chartRef} options={{}} loading loadingOptions={{ text: 'a' }} data-count={count.value} />);
			}
		}));
		mockSize(wrapper.element, 200);
		await flush();

		const show = vi.spyOn(getExposedChart(chartRef), 'showLoading');
		count.value++;
		await flush();
		expect(show).not.toHaveBeenCalled();

		wrapper.unmount();
	});
});

describe('lazy', () => {
	let listeners: Array<(change: any) => void>;
	let off: ReturnType<typeof vi.fn<() => void>>;

	beforeEach(() => {
		listeners = [];
		off = vi.fn<() => void>();
		vi.spyOn(IntersectionManager, 'supported', 'get').mockReturnValue(true);
		vi.spyOn(IntersectionManager, 'observe').mockImplementation((_el: any, _options: any, fn: any) => {
			listeners.push(fn);
			return off;
		});
	});

	it('进入可视区前不加载、不创建实例；可见后创建并解除监听', async () => {
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: { options: pieOptions(), lazy: true },
			attrs: { onReady }
		});
		await flush();

		expect(IntersectionManager.observe).toHaveBeenCalledTimes(1);
		expect((IntersectionManager.observe as any).mock.calls[0][1]).toMatchObject({ rootMargin: '200px', threshold: 0 });
		expect(getExposedChart(wrapper)).toBeNull();
		expect(onReady).not.toHaveBeenCalled();
		expect(Resize.on).not.toHaveBeenCalled();

		listeners[0]({ visible: false });
		await flush();
		expect(getExposedChart(wrapper)).toBeNull();

		listeners[0]({ visible: true });
		await flush();

		expect(off).toHaveBeenCalledTimes(1);
		expect(getExposedChart(wrapper)).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));
		expect(onReady).toHaveBeenCalledTimes(1);

		wrapper.unmount();
	});

	it('可见前卸载：取消监听，不创建实例', async () => {
		const wrapper = mountChart({
			props: { options: pieOptions(), lazy: true }
		});
		await flush();
		const el = wrapper.element as HTMLElement;

		wrapper.unmount();
		expect(off).toHaveBeenCalledTimes(1);
		expect(echarts.getInstanceByDom(el)).toBeUndefined();
	});

	it('lazy 改为 false 时立即加载', async () => {
		const wrapper = mountChart({
			props: { options: pieOptions(), lazy: true }
		});
		await flush();
		expect(getExposedChart(wrapper)).toBeNull();

		await wrapper.setProps({ lazy: false });
		await flush();

		expect(off).toHaveBeenCalledTimes(1);
		expect(getExposedChart(wrapper)).toBeTruthy();
		wrapper.unmount();
	});
});
