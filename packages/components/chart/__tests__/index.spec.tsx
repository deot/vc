// @vitest-environment jsdom

import { Chart, echartsProvider, VcInstance } from '@deot/vc-components';
import { Resize } from '@deot/helper-resize';
import { mount } from '@vue/test-utils';
import * as echarts from 'echarts';
import { defineComponent, nextTick, ref, reactive, isReactive, toRaw } from 'vue';
import { vi, beforeEach, afterEach } from 'vitest';
import { IntersectionManager } from '../../intersection/core/manager';

// 捕获组件注册到 Resize 上的回调，便于手动触发尺寸处理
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

// 多次让出任务，等待 Provider 的异步创建及后续 nextTick 完成
const flush = async () => {
	for (let i = 0; i < 5; i++) {
		await nextTick();
		await Promise.resolve();
		await sleep();
	}
};

// jsdom 下尺寸始终为 0：默认给所有元素 200，单个元素可再覆盖
const setDefaultSize = (size: number) => {
	['clientWidth', 'clientHeight', 'offsetWidth', 'offsetHeight'].forEach((key) => {
		Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => size });
	});
};

const mockSize = (el: any, width: number, height = width) => {
	Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => width });
	Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => height });
	Object.defineProperty(el, 'offsetWidth', { configurable: true, get: () => width });
	Object.defineProperty(el, 'offsetHeight', { configurable: true, get: () => height });
};

const mountChart = (options: any = {}) => mount(Chart, {
	attachTo: document.body,
	...options
});

/**
 * 记录调用的 Provider：handles 为每次创建的句柄
 * @param config ~
 * @param config.setTheme 是否实现 setTheme，默认 true
 * @param config.setLoading 是否实现 setLoading，默认 false
 * @param config.delay 创建前等待
 * @returns ~
 */
const createProvider = (config: { setTheme?: boolean; setLoading?: boolean; delay?: Promise<any> } = {}) => {
	const handles: any[] = [];
	const provider = vi.fn(async (context: any) => {
		config.delay && await config.delay;
		const listeners = new Map<string, Set<(...args: any[]) => void>>();
		const handle: any = {
			context,
			instance: { id: handles.length },
			dependencies: { fake: { name: 'fake' } },
			update: vi.fn(),
			resize: vi.fn(),
			destroy: vi.fn(),
			on: vi.fn((event: string, handler: any) => {
				!listeners.has(event) && listeners.set(event, new Set());
				listeners.get(event)!.add(handler);
				return () => listeners.get(event)!.delete(handler);
			}),
			trigger: (event: string, ...args: any[]) => listeners.get(event)?.forEach(fn => fn(...args)),
			listeners
		};
		config.setTheme !== false && (handle.setTheme = vi.fn());
		config.setLoading && (handle.setLoading = vi.fn());
		handles.push(handle);
		return handle;
	});
	return { provider, handles };
};

beforeEach(() => {
	resizeHandlers = [];
	setDefaultSize(200);

	// Resize 依赖 ResizeObserver，jsdom 下 mock 掉并捕获回调
	vi.spyOn(Resize, 'on').mockImplementation((_el: any, fn: any) => {
		resizeHandlers.push(fn);
		return () => {};
	});
	vi.spyOn(Resize, 'off').mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
	['clientWidth', 'clientHeight', 'offsetWidth', 'offsetHeight'].forEach((key) => {
		delete (HTMLElement.prototype as any)[key];
	});
	delete (window as any).echarts;
	VcInstance.options.Chart!.provider = void 0;
});

describe('基础', () => {
	it('basic', () => {
		expect(typeof Chart).toBe('object');
		expect(typeof echartsProvider).toBe('function');
	});

	it('render: 渲染默认插槽内容', () => {
		const wrapper = mount(() => (
			<Chart v-slots={{ default: () => <span class="inner">child</span> }} />
		));

		expect(wrapper.classes()).toContain('vc-chart');
		expect(wrapper.find('.inner').text()).toBe('child');
	});

	it('attrs: class、style 与属性落到根节点，监听不绑定到 DOM', async () => {
		const onClick = vi.fn();
		const wrapper = mountChart({
			attrs: { 'class': 'custom', 'style': { height: '300px' }, 'data-id': 'a', onClick }
		});
		await flush();

		const el = wrapper.element as HTMLElement;
		expect(el.classList.contains('custom')).toBe(true);
		expect(el.style.height).toBe('300px');
		expect(el.style.width).toBe('100%');
		expect(el.getAttribute('data-id')).toBe('a');

		el.click();
		expect(onClick).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it('无 options 时不创建实例', async () => {
		const { provider } = createProvider();
		const wrapper = mountChart({ props: { provider } });
		await flush();

		expect(provider).not.toHaveBeenCalled();
		expect(getExposedChart(wrapper)).toBeNull();
		wrapper.unmount();
	});
});

describe('echartsProvider', () => {
	it('挂载时创建实例并 setOption，ready 携带实例与 window.echarts', async () => {
		(window as any).echarts = echarts;
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: { options: pieOptions(3) },
			attrs: { onReady }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		expect(chart).toBe(echarts.getInstanceByDom(wrapper.element as HTMLElement));
		expect(chart.getOption().series[0].data[0].value).toBe(3);
		expect(onReady).toHaveBeenCalledTimes(1);
		expect(onReady.mock.calls[0][0]).toEqual({ instance: chart, dependencies: { echarts } });

		wrapper.unmount();
	});

	it('window.echarts 不存在时动态导入 echarts', async () => {
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: { options: {} },
			attrs: { onReady }
		});
		await flush();

		expect(onReady.mock.calls[0][0].dependencies.echarts).toBe(echarts);
		wrapper.unmount();
	});

	it('theme 与 initOptions 透传给 echarts.init', async () => {
		const wrapper = mountChart({
			props: { options: {}, theme: 'dark', initOptions: { renderer: 'svg' } }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		expect((chart as any)._theme.darkMode).toBe(true);
		expect(chart.getZr().painter.type).toBe('svg');
		wrapper.unmount();
	});

	it('options 变化: 以原始对象 lazyUpdate 调用 setOption', async () => {
		const options = ref<any>(pieOptions(1));
		const wrapper = mount(defineComponent({
			setup: () => () => <Chart options={options.value} />
		}));
		await flush();

		const chart = getExposedChart(wrapper.findComponent(Chart));
		const setOption = vi.spyOn(chart, 'setOption');

		options.value = pieOptions(2);
		await flush();
		expect(setOption).toHaveBeenLastCalledWith(toRaw(options.value), { notMerge: true, lazyUpdate: true });
		expect(isReactive(setOption.mock.calls[0][0])).toBe(false);

		// 深层变化：合并
		options.value.series[0].data[0].value = 3;
		await flush();
		expect(setOption).toHaveBeenLastCalledWith(toRaw(options.value), { notMerge: false, lazyUpdate: true });

		wrapper.unmount();
	});

	it('options 置空: 等同于清空', async () => {
		const wrapper = mountChart({ props: { options: pieOptions() } });
		await flush();

		const setOption = vi.spyOn(getExposedChart(wrapper), 'setOption');
		await wrapper.setProps({ options: null as any });
		await flush();

		expect(setOption).toHaveBeenLastCalledWith({}, { notMerge: true, lazyUpdate: true });
		wrapper.unmount();
	});

	it('theme 变化: setTheme 原地切换，去掉主题时回到默认', async () => {
		const wrapper = mountChart({ props: { options: {} } });
		await flush();

		const chart = getExposedChart(wrapper);
		const setTheme = vi.spyOn(chart, 'setTheme');

		await wrapper.setProps({ theme: 'dark' });
		await flush();
		expect(getExposedChart(wrapper)).toBe(chart);
		expect(setTheme).toHaveBeenLastCalledWith('dark');
		expect((chart as any)._theme.darkMode).toBe(true);

		await wrapper.setProps({ theme: undefined });
		await flush();
		expect(setTheme).toHaveBeenLastCalledWith('default');
		expect((chart as any)._theme.darkMode).toBeFalsy();

		wrapper.unmount();
	});

	it('options 与 theme 同时变化: 只渲染一次', async () => {
		const wrapper = mountChart({ props: { options: pieOptions(1) } });
		await flush();

		const chart = getExposedChart(wrapper);
		// echarts 每次 update 都会 restoreData 一次
		const update = vi.spyOn((chart as any)._scheduler, 'restoreData');

		await wrapper.setProps({ options: pieOptions(2), theme: 'dark' });
		await flush();
		await sleep(50);

		expect(update).toHaveBeenCalledTimes(1);
		expect(chart.getOption().series[0].data[0].value).toBe(2);
		expect((chart as any)._theme.darkMode).toBe(true);
		wrapper.unmount();
	});

	it('events: 监听名原样交给 chart.on，zr: 前缀交给 zrender', async () => {
		const onClick = vi.fn();
		const onZrClick = vi.fn();
		const wrapper = mountChart({
			props: { options: {} },
			attrs: { onClick, 'onZr:click': onZrClick }
		});
		await flush();

		const chart = getExposedChart(wrapper);
		chart.trigger('click', { name: 'a' });
		expect(onClick).toHaveBeenCalledWith({ name: 'a' });

		chart.getZr().trigger('click', { offsetX: 1 });
		expect(onZrClick).toHaveBeenCalledWith({ offsetX: 1 });

		wrapper.unmount();
	});

	it('loading: showLoading 传副本，内联对象值不变时不重新显示', async () => {
		const loadingOptions = { text: '加载中' };
		const count = ref(0);
		const loading = ref(true);
		const chartRef = ref<any>();
		const wrapper = mount(defineComponent({
			setup: () => () => (
				<Chart ref={chartRef} options={{}} loading={loading.value} loadingOptions={loadingOptions} data-count={count.value} />
			)
		}));
		await flush();

		const chart = getExposedChart(chartRef);
		expect((chart as any)._loadingFX).toBeTruthy();
		const show = vi.spyOn(chart, 'showLoading');
		const hide = vi.spyOn(chart, 'hideLoading');

		count.value++;
		await flush();
		expect(show).not.toHaveBeenCalled();

		loading.value = false;
		await flush();
		expect(hide).toHaveBeenCalledTimes(1);

		loading.value = true;
		await flush();
		const [type, options] = show.mock.calls.at(-1)! as [string, any];
		expect(type).toBe('default');
		expect(options.text).toBe('加载中');
		expect(options).not.toBe(loadingOptions);
		expect(loadingOptions).toEqual({ text: '加载中' });

		wrapper.unmount();
	});

	it('echarts 加载完成前卸载: 创建出的实例立即销毁', async () => {
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: { options: pieOptions() },
			attrs: { onReady }
		});
		const el = wrapper.element as HTMLElement;

		// 动态 import 尚未 resolve 时卸载
		wrapper.unmount();
		await flush();

		expect(echarts.getInstanceByDom(el)).toBeUndefined();
		expect(onReady).not.toHaveBeenCalled();
	});
});

describe('生命周期', () => {
	it('unmount: 销毁实例、解绑事件并移除 Resize 监听', async () => {
		const { provider, handles } = createProvider();
		const wrapper = mountChart({
			props: { provider, options: {} },
			attrs: { onClick: vi.fn() }
		});
		await flush();

		const el = wrapper.element;
		wrapper.unmount();
		expect(handles[0].destroy).toHaveBeenCalledTimes(1);
		expect(handles[0].listeners.get('click').size).toBe(0);
		// 卸载时模板 ref 已置空：必须用绑定时的节点解绑
		expect(Resize.off).toHaveBeenCalledWith(el, expect.any(Function));
	});

	it('refresh: 销毁旧实例、重新创建并再次发出 ready', async () => {
		const { provider, handles } = createProvider();
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: { provider, options: {} },
			attrs: { onReady }
		});
		await flush();

		(wrapper.vm as any).refresh();
		await flush();

		expect(handles[0].destroy).toHaveBeenCalledTimes(1);
		expect(handles).toHaveLength(2);
		expect(getExposedChart(wrapper)).toBe(handles[1].instance);
		expect(onReady).toHaveBeenCalledTimes(2);
		expect(onReady.mock.calls[1][0]).toEqual({ instance: handles[1].instance, dependencies: handles[1].dependencies });
		wrapper.unmount();
	});

	it('options 晚到: 随实例创建发出 ready', async () => {
		const { provider, handles } = createProvider();
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: { provider },
			attrs: { onReady }
		});
		await flush();
		expect(onReady).not.toHaveBeenCalled();

		await wrapper.setProps({ options: pieOptions() });
		await flush();

		expect(handles).toHaveLength(1);
		expect(handles[0].context.options).toEqual(pieOptions());
		expect(onReady.mock.calls[0][0].instance).toBe(handles[0].instance);
		wrapper.unmount();
	});

	it('initOptions: 值变化时重建，内联对象值不变时不重建', async () => {
		const { provider, handles } = createProvider();
		const count = ref(0);
		const renderer = ref('canvas');
		const wrapper = mount(defineComponent({
			setup: () => () => (
				<Chart provider={provider} options={{}} initOptions={{ renderer: renderer.value }} data-count={count.value} />
			)
		}));
		await flush();

		count.value++;
		await flush();
		expect(handles).toHaveLength(1);

		renderer.value = 'svg';
		await flush();
		expect(handles).toHaveLength(2);
		expect(handles[0].destroy).toHaveBeenCalledTimes(1);
		expect(handles[1].context.initOptions).toEqual({ renderer: 'svg' });
		wrapper.unmount();
	});

	it('provider: 全局配置生效，属性变化时重建', async () => {
		const global = createProvider();
		const local = createProvider();
		VcInstance.options.Chart!.provider = global.provider;

		const wrapper = mountChart({ props: { options: {} } });
		await flush();
		expect(global.handles).toHaveLength(1);

		await wrapper.setProps({ provider: local.provider });
		await flush();
		expect(global.handles[0].destroy).toHaveBeenCalledTimes(1);
		expect(local.handles).toHaveLength(1);
		expect(getExposedChart(wrapper)).toBe(local.handles[0].instance);
		wrapper.unmount();
	});

	it('manualUpdate: 不跟随 options；切回自动时同步一次', async () => {
		const { provider, handles } = createProvider();
		const wrapper = mountChart({ props: { provider, options: pieOptions(1), manualUpdate: true } });
		await flush();

		await wrapper.setProps({ options: pieOptions(2) });
		await flush();
		expect(handles[0].update).not.toHaveBeenCalled();

		await wrapper.setProps({ manualUpdate: false });
		await flush();
		expect(handles[0].update).toHaveBeenCalledWith(pieOptions(2), { replace: true });
		expect(handles).toHaveLength(1);
		wrapper.unmount();
	});

	it('watchShallow: 运行时切换，深层变化不再触发，替换引用仍触发', async () => {
		const { provider, handles } = createProvider();
		const options = ref<any>(pieOptions(1));
		const watchShallow = ref(false);
		const wrapper = mount(defineComponent({
			setup: () => () => <Chart provider={provider} options={options.value} watchShallow={watchShallow.value} />
		}));
		await flush();

		const { update } = handles[0];
		options.value.series[0].data[0].value = 2;
		await flush();
		expect(update).toHaveBeenCalledTimes(1);
		expect(update).toHaveBeenLastCalledWith(toRaw(options.value), { replace: false });

		watchShallow.value = true;
		await flush();
		options.value.series[0].data[0].value = 3;
		await flush();
		expect(update).toHaveBeenCalledTimes(1);

		options.value = pieOptions(4);
		await flush();
		expect(update).toHaveBeenCalledTimes(2);
		expect(handles).toHaveLength(1);
		wrapper.unmount();
	});

	it('响应式 options: 以原始对象创建', async () => {
		const { provider, handles } = createProvider();
		const options = reactive<any>(pieOptions(1));
		const wrapper = mountChart({ props: { provider, options } });
		await flush();

		expect(handles[0].context.options).toBe(toRaw(options));
		wrapper.unmount();
	});
});

describe('尺寸', () => {
	it('resize: 默认注册防抖监听，true / 0 不防抖，false 不注册', async () => {
		const wrapper = mountChart({ props: { options: {} } });
		await flush();
		expect(Resize.on).toHaveBeenCalledTimes(1);
		expect((resizeHandlers[0] as any).cancel).toBeTypeOf('function');
		wrapper.unmount();

		const wrapper2 = mountChart({ props: { options: {}, resize: true } });
		await flush();
		expect((resizeHandlers[1] as any).cancel).toBeUndefined();
		wrapper2.unmount();

		const wrapper3 = mountChart({ props: { options: {}, resize: false } });
		await flush();
		expect(Resize.on).toHaveBeenCalledTimes(2);
		wrapper3.unmount();
	});

	it('0 尺寸直接忽略，恢复为相同尺寸时不 resize', async () => {
		const { provider, handles } = createProvider();
		const wrapper = mountChart({ props: { provider, options: {}, resize: 0 } });
		await flush();

		mockSize(wrapper.element, 0);
		resizeHandlers[0]();
		mockSize(wrapper.element, 200);
		resizeHandlers[0]();

		expect(handles[0].resize).not.toHaveBeenCalled();
		expect(handles[0].update).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it('尺寸变化时才 resize，并传入新尺寸', async () => {
		const { provider, handles } = createProvider();
		const wrapper = mountChart({ props: { provider, options: {}, resize: 0 } });
		await flush();

		mockSize(wrapper.element, 300, 240);
		resizeHandlers[0]();
		resizeHandlers[0]();

		expect(handles[0].resize).toHaveBeenCalledTimes(1);
		expect(handles[0].resize).toHaveBeenCalledWith({ width: 300, height: 240 });
		wrapper.unmount();
	});

	it('echarts: resize 后实例尺寸与容器一致', async () => {
		const wrapper = mountChart({ props: { options: {}, resize: 0 } });
		await flush();

		const chart = getExposedChart(wrapper);
		mockSize(wrapper.element, 300);
		resizeHandlers[0]();

		expect(chart.getWidth()).toBe(300);
		expect(chart.getHeight()).toBe(300);
		wrapper.unmount();
	});

	it('0 尺寸容器: 首次有尺寸时才创建实例', async () => {
		setDefaultSize(0);
		const { provider, handles } = createProvider();
		const onReady = vi.fn();
		const wrapper = mountChart({
			props: { provider, options: pieOptions(3), resize: 0 },
			attrs: { onReady }
		});
		await flush();

		expect(provider).not.toHaveBeenCalled();
		resizeHandlers[0]();
		await flush();
		expect(provider).not.toHaveBeenCalled();

		mockSize(wrapper.element, 200);
		resizeHandlers[0]();
		await flush();

		expect(handles[0].context).toMatchObject({ width: 200, height: 200, options: pieOptions(3) });
		expect(onReady).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});

	it('0 尺寸容器 + resize=false: 直接创建；resize 改为 false 时也直接创建', async () => {
		setDefaultSize(0);
		const { provider } = createProvider();
		const wrapper = mountChart({ props: { provider, options: {}, resize: false } });
		await flush();
		expect(provider).toHaveBeenCalledTimes(1);
		wrapper.unmount();

		const other = createProvider();
		const wrapper2 = mountChart({ props: { provider: other.provider, options: {}, resize: 0 } });
		await flush();
		expect(other.provider).not.toHaveBeenCalled();

		await wrapper2.setProps({ resize: false });
		await flush();
		expect(other.provider).toHaveBeenCalledTimes(1);
		wrapper2.unmount();
	});

	it('resize 变化: 只重新绑定监听，不重建实例', async () => {
		const { provider, handles } = createProvider();
		const wrapper = mountChart({ props: { provider, options: {} } });
		await flush();

		await wrapper.setProps({ resize: false });
		await flush();
		expect(Resize.off).toHaveBeenCalledTimes(1);

		await wrapper.setProps({ resize: true });
		await flush();
		expect(Resize.on).toHaveBeenCalledTimes(2);
		expect(handles).toHaveLength(1);
		wrapper.unmount();
	});
});

describe('Provider 协议', () => {
	it('没有 setTheme: theme 变化时重建', async () => {
		const { provider, handles } = createProvider({ setTheme: false });
		const wrapper = mountChart({ props: { provider, options: {} } });
		await flush();

		await wrapper.setProps({ theme: 'dark' });
		await flush();

		expect(handles[0].destroy).toHaveBeenCalledTimes(1);
		expect(handles[1].context.theme).toBe('dark');
		wrapper.unmount();
	});

	it('有 setTheme: theme 变化时原地切换', async () => {
		const { provider, handles } = createProvider();
		const wrapper = mountChart({ props: { provider, options: {} } });
		await flush();

		await wrapper.setProps({ theme: 'dark' });
		await flush();

		expect(handles[0].setTheme).toHaveBeenCalledWith('dark');
		expect(handles).toHaveLength(1);
		wrapper.unmount();
	});

	it('没有 setLoading: 用 Spin 兜底，loadingOptions 作为 Spin 的属性', async () => {
		const { provider } = createProvider();
		const wrapper = mountChart({ props: { provider, options: {}, loading: true, loadingOptions: { tip: '加载中' } } });
		await flush();

		// 与 Spin 包裹内容时一致：蒙层带 is-masked（样式据此让图表变淡）
		const loading = wrapper.find('.vc-chart__loading');
		expect(loading.classes()).toContain('is-masked');
		expect(loading.attributes('aria-busy')).toBe('true');
		expect(loading.find('.vc-spin').exists()).toBe(true);
		expect(loading.text()).toContain('加载中');

		await wrapper.setProps({ loading: false });
		await flush();
		expect(wrapper.find('.vc-chart__loading').classes()).not.toContain('is-masked');
		expect(wrapper.find('.vc-chart__loading .vc-spin').exists()).toBe(false);
		wrapper.unmount();
	});

	it('没有 setLoading: loadingOptions.mask 为 false 时只显示图标，不加蒙层', async () => {
		const { provider } = createProvider();
		const wrapper = mountChart({ props: { provider, options: {}, loading: true, loadingOptions: { mask: false } } });
		await flush();

		const loading = wrapper.find('.vc-chart__loading');
		expect(loading.classes()).not.toContain('is-masked');
		expect(loading.find('.vc-spin').exists()).toBe(true);
		wrapper.unmount();
	});

	it('有 setLoading: 交给 Provider，不渲染 Spin', async () => {
		const { provider, handles } = createProvider({ setLoading: true });
		const loadingOptions = { text: 'a' };
		const wrapper = mountChart({ props: { provider, options: {}, loading: true, loadingOptions } });
		await flush();

		expect(handles[0].setLoading).toHaveBeenCalledWith(true, loadingOptions);
		expect(wrapper.find('.vc-chart__loading').exists()).toBe(false);

		await wrapper.setProps({ loading: false });
		await flush();
		expect(handles[0].setLoading).toHaveBeenLastCalledWith(false, loadingOptions);
		wrapper.unmount();
	});

	it('异步创建期间卸载: 立即销毁返回的句柄，不发出 ready', async () => {
		let resolve!: () => void;
		const { provider, handles } = createProvider({ delay: new Promise<void>(r => (resolve = r)) });
		const onReady = vi.fn();
		const wrapper = mountChart({ props: { provider, options: {} }, attrs: { onReady } });
		await flush();

		wrapper.unmount();
		resolve();
		await flush();

		expect(handles[0].destroy).toHaveBeenCalledTimes(1);
		expect(onReady).not.toHaveBeenCalled();
	});

	it('异步创建期间 options 变化: 创建完成后补一次', async () => {
		let resolve!: () => void;
		const { provider, handles } = createProvider({ delay: new Promise<void>(r => (resolve = r)) });
		const options = ref<any>(pieOptions(1));
		const wrapper = mount(defineComponent({
			setup: () => () => <Chart provider={provider} options={options.value} />
		}));
		await flush();

		options.value.series[0].data[0].value = 2;
		await flush();
		resolve();
		await flush();

		expect(handles[0].update).toHaveBeenCalledTimes(1);
		expect(handles[0].update).toHaveBeenCalledWith(toRaw(options.value), { replace: false });
		wrapper.unmount();
	});

	it('事件: 按监听增减绑定，替换处理函数不重新绑定，名称还原为原名', async () => {
		const { provider, handles } = createProvider();
		const first = vi.fn();
		const second = vi.fn();
		const onElementClick = vi.fn();
		const listener = ref<any>(first);
		const enabled = ref(false);
		const wrapper = mount(defineComponent({
			setup: () => () => (
				<Chart
					provider={provider}
					options={{}}
					onLegendselectchanged={listener.value}
					{...(enabled.value ? { 'onElement:click': onElementClick } : {})}
				/>
			)
		}));
		await flush();

		const handle = handles[0];
		expect(handle.on).toHaveBeenCalledTimes(1);
		expect(handle.on.mock.calls[0][0]).toBe('legendselectchanged');

		listener.value = second;
		await flush();
		expect(handle.on).toHaveBeenCalledTimes(1);
		handle.trigger('legendselectchanged', { name: 'a' });
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledWith({ name: 'a' });

		enabled.value = true;
		await flush();
		expect(handle.on.mock.calls[1][0]).toBe('element:click');
		handle.trigger('element:click', 1);
		expect(onElementClick).toHaveBeenCalledWith(1);

		enabled.value = false;
		await flush();
		expect(handle.listeners.get('element:click').size).toBe(0);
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

	it('进入可视区前不创建实例、不注册 Resize；可见后创建并解除监听', async () => {
		const { provider } = createProvider();
		const wrapper = mountChart({ props: { provider, options: pieOptions(), lazy: true } });
		await flush();

		expect((IntersectionManager.observe as any).mock.calls[0][1]).toMatchObject({ rootMargin: '200px', threshold: 0 });
		expect(provider).not.toHaveBeenCalled();
		expect(Resize.on).not.toHaveBeenCalled();

		listeners[0]({ visible: false });
		await flush();
		expect(provider).not.toHaveBeenCalled();

		listeners[0]({ visible: true });
		await flush();
		expect(off).toHaveBeenCalledTimes(1);
		expect(provider).toHaveBeenCalledTimes(1);
		expect(Resize.on).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});

	it('可见前卸载: 取消监听，不创建实例', async () => {
		const { provider } = createProvider();
		const wrapper = mountChart({ props: { provider, options: pieOptions(), lazy: true } });
		await flush();

		wrapper.unmount();
		expect(off).toHaveBeenCalledTimes(1);
		expect(provider).not.toHaveBeenCalled();
	});

	it('lazy 改为 false 时立即创建', async () => {
		const { provider } = createProvider();
		const wrapper = mountChart({ props: { provider, options: pieOptions(), lazy: true } });
		await flush();

		await wrapper.setProps({ lazy: false });
		await flush();
		expect(off).toHaveBeenCalledTimes(1);
		expect(provider).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});
});
