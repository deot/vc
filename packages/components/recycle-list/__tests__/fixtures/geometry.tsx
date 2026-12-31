/** @jsxImportSource vue */

import { RecycleList } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref, shallowReactive, toRef } from 'vue';
import { vi } from 'vitest';
import { sleep } from './load';

export const ROW_SIZE = 40;
export const CLIENT_SIZE = 200;

/**
 * jsdom 不做布局：滚动内容的高度随列表的内容尺寸变化，滚动位置同浏览器一样限制在可滚动范围内；
 * 行高可以带小数，同浏览器一样 offsetHeight 取整、计算样式不取整。
 * 行的内容写成 `<div class="row" data-id={id} />`。在用例文件顶层调用
 * @returns 每个用例可改的几何、触发某个元素尺寸回调的函数，与读取各行画在哪里的函数
 */
export const mockGeometry = () => {
	// 视口高、视口宽、行高（按 id）、内容之前（inverted 的加载状态）与列表末尾插槽的高度、动画位移等临时撑大的滚动高度
	const geometry = { client: CLIENT_SIZE, width: 300, rows: {} as Record<number, number>, header: 0, footer: 0, overflow: 0 };

	const rowSizeOf = (el: Element) => {
		const row = el.querySelector(':scope > .row') as HTMLElement | null;
		return row ? geometry.rows[Number(row.dataset.id)] ?? ROW_SIZE : 0;
	};
	const contentSizeOf = (el: Element) => {
		const content = el.querySelector('.vc-recycle-list__content') as HTMLElement | null;
		return geometry.header + parseFloat(content?.style.height || '0') + geometry.footer;
	};
	const computeStyle = window.getComputedStyle.bind(window);
	const isWrapper = (el: Element) => el.classList.contains('vc-recycle-list__wrapper');

	const sizes: Record<string, (el: HTMLElement) => number> = {
		offsetTop: el => (el.classList.contains('vc-recycle-list__content') ? Math.round(geometry.header) : 0),
		clientWidth: el => (isWrapper(el) ? geometry.width : 0),
		offsetWidth: el => (isWrapper(el) ? geometry.width : 0),
		clientHeight: el => (isWrapper(el) ? geometry.client : 0),
		offsetHeight: (el) => {
			if (isWrapper(el)) return geometry.client;
			return Math.round(el.classList.contains('vc-scroller__content') ? contentSizeOf(el) : rowSizeOf(el));
		},
		scrollHeight: el => (isWrapper(el) ? Math.max(geometry.client, contentSizeOf(el) + geometry.overflow) : 0)
	};
	const restores: Array<() => void> = [];
	const define = (target: any, key: string, descriptor: PropertyDescriptor) => {
		const origin = Object.getOwnPropertyDescriptor(target, key);
		Object.defineProperty(target, key, { configurable: true, ...descriptor });
		restores.push(() => (origin ? Object.defineProperty(target, key, origin) : delete target[key]));
	};

	// 记录观察器：由用例触发某个元素的尺寸回调
	const observers: any[] = [];
	const resize = (el: Element) => observers.filter(ro => ro.targets.has(el)).forEach(ro => ro.trigger(el));

	beforeEach(() => {
		Object.assign(geometry, { client: CLIENT_SIZE, width: 300, rows: {}, header: 0, footer: 0, overflow: 0 });
		Object.keys(sizes).forEach(key => define(HTMLElement.prototype, key, {
			get(this: HTMLElement) { return sizes[key](this); }
		}));
		define(HTMLElement.prototype, 'offsetParent', {
			get(this: HTMLElement) { return this.classList.contains('vc-recycle-list__content') ? this.closest('.vc-recycle-list__wrapper') : null; }
		});
		// 只有内容有位置
		define(HTMLElement.prototype, 'getBoundingClientRect', {
			value(this: HTMLElement) {
				const scrolled = (this.closest('.vc-recycle-list__wrapper') as HTMLElement | null)?.scrollTop || 0;
				const isContent = this.classList.contains('vc-recycle-list__content');
				const top = isContent ? geometry.header - scrolled : 0;
				return { top, bottom: top, left: 0, right: 0, width: 0, height: 0 };
			}
		});
		vi.stubGlobal('getComputedStyle', (el: Element, pseudo?: string) => {
			const style = computeStyle(el, pseudo);
			const size = rowSizeOf(el);
			if (!size) return style;
			const overrides: any = { height: `${size}px`, boxSizing: 'border-box' };
			return new Proxy(style, { get: (target: any, key) => overrides[key] ?? target[key] });
		});
		const tops = new WeakMap<Element, number>();
		define(Element.prototype, 'scrollTop', {
			get(this: HTMLElement) {
				return Math.min(tops.get(this) || 0, Math.max(0, this.scrollHeight - this.clientHeight));
			},
			set(this: HTMLElement, value: number) {
				tops.set(this, Math.min(Math.max(0, value), Math.max(0, this.scrollHeight - this.clientHeight)));
			}
		});
		vi.stubGlobal('ResizeObserver', class extends (ResizeObserver as any) {
			constructor(callback: any) {
				super(callback);
				observers.push(this);
			}
		});
	});
	afterEach(() => {
		restores.splice(0).reverse().forEach(restore => restore());
		observers.length = 0;
		vi.unstubAllGlobals();
	});

	/**
	 * 正在渲染的行（含吸顶标题留的空位，它没有 id）画在哪里：列的起点加上前面各行的实际高度，不看记录的位置
	 * @param wrapper 单列的列表
	 * @param wrapper.element ~
	 * @returns 各行，start 以内容的起点为原点
	 */
	const getDrawnRows = ({ element }: { element: Element }) => {
		const { style, children } = element.querySelector('.vc-recycle-list__column') as HTMLElement;
		let end = parseFloat(style.transform.slice('translateY('.length)) + (parseFloat(style.paddingTop) || 0);
		return (Array.from(children) as HTMLElement[]).map((el) => {
			const start = end;
			const row = el.querySelector<HTMLElement>(':scope > .row');
			end += row ? rowSizeOf(el) : parseFloat(el.style.height);
			return { id: row ? Number(row.dataset.id) : undefined, start };
		});
	};

	return { geometry, resize, getDrawnRows };
};

export const settle = async () => {
	for (let i = 0; i < 12; i++) {
		await nextTick();
		await sleep();
	}
	// 程序化滚动后约一帧内不响应滚动事件
	await sleep(20);
};

export const buildItems = (count: number, start = 0) => Array.from({ length: count }, (_, i) => ({ id: start + i }));

/**
 * 挂载列表并等它排好版
 * @param props 列表的属性；options 中同名的字段可以在挂载后修改
 * @param options ~
 * @param options.Component 组件，默认为 RecycleList
 * @param options.render 默认插槽
 * @returns 列表实例、滚动容器与常用的操作
 */
export const mountList = async (props: any, options: { Component?: any; render?: (e: any) => any } = {}) => {
	const { Component = RecycleList, render = ({ row }: any) => <div class="row" data-id={row.id} /> } = options;
	const state = shallowReactive<any>({ primaryKey: 'id', overscan: 0, disabled: true, ...props });
	const list = ref<any>();
	const wrapper = mount(() => <Component ref={list} {...state}>{ render }</Component>, { attachTo: document.body });
	await settle();

	const el = wrapper.find('.vc-recycle-list__wrapper').element as HTMLElement;
	return {
		options: state,
		data: toRef(state, 'data'),
		list,
		el,
		wrapper,
		scroll: async (top: number) => {
			el.scrollTop = top;
			el.dispatchEvent(new Event('scroll'));
			await settle();
		}
	};
};
