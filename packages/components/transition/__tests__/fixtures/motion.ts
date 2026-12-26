import { vi } from 'vitest';

export type AnimateCall = {
	el: HTMLElement;
	keyframes: Keyframe[];
	timing: KeyframeAnimationOptions;
	finish: () => void;
	cancel: ReturnType<typeof vi.fn>;
};

/**
 * jsdom 没有 WAAPI：元素动画只记录调用，由用例决定何时结束
 * @returns 动画的调用记录与还原函数
 */
export const mockAnimate = () => {
	const calls: AnimateCall[] = [];
	const proto = HTMLElement.prototype as any;
	const { animate } = proto;
	proto.animate = function (keyframes: Keyframe[], timing: KeyframeAnimationOptions) {
		let finish!: () => void;
		let reject!: (e: Error) => void;
		const finished = new Promise<void>((resolve, rej) => {
			finish = resolve;
			reject = rej;
		});
		// 同浏览器：取消不算未处理的拒绝
		finished.catch(() => {});
		const call = { el: this, keyframes, timing, finished, finish, cancel: vi.fn(() => reject(new Error('cancel'))) };
		calls.push(call);
		return call;
	};
	return { calls, restore: () => (proto.animate = animate) };
};

/**
 * jsdom 没有布局与 WAAPI：行按 DOM 顺序逐个排开，元素动画只记录调用
 * @param options ~
 * @param options.rows 行的选择器，每行高 size
 * @param options.size 行高
 * @param options.viewport 可见范围的高度，行以外的元素都取它
 * @returns 动画的调用记录与还原函数
 */
export const mockListMotion = ({ rows, size = 40, viewport = 200 }: { rows: string; size?: number; viewport?: number }) => {
	const { calls, restore } = mockAnimate();
	const proto = HTMLElement.prototype as any;
	const { getBoundingClientRect } = proto;
	const offsetTop = Object.getOwnPropertyDescriptor(proto, 'offsetTop')!;
	const offsetHeight = Object.getOwnPropertyDescriptor(proto, 'offsetHeight')!;

	// 正在离开的元素停在写入的位置，不占位
	const topOf = (el: HTMLElement) => {
		if (el.closest('[inert]')) return parseFloat(el.style.top) || 0;
		return [...document.querySelectorAll<HTMLElement>(rows)].filter(item => !item.closest('[inert]')).indexOf(el) * size;
	};
	proto.getBoundingClientRect = function () {
		const isRow = this.matches(rows);
		const top = isRow ? topOf(this) : 0;
		const height = isRow ? size : viewport;
		return { left: 0, top, width: 300, height, right: 300, bottom: top + height };
	};
	Object.defineProperty(proto, 'offsetTop', { configurable: true, get() { return this.matches(rows) ? topOf(this) : 0; } });
	Object.defineProperty(proto, 'offsetHeight', { configurable: true, get() { return this.matches(rows) ? size : viewport; } });

	// 用例里不推进时间：播放中的位移当作已到终点
	vi.stubGlobal('DOMMatrixReadOnly', class {
		m41 = 0;
		m42 = 0;
	});

	return {
		calls,
		// 按内容找到某一行的调用
		find: (text: string) => calls.find(call => call.el.textContent === text),
		texts: () => calls.map(call => call.el.textContent),
		restore: () => {
			vi.unstubAllGlobals();
			restore();
			Object.assign(proto, { getBoundingClientRect });
			Object.defineProperty(proto, 'offsetTop', offsetTop);
			Object.defineProperty(proto, 'offsetHeight', offsetHeight);
		}
	};
};
