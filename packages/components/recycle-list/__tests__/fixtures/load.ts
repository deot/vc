import { vi } from 'vitest';

export const sleep = (time = 0) => new Promise(resolve => setTimeout(resolve, time));

/**
 * jsdom 不做布局：给虚拟列表的滚动容器固定的可视尺寸，配合已知行高得到真实的「不足一屏」与触底；
 * scrollHeight 取大值，视口不会一直停在加载边缘。在用例文件顶层调用
 * @param height 可视高度
 */
export const mockViewport = (height: number) => {
	const sizes = { clientWidth: 300, offsetWidth: 300, clientHeight: height, offsetHeight: height, scrollHeight: 10000 };
	const restores: Array<() => void> = [];
	beforeEach(() => {
		(Object.keys(sizes) as Array<keyof typeof sizes>).forEach((key) => {
			const origin = Object.getOwnPropertyDescriptor(HTMLElement.prototype, key);
			Object.defineProperty(HTMLElement.prototype, key, {
				configurable: true,
				get(this: HTMLElement) {
					return this.classList.contains('vc-recycle-list__wrapper') ? sizes[key] : 0;
				}
			});
			restores.push(() => (origin
				? Object.defineProperty(HTMLElement.prototype, key, origin)
				: delete (HTMLElement.prototype as any)[key]));
		});
	});
	afterEach(() => restores.splice(0).forEach(restore => restore()));
};

/**
 * 加载失败照旧向外抛出：收集未处理的拒绝供断言，不让测试因此失败。在用例文件顶层调用
 * @returns 当前用例收集到的错误
 */
export const collectRejections = () => {
	const rejections: any[] = [];
	const collect = (e: any) => rejections.push(e);
	beforeEach(() => {
		rejections.length = 0;
		process.on('unhandledRejection', collect);
	});
	afterEach(async () => {
		await sleep();
		process.off('unhandledRejection', collect);
	});
	return rejections;
};

/**
 * 由用例决定每次请求何时返回、返回什么
 * @returns 未返回的请求与传给组件的 loadData
 */
export const createRequests = () => {
	const pending: Array<{ context: any; resolve: (v?: any) => void; reject: (e: any) => void }> = [];
	const loadData = vi.fn((context: { page: number; loaded: number }) => new Promise<any>((resolve, reject) => {
		pending.push({ context, resolve, reject });
	}));
	return { pending, loadData };
};
