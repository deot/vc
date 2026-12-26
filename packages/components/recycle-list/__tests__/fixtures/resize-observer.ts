import { vi } from 'vitest';

/**
 * jsdom 没有 ResizeObserver；同浏览器：开始观察后回调一次，元素已移出文档的不回调
 * @returns 还原函数
 */
export const mockResizeObserver = () => {
	vi.stubGlobal('ResizeObserver', class {
		private targets = new Set<Element>();

		constructor(private callback: (entries: { target: Element }[]) => void) {}

		observe(target: Element) {
			this.targets.add(target);
			Promise.resolve().then(() => target.isConnected && this.targets.has(target) && this.callback([{ target }]));
		}

		unobserve(target: Element) {
			this.targets.delete(target);
		}

		disconnect() {
			this.targets.clear();
		}
	});
	return () => {
		vi.unstubAllGlobals();
	};
};
