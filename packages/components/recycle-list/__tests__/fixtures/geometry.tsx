/** @jsxImportSource vue */

import { RecycleList } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref, shallowReactive, toRef } from 'vue';
import { vi } from 'vitest';
import { sleep } from './load';

export const ROW_SIZE = 40;
export const CLIENT_SIZE = 200;

/**
 * jsdom 不做布局：滚动内容的高度随列表的内容尺寸变化，滚动位置同浏览器一样限制在可滚动范围内。
 * 行的内容写成 `<div class="row" data-id={id} />`。在用例文件顶层调用
 * @returns 每个用例可改的几何，与触发某个元素尺寸回调的函数
 */
export const mockGeometry = () => {
	// 视口高、视口宽、行高（按 id）、列表末尾插槽的高度、动画位移等临时撑大的滚动高度
	const geometry = { client: CLIENT_SIZE, width: 300, rows: {} as Record<number, number>, footer: 0, overflow: 0 };

	const rowSizeOf = (el: Element) => {
		const row = el.querySelector(el.classList.contains('vc-recycle-list__sticky') ? '.row' : ':scope > .row') as HTMLElement | null;
		return row ? geometry.rows[Number(row.dataset.id)] ?? ROW_SIZE : 0;
	};
	const contentSizeOf = (el: Element) => {
		const content = el.querySelector('.vc-recycle-list__content') as HTMLElement | null;
		return parseFloat(content?.style.height || '0') + geometry.footer;
	};
	const isWrapper = (el: Element) => el.classList.contains('vc-recycle-list__wrapper');

	const sizes: Record<string, (el: HTMLElement) => number> = {
		clientWidth: el => (isWrapper(el) ? geometry.width : 0),
		offsetWidth: el => (isWrapper(el) ? geometry.width : 0),
		clientHeight: el => (isWrapper(el) ? geometry.client : 0),
		offsetHeight: (el) => {
			if (isWrapper(el)) return geometry.client;
			return el.classList.contains('vc-scroller__content') ? contentSizeOf(el) : rowSizeOf(el);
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
		Object.assign(geometry, { client: CLIENT_SIZE, width: 300, rows: {}, footer: 0, overflow: 0 });
		Object.keys(sizes).forEach(key => define(HTMLElement.prototype, key, {
			get(this: HTMLElement) { return sizes[key](this); }
		}));
		// 只有内容与吸顶的舞台有位置：舞台在内容最前面，被 sticky 限制在吸附线之下
		define(HTMLElement.prototype, 'getBoundingClientRect', {
			value(this: HTMLElement) {
				const scrolled = (this.closest('.vc-recycle-list__wrapper') as HTMLElement | null)?.scrollTop || 0;
				const isContent = this.classList.contains('vc-recycle-list__content');
				const isStage = this.classList.contains('vc-recycle-list__stage');
				const top = isStage ? Math.max(-scrolled, parseFloat(this.style.top) || 0) : (isContent ? -scrolled : 0);
				return { top, bottom: top, left: 0, right: 0, width: 0, height: 0 };
			}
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

	return { geometry, resize };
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
