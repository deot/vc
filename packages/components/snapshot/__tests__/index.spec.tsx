// @vitest-environment jsdom

import { vi } from 'vitest';
import { Snapshot, VcInstance, Message, snapdomProvider } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { ref, nextTick } from 'vue';
import { enUS, zhCN } from '@deot/vc-locale';

const flush = async () => {
	for (let i = 0; i < 5; i++) {
		await nextTick();
		await Promise.resolve();
	}
};

// snapdom 返回的快照对象
const createSnapshotObject = () => ({
	toRaw: vi.fn(() => 'data:image/svg+xml;raw'),
	toPng: vi.fn(async () => ({ src: 'data:image/png;base64,xxx' })),
	toWebp: vi.fn(async () => ({ src: 'data:image/webp;base64,xxx' })),
	toCanvas: vi.fn(async () => document.createElement('canvas')),
	download: vi.fn(async () => true)
});

describe('index.ts', () => {
	const origialGetComputedStyle = window.getComputedStyle;
	Object.defineProperty(window, 'getComputedStyle', {
		value: (e: any) => {
			const v = origialGetComputedStyle(e);
			const keys = Array.from(v);
			v[Symbol.iterator] = keys[Symbol.iterator].bind(keys);
			return v;
		}
	});

	let snapshotObject: ReturnType<typeof createSnapshotObject>;
	let snapdom: any;
	let loadingSpy: any;
	let loadingContext: { destroy: any };
	const originalLocale = VcInstance.options.locale;

	// 通过 template ref 访问 expose 出来的方法
	const mountSnapshot = (props: Record<string, any> = {}, slot?: any) => {
		const target = ref<any>();
		const wrapper = mount(() => (
			<Snapshot ref={target} {...props}>
				{ slot?.() }
			</Snapshot>
		), { attachTo: document.body });

		return { wrapper, target };
	};

	beforeEach(() => {
		snapshotObject = createSnapshotObject();
		// 挂到 window 上, 组件优先读取 window.snapdom, 避免走动态 import
		snapdom = vi.fn(async () => snapshotObject);
		(window as any).snapdom = snapdom;

		loadingContext = { destroy: vi.fn() };
		loadingSpy = vi.spyOn(Message, 'loading').mockReturnValue(loadingContext as any);
	});

	afterEach(() => {
		VcInstance.configure({ locale: originalLocale });
		delete (window as any).snapdom;
		VcInstance.options.Snapshot = { provider: undefined, options: undefined, download: undefined };
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('basic', () => {
		expect(typeof Snapshot).toBe('object');
	});

	it('create', async () => {
		const wrapper = mount(() => (<Snapshot />));

		expect(wrapper.classes()).toContain('vc-snapshot');
	});

	it('渲染默认插槽内容', () => {
		const wrapper = mount(() => (
			<Snapshot>
				<span class="inner">hello</span>
			</Snapshot>
		));

		expect(wrapper.find('.inner').exists()).toBe(true);
		expect(wrapper.text()).toBe('hello');
	});

	it('lazy=true(默认): 挂载时不会调用 snapdom', async () => {
		mountSnapshot();
		await flush();

		expect(snapdom).not.toHaveBeenCalled();
	});

	it('lazy=false: 挂载时立即刷新, 调用 snapdom', async () => {
		mountSnapshot({ lazy: false });
		await flush();

		expect(snapdom).toHaveBeenCalledTimes(1);
	});

	it('ready 事件: 携带 instance 与 snapDOM 依赖', async () => {
		const onReady = vi.fn();
		mountSnapshot({ onReady });
		await flush();

		expect(onReady).toHaveBeenCalledTimes(1);
		const payload = onReady.mock.calls[0][0];
		expect(payload.instance).toBeTruthy();
		expect(payload.dependencies.snapDOM).toBe(snapdom);
	});

	it('refresh: 调用 snapdom 并返回快照对象, 合并 props.options', async () => {
		const { wrapper, target } = mountSnapshot({ options: { scale: 2 } });
		await flush();

		const result = await target.value.refresh();

		expect(result.instance).toBe(snapshotObject);
		expect(target.value.snapshot).toBe(result);
		expect(snapdom).toHaveBeenCalledTimes(1);
		const [el, options] = snapdom.mock.calls[0];
		expect(el).toBe(wrapper.element);
		expect(options.fast).toBe(false);
		expect(options.scale).toBe(2);
	});

	it('refresh: 合并全局 VcInstance.options.Snapshot.options, props.options 优先级更高', async () => {
		VcInstance.options.Snapshot = { options: { scale: 1, quality: 0.5 } };

		const { target } = mountSnapshot({ options: { scale: 3 } });
		await flush();

		await target.value.refresh();

		const options = snapdom.mock.calls[0][1];
		expect(options.quality).toBe(0.5);
		expect(options.scale).toBe(3);
	});

	it('toDataURL(默认 svg): 返回 toRaw 结果, 并显示/关闭 loading', async () => {
		const { target } = mountSnapshot();
		await flush();

		const url = await target.value.toDataURL();

		expect(url).toBe('data:image/svg+xml;raw');
		expect(snapshotObject.toRaw).toHaveBeenCalledTimes(1);
		expect(snapshotObject.toPng).not.toHaveBeenCalled();
		expect(loadingSpy).toHaveBeenCalledTimes(1);
		expect(loadingContext.destroy).toHaveBeenCalledTimes(1);
	});

	it('toDataURL("png"): 返回 toPng().src', async () => {
		const { target } = mountSnapshot();
		await flush();

		const url = await target.value.toDataURL('png');

		expect(url).toBe('data:image/png;base64,xxx');
		expect(snapshotObject.toPng).toHaveBeenCalledTimes(1);
		expect(snapshotObject.toRaw).not.toHaveBeenCalled();
	});

	it('showLoading=false: 不显示 loading', async () => {
		const { target } = mountSnapshot({ showLoading: false });
		await flush();

		await target.value.toDataURL();

		expect(loadingSpy).not.toHaveBeenCalled();
	});

	it('生成和下载提示读取当前语言', async () => {
		VcInstance.configure({ locale: zhCN });
		const { wrapper, target } = mountSnapshot({ download: () => true });
		await flush();
		await target.value.toDataURL();
		expect(loadingSpy).toHaveBeenLastCalledWith('正在生成...');

		VcInstance.configure({ locale: enUS });
		await target.value.toDataURL('png');
		expect(loadingSpy).toHaveBeenLastCalledWith('Generating...');
		await target.value.download({ filename: 'example' });
		expect(loadingSpy).toHaveBeenLastCalledWith('Generating...');
		wrapper.unmount();
	});

	it('toDataURL 出错时也会关闭 loading', async () => {
		snapshotObject.toRaw = vi.fn(() => {
			throw new Error('boom');
		});

		const { target } = mountSnapshot();
		await flush();

		await expect(target.value.toDataURL()).rejects.toThrow('boom');
		expect(loadingContext.destroy).toHaveBeenCalledTimes(1);
	});

	it('download(默认): 无自定义拦截时执行默认下载', async () => {
		const { target } = mountSnapshot();
		await flush();

		await target.value.download({ filename: 'a' });
		await flush();

		expect(snapshotObject.download).toHaveBeenCalledTimes(1);
		expect(snapshotObject.download).toHaveBeenCalledWith({ filename: 'a' });
		expect(loadingContext.destroy).toHaveBeenCalled();
	});

	it('download: props.download 同步返回 true 时跳过默认下载', async () => {
		const userDownload = vi.fn(() => true);
		const { target } = mountSnapshot({ download: userDownload });
		await flush();

		await target.value.download({ filename: 'a' });
		await flush();

		expect(userDownload).toHaveBeenCalledTimes(1);
		expect(userDownload.mock.calls[0]).toHaveLength(1);
		expect((userDownload.mock.calls[0] as any)[0].options).toEqual({ filename: 'a' });
		expect((userDownload.mock.calls[0] as any)[0].instance.type.name).toBe('vc-snapshot');
		expect(snapshotObject.download).not.toHaveBeenCalled();
	});

	it('download: props.download 同步返回 false 时执行默认下载', async () => {
		const userDownload = vi.fn(() => false);
		const { target } = mountSnapshot({ download: userDownload });
		await flush();

		await target.value.download({});
		await flush();

		expect(userDownload).toHaveBeenCalledTimes(1);
		expect(snapshotObject.download).toHaveBeenCalledTimes(1);
	});

	it('download: props.download 返回 Promise<true> 时跳过默认下载', async () => {
		const userDownload = vi.fn(() => Promise.resolve(true));
		const { target } = mountSnapshot({ download: userDownload });
		await flush();

		await target.value.download({});
		await flush();

		expect(snapshotObject.download).not.toHaveBeenCalled();
	});

	it('download: props.download 返回 Promise<undefined> 视为跳过', async () => {
		const userDownload = vi.fn(() => Promise.resolve(undefined));
		const { target } = mountSnapshot({ download: userDownload });
		await flush();

		await target.value.download({});
		await flush();

		expect(snapshotObject.download).not.toHaveBeenCalled();
	});

	it('download: props.download 返回 Promise<false> 时执行默认下载', async () => {
		const userDownload = vi.fn(() => Promise.resolve(false));
		const { target } = mountSnapshot({ download: userDownload });
		await flush();

		await target.value.download({});
		await flush();

		expect(snapshotObject.download).toHaveBeenCalledTimes(1);
	});

	it('download: 使用全局 VcInstance.options.Snapshot.download 拦截', async () => {
		const globalDownload = vi.fn(() => true);
		VcInstance.options.Snapshot = { download: globalDownload };

		const { target } = mountSnapshot();
		await flush();

		await target.value.download({});
		await flush();

		expect(globalDownload).toHaveBeenCalledTimes(1);
		expect(snapshotObject.download).not.toHaveBeenCalled();
	});

	it('onMounted 出错时抛出 VcError', async () => {
		snapdom = vi.fn(() => {
			throw new Error('snapdom failed');
		});
		(window as any).snapdom = snapdom;

		const errorHandler = vi.fn();
		mount(() => (<Snapshot lazy={false} />), {
			attachTo: document.body,
			global: { config: { errorHandler } }
		});
		await flush();

		expect(errorHandler).toHaveBeenCalled();
		const err = errorHandler.mock.calls[0][0];
		expect(err.message).toContain('snapshot');
	});

	it('expose: 暴露 snapshot/refresh/toDataURL/download', async () => {
		const { target } = mountSnapshot();
		await flush();

		expect(typeof target.value.refresh).toBe('function');
		expect(typeof target.value.toDataURL).toBe('function');
		expect(typeof target.value.download).toBe('function');
		expect('snapshot' in target.value).toBe(true);
	});

	it('toDataURL: snapdom 支持其余位图格式, 不支持的格式抛错', async () => {
		const { target } = mountSnapshot();
		await flush();

		expect(await target.value.toDataURL('webp')).toBe('data:image/webp;base64,xxx');
		expect((await target.value.snapshot.toCanvas()).tagName).toBe('CANVAS');
		await expect(target.value.toDataURL('gif')).rejects.toMatchObject({ message: expect.stringContaining('gif') });
		expect(loadingContext.destroy).toHaveBeenCalledTimes(2);
	});

	it('download: 等待默认下载完成, 失败时抛给调用方并关闭 loading', async () => {
		let finish: any;
		snapshotObject.download = vi.fn(() => new Promise<any>(resolve => (finish = resolve)));
		const { target } = mountSnapshot();
		await flush();

		const done = vi.fn();
		const promise = target.value.download({}).then(done);
		await flush();
		await flush();
		expect(snapshotObject.download).toHaveBeenCalledTimes(1);
		expect(done).not.toHaveBeenCalled();
		expect(loadingContext.destroy).not.toHaveBeenCalled();
		finish();
		await promise;
		expect(loadingContext.destroy).toHaveBeenCalledTimes(1);

		snapshotObject.download = vi.fn(async () => {
			throw new Error('download failed');
		});
		await expect(target.value.download({})).rejects.toThrow('download failed');
		expect(loadingContext.destroy).toHaveBeenCalledTimes(2);
	});

	it('download: 自定义回调同步或异步出错时抛给调用方, 关闭 loading, 不再默认下载', async () => {
		const userDownload = vi.fn();
		const { target } = mountSnapshot({ download: userDownload });
		await flush();

		userDownload.mockImplementationOnce(() => {
			throw new Error('sync');
		});
		await expect(target.value.download({})).rejects.toThrow('sync');

		userDownload.mockImplementationOnce(() => Promise.reject(new Error('async')));
		await expect(target.value.download({})).rejects.toThrow('async');

		expect(loadingContext.destroy).toHaveBeenCalledTimes(2);
		expect(snapshotObject.download).not.toHaveBeenCalled();
	});

	describe('provider', () => {
		// 只实现 toCanvas 的 Provider，如 html2canvas
		const createCanvas = (type?: string) => {
			const canvas = document.createElement('canvas');
			canvas.toDataURL = vi.fn((v?: string) => `data:${type || v};base64,xxx`);
			canvas.toBlob = vi.fn((cb: any, v?: string) => cb(new Blob(['x'], { type: type || v }))) as any;
			return canvas;
		};
		const createProvider = (canvas = createCanvas()) => {
			const capture = vi.fn(async () => ({ instance: canvas, toCanvas: async () => canvas }));
			const dependencies = { html2canvas: () => {} };
			return { canvas, capture, dependencies, provider: vi.fn(async () => ({ dependencies, capture })) };
		};

		it('组件 provider 优先于全局, 都不传时为 snapdomProvider', async () => {
			const local = createProvider();
			const global = createProvider();
			const onReady = vi.fn();
			VcInstance.options.Snapshot = { provider: global.provider, options: { scale: 1, useCORS: true } };

			const a = mountSnapshot({ provider: local.provider, options: { scale: 2 }, onReady });
			await flush();
			await a.target.value.refresh();
			expect(global.provider).not.toHaveBeenCalled();
			expect(local.provider).toHaveBeenCalledTimes(1);
			expect(local.capture).toHaveBeenCalledWith({ el: a.wrapper.element, options: { scale: 2, useCORS: true } });
			expect(onReady.mock.calls[0][0].dependencies).toBe(local.dependencies);

			const b = mountSnapshot();
			await flush();
			await b.target.value.refresh();
			expect(global.capture).toHaveBeenCalledTimes(1);
			expect(snapdom).not.toHaveBeenCalled();

			expect((await snapdomProvider()).dependencies.snapDOM).toBe(snapdom);
		});

		it('缺省的 toDataURL 基于画布: 默认 png, 不支持的格式抛错', async () => {
			const { provider, canvas } = createProvider();
			const { target } = mountSnapshot({ provider });
			await flush();

			expect(await target.value.toDataURL()).toBe('data:image/png;base64,xxx');
			expect(await target.value.toDataURL('jpg')).toBe('data:image/jpeg;base64,xxx');
			expect(await target.value.snapshot.toCanvas()).toBe(canvas);
			await expect(target.value.toDataURL('svg')).rejects.toMatchObject({ message: expect.stringContaining('svg') });
		});

		it('浏览器不支持编码而退回 png 时抛错', async () => {
			const { provider } = createProvider(createCanvas('image/png'));
			const { target } = mountSnapshot({ provider });
			await flush();

			await expect(target.value.toDataURL('webp')).rejects.toMatchObject({ message: expect.stringContaining('webp') });
			await expect(target.value.download({ format: 'webp' })).rejects.toMatchObject({ message: expect.stringContaining('webp') });
		});

		it('缺省的 download 基于画布', async () => {
			const names: string[] = [];
			vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
				names.push(this.download);
			});
			URL.createObjectURL = vi.fn(() => 'blob:x');
			URL.revokeObjectURL = vi.fn();

			const { provider, canvas } = createProvider();
			const { target } = mountSnapshot({ provider });
			await flush();

			await target.value.download();
			await target.value.download({ format: 'jpg', filename: 'card', quality: 0.5 });
			await target.value.download({ filename: 'card.png' });
			expect(names).toEqual(['snapshot.png', 'card.jpg', 'card.png']);
			expect((canvas.toBlob as any).mock.calls[1].slice(1)).toEqual(['image/jpeg', 0.5]);

			canvas.toBlob = (cb: any) => cb(null);
			await expect(target.value.download()).rejects.toMatchObject({ message: expect.stringContaining('画布') });
			await expect(target.value.download({ format: 'pdf' })).rejects.toMatchObject({ message: expect.stringContaining('pdf') });
		});

		it('ready 前调用会等待加载完成', async () => {
			const { capture, dependencies } = createProvider();
			let resolve: any;
			const provider = () => new Promise<any>(v => (resolve = v));
			const { target } = mountSnapshot({ provider });

			const promise = target.value.toDataURL();
			await flush();
			expect(capture).not.toHaveBeenCalled();
			resolve({ dependencies, capture });
			expect(await promise).toBe('data:image/png;base64,xxx');
		});

		it('加载失败后再次调用会重试', async () => {
			const { capture, dependencies } = createProvider();
			const provider = vi.fn()
				.mockRejectedValueOnce(new Error('offline'))
				.mockResolvedValue({ dependencies, capture });
			const target = ref<any>();
			const errorHandler = vi.fn();
			mount(() => (<Snapshot ref={target} provider={provider} />), { global: { config: { errorHandler } } });
			await flush();
			expect(errorHandler.mock.calls[0][0].message).toContain('offline');

			await target.value.refresh();
			expect(provider).toHaveBeenCalledTimes(2);
			expect(capture).toHaveBeenCalledTimes(1);
		});

		it('切换 provider 后重新加载并触发 ready, 忽略旧的加载', async () => {
			const next = createProvider();
			let resolve: any;
			const slow = () => new Promise<any>(v => (resolve = v));
			const onReady = vi.fn();
			const provider = ref<any>(slow);
			const target = ref<any>();
			mount(() => (<Snapshot ref={target} provider={provider.value} onReady={onReady} />));
			await flush();

			provider.value = next.provider;
			await flush();
			resolve(createProvider());
			await flush();
			expect(onReady).toHaveBeenCalledTimes(1);
			expect(onReady.mock.calls[0][0].dependencies).toBe(next.dependencies);

			await target.value.refresh();
			expect(next.capture).toHaveBeenCalledTimes(1);
		});

		it('加载期间卸载: 不采集, 不触发 ready', async () => {
			const { capture, dependencies } = createProvider();
			let resolve: any;
			const onReady = vi.fn();
			const { wrapper } = mountSnapshot({ provider: () => new Promise<any>(v => (resolve = v)), lazy: false, onReady });
			await flush();
			wrapper.unmount();
			resolve({ dependencies, capture });
			await flush();
			expect(capture).not.toHaveBeenCalled();
			expect(onReady).not.toHaveBeenCalled();
		});
	});
});
