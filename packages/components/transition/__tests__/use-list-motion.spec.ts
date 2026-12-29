// @vitest-environment jsdom

import { effectScope, nextTick, createApp } from 'vue';
import { useListMotion } from '../hooks/use-list-motion';

const VIEWPORT = 100;
const SIZE = 20;

type Call = { el: HTMLElement; keyframes: any[]; timing: any; finish: () => Promise<void>; cancel: any };

/**
 * 纵向列表：可视高度 100，每项高 20，只渲染 scroll 起的若干项；DOM 位置按 el.dataset 推算
 * @param options 覆盖 useListMotion 的选项
 * @returns 列表的操作与已播放的动画
 */
const createList = (options: Record<string, any> = {}) => {
	const calls: Call[] = [];
	const proto = HTMLElement.prototype as any;
	const { animate, getBoundingClientRect } = proto;
	const container = document.createElement('div');
	const scroller = document.createElement('div');
	scroller.style.overflow = 'hidden';
	scroller.appendChild(container);
	document.body.appendChild(scroller);

	const offsets = new Map<HTMLElement, number>();
	const tops = new Map<HTMLElement, number>();
	proto.animate = function (keyframes: any[], timing: any) {
		let resolve!: () => void;
		let reject!: (e: Error) => void;
		const finished = new Promise<void>((res, rej) => {
			resolve = res;
			reject = rej;
		});
		// 同浏览器：取消不算未处理的拒绝
		finished.catch(() => {});
		const call = {
			el: this,
			keyframes,
			timing,
			finished,
			finish: async () => {
				offsets.delete(this);
				resolve();
				await nextTick();
			},
			cancel: vi.fn(() => {
				offsets.delete(this);
				reject(new Error('cancel'));
			})
		};
		calls.push(call);
		return call;
	};
	proto.getBoundingClientRect = function () {
		const isRow = tops.has(this);
		const top = isRow ? tops.get(this)! + (offsets.get(this) || 0) : 0;
		const height = isRow ? SIZE : this === container || this === scroller ? VIEWPORT : 0;
		return { left: 0, top, width: 200, height, right: 200, bottom: top + height };
	};
	// 正在播放的位移由用例写入 offsets
	const { getComputedStyle } = window;
	vi.spyOn(window, 'getComputedStyle').mockImplementation((el: any) => {
		if (offsets.has(el)) return { transform: `${offsets.get(el)}`, opacity: '1' } as any;
		return getComputedStyle(el);
	});
	vi.stubGlobal('DOMMatrixReadOnly', class {
		m41 = 0;
		m42: number;
		constructor(value: string) {
			this.m42 = Number(value) || 0;
		}
	});

	const state = {
		list: [] as any[],
		scroll: 0,
		enabled: true
	};
	const els = new Map<any, HTMLElement>();
	const getVisible = () => state.list
		.map((key, index) => ({ key, top: index * SIZE - state.scroll }))
		.filter(({ top }) => top > -SIZE && top < VIEWPORT);

	// 只保留渲染范围内的元素，等同虚拟列表
	const render = (list: any[], scroll = state.scroll) => {
		state.list = list;
		state.scroll = scroll;
		const visible = getVisible();
		const keys = new Set(visible.map(item => item.key));
		els.forEach((el, key) => {
			if (keys.has(key)) return;
			el.remove();
			els.delete(key);
		});
		visible.forEach(({ key, top }) => {
			if (!els.has(key)) {
				const el = document.createElement('p');
				el.textContent = `${key}`;
				els.set(key, el);
				container.appendChild(el);
			}
			tops.set(els.get(key)!, top);
		});
	};

	const scope = effectScope();
	let motion!: ReturnType<typeof useListMotion>;
	const app = createApp({
		setup() {
			motion = useListMotion({
				isEnabled: () => state.enabled,
				getContainer: () => container,
				getItems: () => getVisible().map(({ key }) => ({ row: key, els: [els.get(key)!] })),
				getList: () => state.list,
				getPrimaryKey: () => undefined,
				...options
			});
			return () => null;
		}
	});
	app.mount(document.createElement('div'));

	const update = (list: any[], scroll?: number) => {
		motion.capture();
		render(list, scroll);
		calls.length = 0;
		motion.play();
	};

	return {
		state,
		motion,
		calls,
		container,
		offsets,
		els,
		render,
		update,
		find: (key: any) => calls.find(call => call.el.textContent === `${key}`),
		restore: () => {
			app.unmount();
			scope.stop();
			Object.assign(proto, { animate, getBoundingClientRect });
			scroller.remove();
			vi.restoreAllMocks();
			vi.unstubAllGlobals();
		}
	};
};

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const y = (call?: Call, index = 0) => {
	const { transform } = call!.keyframes[index];
	return transform === 'none' ? 0 : Number(transform.match(/translate\(.+px, (.+)px\)/)[1]);
};

describe('use-list-motion.ts', () => {
	let list: ReturnType<typeof createList>;
	const setup = (options?: any) => (list = createList(options));

	afterEach(() => list.restore());

	it('reorder, moves items from the old position', async () => {
		const { render, update, calls, find, els } = setup();
		render([1, 2, 3]);
		update([3, 2, 1]);

		expect(calls).toHaveLength(2);
		expect(y(find(3))).toBe(40);
		expect(y(find(1))).toBe(-40);
		expect(y(find(1), 1)).toBe(0);
		expect(els.get(1)!.hasAttribute('data-vc-moving')).toBe(true);

		await find(1)!.finish();
		expect(els.get(1)!.hasAttribute('data-vc-moving')).toBe(false);
	});

	it('remove, fades the original element out in place', async () => {
		const { render, update, calls, find, els, container } = setup();
		render([1, 2, 3]);
		const el = els.get(2)!;
		update([1, 3]);

		expect(calls).toHaveLength(2);
		expect(find(2)!.el).toBe(el);
		expect(find(2)!.keyframes).toEqual([{}, { opacity: 0 }]);
		expect(y(find(3))).toBe(20);

		const layer = container.firstElementChild!;
		expect(layer.contains(el)).toBe(true);
		expect(layer.hasAttribute('inert')).toBe(true);
		expect(el.style.top).toBe('20px');

		await find(2)!.finish();
		expect(el.isConnected).toBe(false);
		await find(3)!.finish();
		expect(layer.isConnected).toBe(false);
	});

	it('insert, fades in and pushes the rest away', () => {
		const { render, update, calls, find } = setup();
		render([1, 2]);
		update([1, 9, 2]);

		expect(calls).toHaveLength(2);
		expect(find(9)!.keyframes).toEqual([{ opacity: 0 }, {}]);
		expect(y(find(2))).toBe(-20);
	});

	it('virtualized, items from outside the viewport line up at its edge', () => {
		const { render, update, find } = setup();
		render(range(0, 50));
		// 收起 1 ~ 20：下方的行依次从视口下边缘移入，不按真实距离飞入
		update([0, ...range(21, 50)]);

		expect([21, 22, 23, 24].map(key => y(find(key)))).toEqual([80, 80, 80, 80]);
		// 被移除的在原处淡出
		expect(find(1)!.keyframes[1]).toEqual({ opacity: 0 });
	});

	it('virtualized, items pushed out leave past the edge', async () => {
		const { render, update, find, els } = setup();
		render([0, ...range(21, 50)]);
		const el = els.get(21)!;
		update(range(0, 50));

		expect(find(1)!.keyframes).toEqual([{ opacity: 0 }, {}]);
		expect(find(21)!.el).toBe(el);
		expect(find(21)!.keyframes[1].transform).toBe('translate(0px, 80px)');
		expect(find(22)!.keyframes[1].transform).toBe('translate(0px, 80px)');

		await find(21)!.finish();
		expect(el.isConnected).toBe(false);
	});

	it('virtualized, reverse', () => {
		const { render, update, find } = setup();
		render(range(0, 50));
		update(range(0, 50).reverse());

		// 旧数据中排在后面，从下边缘进入，保持旧数据中的次序
		expect([45, 46, 47, 48, 49].map(key => y(find(key)))).toEqual([20, 60, 100, 120, 120]);
		expect(find(0)!.keyframes[1].transform).toMatch(/translate\(0px, \d+px\)/);
	});

	it('interrupted, continues from the current position', () => {
		const { render, update, find, offsets, els } = setup();
		render([1, 2, 3]);
		update([3, 2, 1]);
		const first = find(1)!;
		// 播放到一半：还差 -10
		offsets.set(els.get(1)!, -10);
		offsets.set(els.get(3)!, 10);
		update([1, 2, 3]);

		expect(first.cancel).toHaveBeenCalled();
		expect(y(find(1))).toBe(30);
		expect(y(find(3))).toBe(-30);
	});

	it('follow, merges into the running motion only', () => {
		const { render, motion, calls, update, find, state } = setup();
		render([1, 2, 3]);
		motion.follow();
		motion.play();
		expect(calls).toHaveLength(0);

		update([1, 2, 3, 4]);
		expect(find(4)!.keyframes[0]).toEqual({ opacity: 0 });
		motion.follow();
		calls.length = 0;
		render(state.list, 10);
		motion.play();
		expect(y(find(1))).toBe(10);
	});

	it('reappear, drops the leaving element', () => {
		const { render, update, els, container } = setup();
		render([1, 2, 3]);
		const el = els.get(2)!;
		update([1, 3]);
		expect(el.isConnected).toBe(true);
		update([1, 2, 3]);
		expect(el.isConnected).toBe(false);
		expect(container.querySelectorAll('p')).toHaveLength(3);
	});

	it('interrupt, an item fading in leaves again', () => {
		const { render, update, find, container, calls } = setup();
		render([1, 2]);
		update([1, 2, 3]);
		calls.length = 0;
		// 正在播放的只有它自己
		update([1, 2]);
		expect(find(3)!.keyframes[1]).toEqual({ opacity: 0 });
		expect(find(3)!.el.closest('[inert]')!.parentElement).toBe(container);
	});

	it('interrupt, keeps the own opacity of an item', () => {
		const { render, update, find, calls } = setup();
		render([1, 2]);
		update([2, 1]);
		// 拖拽中的项由使用方隐藏
		const { el } = find(1)!;
		el.style.opacity = '0';
		calls.length = 0;
		update([1, 2]);
		const [start, end] = find(1)!.keyframes;
		expect(start.opacity).toBe(0);
		expect(end).not.toHaveProperty('opacity');
	});

	it('origin, starts from the given position and stays on top', () => {
		const { render, motion, update, find } = setup();
		render([1, 2, 3]);
		motion.setOrigin(1, 70);
		update([2, 3, 1]);
		expect(find(1)!.keyframes[0].transform).toBe('translate(0px, 30px)');
		expect(find(1)!.el.dataset.vcMoving).toBe('dropped');
		expect(find(2)!.el.dataset.vcMoving).toBe('');
	});

	it('skip, first data, paging, disabled, reduced motion', () => {
		const { render, update, calls, state, container } = setup();
		update([1, 2, 3]);
		expect(calls).toHaveLength(0);

		update([4, 5, 6]);
		expect(calls).toHaveLength(0);

		update([]);
		expect(calls).toHaveLength(0);

		render([1, 2, 3]);
		state.enabled = false;
		update([3, 2, 1]);
		expect(calls).toHaveLength(0);

		state.enabled = true;
		const matchMedia = window.matchMedia;
		window.matchMedia = (() => ({ matches: true })) as any;
		update([1, 2, 3]);
		expect(calls).toHaveLength(0);
		window.matchMedia = matchMedia;

		// 拖拽途中
		document.body.classList.add('vc-dragging');
		update([3, 2, 1]);
		expect(calls).toHaveLength(0);
		document.body.classList.remove('vc-dragging');
		expect(container.querySelectorAll('p')).toHaveLength(3);
	});

	it('container without a box, uses its parent', () => {
		const { render, update, find, container } = setup();
		container.style.display = 'contents';
		render([1, 2, 3]);
		update([1, 3]);
		expect(find(2)!.el.closest('[inert]')!.parentElement).toBe(container.parentElement);
	});

	it('session, releases the old data after a while', async () => {
		vi.useFakeTimers();
		const { render, update, motion, calls, state } = setup();
		render([1, 2, 3]);
		update([3, 2, 1]);
		await vi.advanceTimersByTimeAsync(1200);
		// 还在播放：补渲染仍然并入
		motion.follow();
		render(state.list, 10);
		calls.length = 0;
		motion.play();
		expect(calls.length).toBeGreaterThan(0);

		await Promise.all(calls.map(call => call.finish()));
		await vi.advanceTimersByTimeAsync(1200);
		motion.follow();
		render(state.list, 0);
		calls.length = 0;
		motion.play();
		expect(calls).toHaveLength(0);
		vi.useRealTimers();
	});

	it('stop, cancels and cleans up', () => {
		const { render, update, motion, calls, container } = setup();
		render([1, 2, 3]);
		update([3, 1]);
		motion.stop();
		calls.forEach(call => expect(call.cancel).toHaveBeenCalled());
		expect(container.querySelectorAll('p')).toHaveLength(2);
		expect(container.querySelector('[data-vc-moving]')).toBe(null);
	});

	it('frame, animates the height when it shrinks', () => {
		let height = 60;
		const frame = document.createElement('div');
		frame.getBoundingClientRect = () => ({ height, width: 200, left: 0, top: 0 }) as any;
		const { render, motion, calls } = setup({ getFrame: () => frame });
		render([1, 2, 3]);
		motion.capture();
		render([1, 3]);
		height = 40;
		motion.play();
		const call = calls.find(item => item.el === frame)!;
		expect(call.keyframes.map((item: any) => item.height)).toEqual(['60px', '40px']);

		// 变高时不过渡：不限制外层的可滚动范围
		calls.length = 0;
		motion.capture();
		render([1, 2, 3]);
		height = 60;
		motion.play();
		expect(calls.some(item => item.el === frame)).toBe(false);
	});

	// 元素不换、只换数据：没有 primaryKey 的列表里，同一位置的行对象重新生成
	const replace = (els: Map<any, HTMLElement>, from: any, to: any) => {
		els.set(to, els.get(from)!);
		els.delete(from);
	};

	it('updated in place, keeps still', () => {
		const { render, motion, els, calls, find } = setup();
		render([1, 2, 3]);
		motion.capture();
		replace(els, 1, 'new-1');
		render(['new-1', 4, 2, 3]);
		motion.play();
		expect(find(1)).toBeUndefined();
		expect(find(4)!.keyframes).toEqual([{ opacity: 0 }, {}]);
		expect(y(find(2))).toBe(-20);

		// 只有原地更新、没有共同的项（翻页）：不播放
		calls.length = 0;
		motion.capture();
		[['new-1', 5], [4, 6], [2, 7]].forEach(([from, to]) => replace(els, from, to));
		render([5, 6, 7]);
		motion.play();
		expect(calls).toHaveLength(0);
	});

	it('updated in place while moving, goes on', () => {
		const { render, update, motion, els, offsets, calls, find } = setup();
		render([1, 2, 3]);
		update([3, 1, 2]);
		const moving = find(1)!;
		offsets.set(els.get(1)!, -10);
		calls.length = 0;

		motion.capture();
		replace(els, 1, 'new-1');
		render([3, 'new-1', 2]);
		motion.play();
		expect(moving.cancel).not.toHaveBeenCalled();
		expect(find(1)).toBeUndefined();
	});

	it('elements shared by position, only rows gone from the data count as updated in place', () => {
		// 全部渲染、元素按位置复用（没有 primaryKey 的表格）：元素相同不等于同一项
		const { render, motion, els, find } = setup();
		render([0, 1, 2, 3, 4, 5, 6, 7]);
		// 0 移到视口之外，7 从视口之外移入
		motion.capture();
		replace(els, 0, 7);
		render([7, 1, 2, 3, 4, 5, 6, 0]);
		motion.play();
		expect(y(find(0))).not.toBe(0);

		// 0 的位置换成新的一项，但 7 还在数据里
		motion.stop();
		motion.capture();
		replace(els, 7, 9);
		render([9, 1, 2, 3, 4, 5, 6, 0, 7]);
		motion.play();
		expect(els.get(9)!.textContent).toBe('0');
		expect(find(0)).toBeDefined();
	});

	it.each([
		['taken back by the browser, restored', undefined, 60],
		['scrolled meanwhile, left alone', 10, 10]
	])('frame, scroll position of the outer container: %s', (_, scrolled, expected) => {
		const { render, motion, calls, container } = setup({ getFrame: () => list.container });
		const scroller = container.parentElement!;
		let height = 60;
		let scrollTop = 60;
		// 过渡开始时撑在原来的高度
		const getHeight = () => (calls.some(item => item.el === container) ? 60 : height);
		container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: getHeight(), right: 200, bottom: getHeight() }) as any;
		// 滚动容器高 100，列表下方还有 100：总高变矮时，浏览器把滚动位置收回到最大值
		Object.defineProperties(scroller, {
			clientHeight: { get: () => 100 },
			scrollHeight: { get: () => 100 + getHeight() },
			scrollTop: { get: () => (scrollTop = Math.min(scrollTop, getHeight())) }
		});
		const scrollTo = vi.fn(({ top }: any) => (scrollTop = top));
		scroller.scrollTo = scrollTo as any;

		render([1, 2, 3]);
		motion.capture();
		render([1, 2]);
		height = 40;
		scrollTop = scrolled ?? scrollTop;
		motion.play();
		expect(scroller.scrollTop).toBe(expected);
		expect(scrollTo.mock.calls).toEqual(scrolled === undefined ? [[{ top: 60, behavior: 'instant' }]] : []);
	});
});
