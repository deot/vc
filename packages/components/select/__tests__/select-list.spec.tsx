// @vitest-environment jsdom

import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { vi } from 'vitest';
import { RecycleList } from '../../recycle-list';
import { SelectList } from '../select-list';

const renderRow = ({ row }: any) => (<div key={row.id} class="row">{row.label}</div>);
const getRows = (wrapper: any) => wrapper.findAll('.row').map((row: any) => row.element as HTMLElement);
const getActive = (wrapper: any) => wrapper.find('[data-active]').exists() ? wrapper.find('[data-active]').text() : undefined;

describe('select-list', () => {
	it('行即根节点的子元素；指针在行上移动时发出 hover（下标）', async () => {
		const onHover = vi.fn();
		const wrapper = mount(() => (
			<SelectList data={[{ id: 1, label: 'A' }, { id: 2, label: 'B' }]} onHover={onHover}>
				{{ default: renderRow }}
			</SelectList>
		));
		expect(wrapper.find('.vc-select-list').element.children.length).toBe(2);

		getRows(wrapper)[1].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
		expect(onHover).toHaveBeenCalledWith(1);
		// 不在行上时不发出
		wrapper.find('.vc-select-list').element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
		expect(onHover).toHaveBeenCalledTimes(1);
		// 只用 mousemove：列表在静止的指针下滚动时浏览器补发的 mouseover 不改变高亮
		getRows(wrapper)[0].dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
		expect(onHover).toHaveBeenCalledTimes(1);
	});

	it('高亮直接写在行的节点上；先高亮后挂载的行补上，下标随数据变化时跟随下标', async () => {
		const listRef = ref<any>();
		const data = ref<any[]>([{ id: 1, label: 'A' }]);
		const wrapper = mount(() => (
			<SelectList ref={listRef} data={data.value}>
				{{ default: renderRow }}
			</SelectList>
		));

		listRef.value.highlight(0);
		expect(getActive(wrapper)).toBe('A');

		// 尚未渲染的行：挂载时补上
		listRef.value.highlight(1);
		expect(getActive(wrapper)).toBeUndefined();
		data.value = [{ id: 1, label: 'A' }, { id: 2, label: 'B' }];
		await nextTick();
		expect(getActive(wrapper)).toBe('B');

		// 头部插入：B 的下标变为 2，第 1 行（A）成为高亮
		data.value = [{ id: 0, label: 'Z' }, ...data.value];
		await nextTick();
		expect(getActive(wrapper)).toBe('A');
		expect(wrapper.findAll('[data-active]').length).toBe(1);

		// 高亮的行卸载后不残留
		data.value = [{ id: 0, label: 'Z' }];
		await nextTick();
		expect(getActive(wrapper)).toBeUndefined();
		listRef.value.highlight(-1);
		listRef.value.scrollToIndex(-1);
		listRef.value.scrollToIndex(0);
	});
});

describe('select-list sections', () => {
	it('sticky：每组一个框，高亮、定位、指针所在的行仍按行的下标', async () => {
		const listRef = ref<any>();
		const onHover = vi.fn();
		const data = ref(['T1', 'a', 'b', 'T2', 'c'].map(label => ({ id: label, label })));
		const wrapper = mount(() => (
			<SelectList ref={listRef} data={data.value} sticky={({ row }: any) => row.id[0] === 'T'} onHover={onHover}>
				{{ default: renderRow }}
			</SelectList>
		));
		const getSections = () => Array.from(wrapper.find('.vc-select-list').element.children, el => el.textContent);
		expect(getSections()).toEqual(['T1ab', 'T2c']);
		listRef.value.highlight(3);
		expect(getActive(wrapper)).toBe('T2');
		getRows(wrapper)[4].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
		expect(onHover).toHaveBeenLastCalledWith(4);

		// 第一个开头之前的行也在框里
		data.value = [{ id: 'z', label: 'z' }, ...data.value];
		await nextTick();
		expect(getSections()).toEqual(['z', 'T1ab', 'T2c']);
		expect(getActive(wrapper)).toBe('b');
	});
});

describe('select-list padded', () => {
	it('滚到首、末行时露出列表的上下留白，其余行只滚到可视范围', async () => {
		const listRef = ref<any>();
		const data = Array.from({ length: 10 }, (_, id) => ({ id, label: `L${id}` }));
		const wrapper = mount(() => (
			<div class="scroller" style="overflow: auto">
				<SelectList ref={listRef} data={data} style="padding: 5px 0">
					{{ default: renderRow }}
				</SelectList>
			</div>
		), { attachTo: document.body });
		// 可视高度 100，每行 30：内容高 310
		const scroller = wrapper.element as HTMLElement;
		const toRect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 100, width: 100, height }) as DOMRect;
		Object.defineProperties(scroller, { clientHeight: { value: 100 }, offsetHeight: { value: 100 }, scrollHeight: { value: 310 } });
		scroller.getBoundingClientRect = () => toRect(0, 100);
		getRows(wrapper).forEach((row: HTMLElement, index: number) => {
			row.getBoundingClientRect = () => toRect(5 + index * 30 - scroller.scrollTop, 30);
		});

		listRef.value.scrollToIndex(4);
		expect(scroller.scrollTop).toBe(55);
		listRef.value.scrollToIndex(9);
		expect(scroller.scrollTop).toBe(210);
		listRef.value.scrollToIndex(0);
		expect(scroller.scrollTop).toBe(0);
		wrapper.unmount();
	});
});

describe('select-list virtualized', () => {
	it('只渲染部分行；高亮在行挂载时补上，指针移入按登记的行取下标', async () => {
		const listRef = ref<any>();
		const onHover = vi.fn();
		const data = Array.from({ length: 500 }, (_, id) => ({ id, label: `L${id}` }));
		const wrapper = mount(() => (
			<div class="vc-scroller" style="height: 200px; overflow: auto">
				<SelectList ref={listRef} data={data} virtualized onHover={onHover}>
					{{ default: renderRow }}
				</SelectList>
			</div>
		), { attachTo: document.body });
		await nextTick();
		await new Promise(r => setTimeout(r));
		await nextTick();
		const rows = getRows(wrapper);
		expect(wrapper.find('.vc-recycle-list').exists()).toBe(true);
		expect(rows.length).toBeGreaterThan(0);
		expect(rows.length).toBeLessThan(500);
		// 不额外写 data-index
		expect(rows[0].hasAttribute('data-index')).toBe(false);

		listRef.value.highlight(1);
		expect(getActive(wrapper)).toBe('L1');
		rows[2].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
		expect(onHover).toHaveBeenLastCalledWith(2);
		// 已是高亮行时不重复发出
		rows[1].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
		expect(onHover).toHaveBeenCalledTimes(1);

		// 尚未渲染的行：高亮先记下
		listRef.value.highlight(499);
		expect(getActive(wrapper)).toBeUndefined();
		wrapper.unmount();
	});

	it('scrollToIndex 交给 RecycleList，已完整可见时由它跳过（ifNeeded）', async () => {
		const listRef = ref<any>();
		const data = Array.from({ length: 50 }, (_, id) => ({ id, label: `L${id}` }));
		const wrapper = mount(() => (
			<div class="vc-scroller" style="height: 200px; overflow: auto">
				<SelectList ref={listRef} data={data} virtualized>
					{{ default: renderRow }}
				</SelectList>
			</div>
		), { attachTo: document.body });
		await nextTick();
		const spy = vi.spyOn((wrapper.findComponent(RecycleList).vm as any).$.exposed, 'scrollToIndex');

		listRef.value.scrollToIndex(3, 'start');
		expect(spy).toHaveBeenLastCalledWith(3, { align: 'start', offset: 0, ifNeeded: true });
		listRef.value.scrollToIndex(4);
		expect(spy).toHaveBeenLastCalledWith(4, { align: 'nearest', offset: 0, ifNeeded: true });
		// 首、末行：多滚出列表的上下留白；居中时不需要
		(wrapper.find('.vc-select-list').element as HTMLElement).style.padding = '5px 0';
		listRef.value.scrollToIndex(0);
		expect(spy).toHaveBeenLastCalledWith(0, { align: 'nearest', offset: -5, ifNeeded: true });
		listRef.value.scrollToIndex(49);
		expect(spy).toHaveBeenLastCalledWith(49, { align: 'nearest', offset: 5, ifNeeded: true });
		listRef.value.scrollToIndex(49, 'center');
		expect(spy).toHaveBeenLastCalledWith(49, { align: 'center', offset: 0, ifNeeded: false });
		wrapper.unmount();
	});
	it('行高带小数时，预估值与渲染出来的行一样高，不取整', async () => {
		const origin = window.getComputedStyle.bind(window);
		vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
			return this.closest('.vc-recycle-list__item') ? 33 : 0;
		});
		vi.stubGlobal('getComputedStyle', (el: Element, pseudo?: string) => {
			const style = origin(el, pseudo);
			if (!el.closest('.vc-recycle-list__item')) return style;
			// 行自己带留白：计算样式的高度不含它
			const overrides: any = el.classList.contains('row')
				? { height: '20.6px', boxSizing: 'content-box', paddingTop: '6px', paddingBottom: '6px' }
				: { height: '32.6px', boxSizing: 'border-box' };
			return new Proxy(style, { get: (target: any, key) => overrides[key] ?? target[key] });
		});
		const wrapper = mount(() => (
			<SelectList data={Array.from({ length: 100 }, (_, id) => ({ id, label: `L${id}` }))} virtualized>
				{{ default: renderRow }}
			</SelectList>
		), { attachTo: document.body });
		await new Promise(resolve => setTimeout(resolve, 100));
		const { store } = wrapper.findComponent(RecycleList).vm as any;
		expect(store.states.contentMaxSize).toBeCloseTo(3260, 2);
		wrapper.unmount();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('滚动期间根节点带 is-scrolling（只算带动了列表的滚动），停下后移除，重渲染不丢', async () => {
		vi.useFakeTimers();
		const data = ref<any[]>([{ id: 1, label: 'A' }]);
		const wrapper = mount(() => (
			<div class="outer">
				<SelectList data={data.value}>
					{{ default: renderRow }}
				</SelectList>
				<div class="other" />
			</div>
		), { attachTo: document.body });
		const list = wrapper.find('.vc-select-list').element;
		const scroll = (el: Element) => el.dispatchEvent(new Event('scroll'));

		// 与列表无关的滚动不算
		scroll(wrapper.find('.other').element);
		expect(list.classList.contains('is-scrolling')).toBe(false);

		// 所在容器滚动：立即带上；持续滚动顺延，重渲染不覆盖
		scroll(wrapper.find('.outer').element);
		expect(list.classList.contains('is-scrolling')).toBe(true);
		vi.advanceTimersByTime(100);
		scroll(wrapper.find('.outer').element);
		data.value = [{ id: 1, label: 'A' }, { id: 2, label: 'B' }];
		await nextTick();
		vi.advanceTimersByTime(100);
		expect(list.classList.contains('is-scrolling')).toBe(true);

		// 停下 SCROLL_IDLE 后移除
		vi.advanceTimersByTime(100);
		expect(list.classList.contains('is-scrolling')).toBe(false);

		wrapper.unmount();
		vi.useRealTimers();
	});
});
