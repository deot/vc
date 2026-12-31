// @vitest-environment jsdom

import { Customer, Scroller } from '@deot/vc-components';
import { MScroller } from '../index.m';
import { SCROLLER_REG, getLayoutSize, getPadding, getScale, getScroller, getViewportRect } from '../utils';
import { ScrollerManager } from '../core/manager';
import { Bar } from '../scroller-bar/bar';
import { Track } from '../scroller-bar/track';
import { mount } from '@vue/test-utils';
import { defineComponent, getCurrentInstance, nextTick, onMounted, reactive, ref } from 'vue';
import { onTestFinished, vi } from 'vitest';
import * as drag from '../../../hooks/__tests__/fixtures/drag';
import { Wheel } from '@deot/helper-wheel';

const sleep = (time = 0) => new Promise(resolve => setTimeout(resolve, time));

const defineGetter = (
	obj: any,
	prop: string,
	value: any
) => {
	const old = Object.getOwnPropertyDescriptor(obj, prop);
	Object.defineProperty(obj, prop, {
		configurable: true,
		get: () => value
	});
	return () => {
		if (old) {
			Object.defineProperty(obj, prop, old);
		} else {
			delete obj[prop];
		}
	};
};

const mockSize = (
	el: any,
	{ clientWidth, clientHeight, scrollWidth, scrollHeight }: {
		clientWidth?: number;
		clientHeight?: number;
		scrollWidth?: number;
		scrollHeight?: number;
	}
) => {
	const restores: Array<() => void> = [];
	if (typeof clientWidth === 'number') restores.push(defineGetter(el, 'clientWidth', clientWidth));
	if (typeof clientHeight === 'number') restores.push(defineGetter(el, 'clientHeight', clientHeight));
	if (typeof scrollWidth === 'number') restores.push(defineGetter(el, 'scrollWidth', scrollWidth));
	if (typeof scrollHeight === 'number') restores.push(defineGetter(el, 'scrollHeight', scrollHeight));
	return () => restores.forEach(fn => fn());
};

const makeScroll = async (
	dom: Element,
	name: 'scrollTop' | 'scrollLeft',
	offset: number
) => {
	(dom as any)[name] = offset;
	const evt = new CustomEvent('scroll', {
		detail: { target: { [name]: offset } }
	});
	dom.dispatchEvent(evt);
	return sleep();
};

describe('index.ts', () => {
	it('basic', () => {
		expect(typeof Scroller).toBe('object');
	});

	it('create', async () => {
		const wrapper = mount(() => (<Scroller />));
		expect(wrapper.classes()).toContain('vc-scroller');
	});

	describe('Scroller', () => {
		it('renders structure with wrapper / content classes', async () => {
			const wrapper = mount(() => (<Scroller>content</Scroller>), { attachTo: document.body });
			await nextTick();

			expect(wrapper.find('.vc-scroller').exists()).toBe(true);
			// 根节点即 block，不再有 vc-scroller__wrapper
			expect(wrapper.classes()).not.toContain('vc-scroller__wrapper');
			expect(wrapper.find('.vc-scroller__content').exists()).toBe(true);

			wrapper.unmount();
		});

		it('卸载后节点上排队的 scroll 仍会派发：不报错', async () => {
			const wrapper = mount(() => (<Scroller>content</Scroller>), { attachTo: document.body });
			await nextTick();
			const el = wrapper.element;
			wrapper.unmount();

			expect(() => el.dispatchEvent(new Event('scroll'))).not.toThrow();
		});

		it('refresh 等待期间卸载：不报错', async () => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (<Scroller ref={scrollerRef}>content</Scroller>), { attachTo: document.body });
			await nextTick();
			const pending = scrollerRef.value.refresh();
			wrapper.unmount();

			await expect(pending).resolves.toBeUndefined();
		});

		it('always：不再使用原生滚动条（即使 native=true），渲染常显的自绘轨道', async () => {
			const wrapper = mount(() => (<Scroller native always>content</Scroller>), { attachTo: document.body });
			await nextTick();
			await nextTick();

			expect(wrapper.classes()).toContain('is-hidden');
			expect(wrapper.classes()).not.toContain('is-native');
			expect(wrapper.findAll('.vc-scroller-track')).toHaveLength(2);

			wrapper.unmount();
		});

		it('native 且未设置 always：使用原生滚动条，不渲染自绘轨道', async () => {
			const wrapper = mount(() => (<Scroller native>content</Scroller>), { attachTo: document.body });
			await nextTick();
			await nextTick();

			expect(wrapper.classes()).toContain('is-native');
			expect(wrapper.findAll('.vc-scroller-track')).toHaveLength(0);

			wrapper.unmount();
		});

		it('wheel + always：按非原生处理，由滚轮驱动', async () => {
			const wrapper = mount(() => (<Scroller native wheel always>content</Scroller>), { attachTo: document.body });
			await nextTick();

			expect(wrapper.classes()).toContain('is-wheel');

			wrapper.unmount();
		});

		it('renders height props on wrapper', () => {
			const wrapper = mount(() => (
				<Scroller height="200px">
					<div style="height: 500px"></div>
				</Scroller>
			));

			expect(wrapper.find('.vc-scroller').attributes('style')).toContain('height: 200px');
		});

		it('renders max-height props on wrapper (number prop)', () => {
			const wrapper = mount(() => (
				<Scroller maxHeight={300}>
					<div style="height: 500px"></div>
				</Scroller>
			));

			expect(wrapper.find('.vc-scroller').attributes('style')).toContain('max-height: 300px');
		});

		it('passes wrapperStyle / wrapperClass through', () => {
			const wrapper = mount(() => (
				<Scroller
					wrapperStyle="background: red"
					wrapperClass="my-wrapper"
				/>
			));

			const wrap = wrapper.find('.vc-scroller');
			expect(wrap.classes()).toContain('my-wrapper');
			expect(wrap.attributes('style')).toContain('background: red');
		});

		it('passes contentStyle / contentClass through', () => {
			const wrapper = mount(() => (
				<Scroller
					contentStyle="color: blue"
					contentClass="my-content"
				/>
			));

			const content = wrapper.find('.vc-scroller__content');
			expect(content.classes()).toContain('my-content');
			expect(content.attributes('style')).toContain('color: blue');
		});

		it('renders custom tag', () => {
			const wrapper = mount(() => (<Scroller tag="ul">x</Scroller>));

			expect(
				wrapper.find('.vc-scroller__content').element instanceof HTMLUListElement
			).toBe(true);
		});

		it('applies is-native / is-hidden class based on native prop', () => {
			const w1 = mount(() => (<Scroller native={true} />));
			expect(w1.find('.vc-scroller').classes()).toContain('is-native');

			const w2 = mount(() => (<Scroller native={false} />));
			expect(w2.find('.vc-scroller').classes()).toContain('is-hidden');
		});

		it('does not render Bar when showBar=false', async () => {
			const wrapper = mount(() => (
				<Scroller native={false} showBar={false} always height="100px">
					<div style="height: 500px"></div>
				</Scroller>
			), { attachTo: document.body });

			await nextTick();
			await nextTick();
			expect(wrapper.find('.vc-scroller-track').exists()).toBe(false);

			wrapper.unmount();
		});

		it('renders track when content overflows + always', async () => {
			const outerHeight = 200;
			const innerHeight = 500;
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} always height={`${outerHeight}px`}>
					<div style={`height: ${innerHeight}px;`}></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: outerHeight,
				scrollWidth: 200,
				scrollHeight: innerHeight
			});

			await scrollerRef.value.refresh();
			await nextTick();

			expect(wrapper.find('.vc-scroller-track.is-vertical').exists()).toBe(true);
			// 内容更高，纵向有 thumb，always 下应可见
			expect(wrapper.find('.vc-scroller-track.is-vertical').attributes('style') ?? '')
				.not.toContain('display: none');
			// 水平方向无溢出，thumbSize 为 0，整个 track 通过 v-show 隐藏
			expect(wrapper.find('.vc-scroller-track.is-horizontal').attributes('style') ?? '')
				.toContain('display: none');

			restore();
			wrapper.unmount();
		});

		it('尺寸改变、滚到边缘时只更新滚动条与淡出，不重新渲染内容', async () => {
			const scroller = ref<any>();
			const renderContent = vi.fn(() => (<p />));
			const wrapper = mount(() => (<Scroller ref={scroller} native={false} always fade>{renderContent}</Scroller>), { attachTo: document.body });
			await nextTick();
			const count = renderContent.mock.calls.length;
			const restore = mockSize(wrapper.element, { clientWidth: 100, clientHeight: 100, scrollWidth: 100, scrollHeight: 300 });
			await scroller.value.refresh();
			await nextTick();
			expect((wrapper.element as HTMLElement).dataset.fade).toBe('bottom');
			expect(wrapper.find('.vc-scroller-track.is-vertical').attributes('style') ?? '').not.toContain('display: none');
			expect(renderContent).toHaveBeenCalledTimes(count);
			restore();
			wrapper.unmount();
		});

		it.each([['Scroller', Scroller], ['MScroller', MScroller]] as const)('%s fade：还能继续滚动的一侧写在 data-fade 上，滚到头或没有溢出时去掉', async (_, Component) => {
			const scroller = ref<any>();
			const isFade = ref(true);
			const axis = ref<'x' | 'y'>();
			const wrapper = mount(() => (<Component ref={scroller} fade={isFade.value} axis={axis.value}><p /></Component>), { attachTo: document.body });
			const el = wrapper.element as HTMLElement;
			const getSides = () => el.dataset.fade?.split(' ') || [];
			expect(getSides()).toEqual([]);

			const restore = mockSize(el, { clientWidth: 100, clientHeight: 100, scrollWidth: 300, scrollHeight: 300 });
			await scroller.value.refresh();
			await nextTick();
			expect(getSides()).toEqual(['right', 'bottom']);
			await makeScroll(el, 'scrollTop', 50);
			await makeScroll(el, 'scrollLeft', 200);
			expect(getSides()).toEqual(['top', 'bottom', 'left']);
			await makeScroll(el, 'scrollTop', 199.5);
			expect(getSides()).toEqual(['top', 'left']);
			axis.value = 'y';
			await nextTick();
			expect(getSides()).toEqual(['top']);

			isFade.value = false;
			await nextTick();
			expect(getSides()).toEqual([]);
			restore();
			wrapper.unmount();
		});

		it('renders trackOffsetX / trackOffsetY in track style', async () => {
			const wrapper = mount(() => (
				<Scroller
					native={false}
					always
					height="200px"
					trackOffsetX={[0, 5, 6, 7]}
					trackOffsetY={[8, 9, 10, 11]}
				>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 1000,
				scrollHeight: 1000
			});

			await makeScroll(wrapEl, 'scrollTop', 0);
			await nextTick();

			const verticalStyle = wrapper.find('.vc-scroller-track.is-vertical').attributes('style') ?? '';
			expect(verticalStyle).toContain('top: 8px');
			expect(verticalStyle).toContain('right: 9px');

			const horizontalStyle = wrapper.find('.vc-scroller-track.is-horizontal').attributes('style') ?? '';
			expect(horizontalStyle).toContain('left: 7px');
			expect(horizontalStyle).toContain('bottom: 6px');

			restore();
			wrapper.unmount();
		});

		it('barTo teleports the track to the target selector', async () => {
			const target = document.createElement('div');
			target.className = 'bar-to-target';
			document.body.appendChild(target);

			const wrapper = mount(() => (
				<Scroller native={false} always height="200px" barTo=".bar-to-target">
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element;
			const restore = mockSize(wrapEl, {
				clientHeight: 200,
				scrollHeight: 1000
			});

			await makeScroll(wrapEl, 'scrollTop', 0);
			await nextTick();
			await nextTick();

			expect(target.querySelector('.vc-scroller-track')).toBeTruthy();

			restore();
			wrapper.unmount();
			target.parentNode?.removeChild(target);
		});

		it('does not render Bar when barTo selector is missing', async () => {
			const wrapper = mount(() => (
				<Scroller native={false} always height="200px" barTo=".does-not-exist">
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			await nextTick();
			await nextTick();

			expect(wrapper.find('.vc-scroller-track').exists()).toBe(false);

			wrapper.unmount();
		});

		it('barTo accepts an element and follows it when it changes', async () => {
			const first = document.createElement('div');
			const second = document.createElement('div');
			document.body.appendChild(first);
			document.body.appendChild(second);

			const to = ref<HTMLElement>(first);
			const wrapper = mount(() => (
				<Scroller native={false} always height="200px" barTo={to.value}>
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			await sleep();
			await nextTick();
			expect(first.querySelector('.vc-scroller-track')).toBeTruthy();

			to.value = second;
			await sleep();
			await nextTick();
			expect(first.querySelector('.vc-scroller-track')).toBeFalsy();
			expect(second.querySelector('.vc-scroller-track')).toBeTruthy();

			wrapper.unmount();
			first.remove();
			second.remove();
		});

		it('rebinds the hover container when an element barTo changes (no barTriggerElement)', async () => {
			const first = document.createElement('div');
			const second = document.createElement('div');
			document.body.appendChild(first);
			document.body.appendChild(second);

			const to = ref<HTMLElement>(first);
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} height="100px" barTo={to.value}>
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, { clientHeight: 100, scrollHeight: 1000 });
			await scrollerRef.value.refresh();
			await sleep();
			await nextTick();

			to.value = second;
			await sleep();
			await nextTick();

			const trackEl = second.querySelector('.vc-scroller-track.is-vertical') as HTMLElement;
			expect(trackEl).toBeTruthy();
			expect(trackEl.style.display).toBe('none');

			// 旧容器不再触发显示
			first.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).toBe('none');

			// 新容器触发显示 / 隐藏
			second.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).not.toBe('none');
			second.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).toBe('none');

			restore();
			wrapper.unmount();
			first.remove();
			second.remove();
		});

		it('rebinds the hover container when barTriggerElement changes', async () => {
			const a = document.createElement('div');
			a.className = 'bar-trigger-a';
			const b = document.createElement('div');
			b.className = 'bar-trigger-b';
			document.body.appendChild(a);
			document.body.appendChild(b);

			const trigger = ref('.bar-trigger-a');
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} height="100px" barTriggerElement={trigger.value}>
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, { clientHeight: 100, scrollHeight: 1000 });
			await scrollerRef.value.refresh();
			await nextTick();

			trigger.value = '.bar-trigger-b';
			await nextTick();
			await nextTick();

			const trackEl = wrapper.find('.vc-scroller-track.is-vertical').element as HTMLElement;
			a.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).toBe('none');
			b.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).not.toBe('none');

			restore();
			wrapper.unmount();
			a.remove();
			b.remove();
		});

		it('barTriggerElement shows the track while hovering an ancestor of the barTo target', async () => {
			// 轨道挂在 0 高的锚点里，锚点自身无法悬停；悬停区域交给祖先
			const trigger = document.createElement('div');
			trigger.className = 'bar-trigger-host';
			const anchor = document.createElement('div');
			trigger.appendChild(anchor);
			document.body.appendChild(trigger);

			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} height="100px" barTo={anchor} barTriggerElement=".bar-trigger-host">
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientHeight: 100,
				scrollHeight: 1000
			});
			await scrollerRef.value.refresh();
			await nextTick();
			await nextTick();

			const trackEl = anchor.querySelector('.vc-scroller-track.is-vertical') as HTMLElement;
			expect(trackEl).toBeTruthy();
			expect(trackEl.style.display).toBe('none');

			trigger.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).not.toBe('none');

			trigger.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).toBe('none');

			restore();
			wrapper.unmount();
			trigger.remove();
		});

		it('barTriggerElement resolves outside the track ancestors and falls back to the parent when missing', async () => {
			const trigger = document.createElement('div');
			trigger.className = 'bar-trigger-outside';
			document.body.appendChild(trigger);

			const mountWith = (barTriggerElement: string) => {
				const scrollerRef = ref<any>();
				const wrapper = mount(() => (
					<Scroller ref={scrollerRef} native={false} height="100px" barTriggerElement={barTriggerElement}>
						<div style="height: 1000px"></div>
					</Scroller>
				), { attachTo: document.body });
				return { wrapper, scrollerRef };
			};

			// 不是轨道的祖先：按文档首个匹配
			const outside = mountWith('.bar-trigger-outside');
			let wrapEl = outside.wrapper.find('.vc-scroller').element as HTMLElement;
			let restore = mockSize(wrapEl, { clientHeight: 100, scrollHeight: 1000 });
			await outside.scrollerRef.value.refresh();
			await nextTick();
			let trackEl = outside.wrapper.find('.vc-scroller-track.is-vertical').element as HTMLElement;
			trigger.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).not.toBe('none');
			restore();
			outside.wrapper.unmount();

			// 找不到时回退为轨道所在的容器
			const missing = mountWith('.bar-trigger-missing');
			wrapEl = missing.wrapper.find('.vc-scroller').element as HTMLElement;
			restore = mockSize(wrapEl, { clientHeight: 100, scrollHeight: 1000 });
			await missing.scrollerRef.value.refresh();
			await nextTick();
			trackEl = missing.wrapper.find('.vc-scroller-track.is-vertical').element as HTMLElement;
			trackEl.parentElement!.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).not.toBe('none');
			restore();
			missing.wrapper.unmount();

			trigger.remove();
		});

		it('emits scroll event with delegate target on wrapper scroll', async () => {
			const onScroll = vi.fn();
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} height="200px" onScroll={onScroll}>
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 200,
				scrollHeight: 1000
			});

			await scrollerRef.value.refresh();
			await nextTick();

			await makeScroll(wrapEl, 'scrollTop', 100);

			expect(onScroll).toHaveBeenCalled();
			const evt = onScroll.mock.calls[0][0];
			expect(evt.target.scrollTop).toBe(100);
			expect(evt.target.clientHeight).toBe(200);
			expect(evt.target.scrollHeight).toBe(1000);

			restore();
			wrapper.unmount();
		});

		it('exposes setScrollTop / setScrollLeft / scrollTo / on / off / refresh', async () => {
			const wrapper = mount(Scroller, {
				props: { native: false, height: '200px' },
				slots: {
					default: () => <div style="height: 1000px; width: 1000px"></div>
				},
				attachTo: document.body
			});
			await nextTick();

			const vm = wrapper.vm as any;
			expect(typeof vm.setScrollTop).toBe('function');
			expect(typeof vm.setScrollLeft).toBe('function');
			expect(typeof vm.scrollTo).toBe('function');
			expect(typeof vm.refresh).toBe('function');
			expect(typeof vm.on).toBe('function');
			expect(typeof vm.off).toBe('function');

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 1000,
				scrollHeight: 1000
			});

			vm.setScrollTop(120);
			expect(wrapEl.scrollTop).toBe(120);
			expect(vm.scrollTop).toBe(120);

			vm.setScrollLeft(80);
			expect(wrapEl.scrollLeft).toBe(80);
			expect(vm.scrollLeft).toBe(80);

			vm.scrollTo({ x: 30, y: 60 });
			expect(wrapEl.scrollTop).toBe(60);
			expect(wrapEl.scrollLeft).toBe(30);

			await vm.refresh();

			restore();
			wrapper.unmount();
		});

		it('on / off subscribes / unsubscribes scroll listeners', async () => {
			const wrapper = mount(Scroller, {
				props: { native: false, height: '200px' },
				slots: { default: () => <div style="height: 1000px"></div> },
				attachTo: document.body
			});
			await nextTick();

			const vm = wrapper.vm as any;
			const handler = vi.fn();
			vm.on(handler);

			vm.setScrollTop(50);
			expect(handler).toHaveBeenCalledTimes(1);
			expect(handler.mock.calls[0][0].target.scrollTop).toBe(50);

			vm.off(handler);
			vm.setScrollTop(100);
			expect(handler).toHaveBeenCalledTimes(1);

			wrapper.unmount();
		});

		it('thumb mousedown stops event propagation', async () => {
			const onParentClick = vi.fn();
			const wrapper = mount(() => (
				<div onClick={onParentClick}>
					<Scroller native={false} always height="200px">
						<div style="height: 1000px"></div>
					</Scroller>
				</div>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element;
			const restore = mockSize(wrapEl, {
				clientHeight: 200,
				scrollHeight: 1000
			});

			await makeScroll(wrapEl, 'scrollTop', 0);
			await nextTick();

			const thumb = wrapper.find('.vc-scroller-track__thumb');
			expect(thumb.exists()).toBe(true);
			await thumb.trigger('mousedown');

			expect(onParentClick).not.toHaveBeenCalled();

			restore();
			wrapper.unmount();
		});
	});

	describe('Scroller wheel', () => {
		it('renders root with vc-scroller + is-wheel classes', async () => {
			const wrapper = mount(() => (<Scroller wheel native={false}>x</Scroller>), { attachTo: document.body });
			await nextTick();

			expect(wrapper.classes()).toContain('vc-scroller');
			expect(wrapper.classes()).toContain('is-wheel');
			expect(wrapper.find('.vc-scroller__content').exists()).toBe(true);

			wrapper.unmount();
		});

		it('renders height / max-height props on wrapper', () => {
			const w1 = mount(() => (<Scroller wheel height="240px" />));
			expect(w1.attributes('style')).toContain('height: 240px');

			const w2 = mount(() => (<Scroller wheel maxHeight="160px" />));
			expect(w2.attributes('style')).toContain('max-height: 160px');
		});

		it('applies is-native class when native=true', () => {
			const wrapper = mount(() => (<Scroller wheel native={true} />));
			expect(wrapper.classes()).toContain('is-native');
		});

		it('does not render Bar when showBar=false', async () => {
			const wrapper = mount(() => (
				<Scroller wheel native={false} showBar={false} always height="100px">
					<div style="height: 500px"></div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();
			await nextTick();

			expect(wrapper.find('.vc-scroller-track').exists()).toBe(false);
			wrapper.unmount();
		});

		it('emits scroll on native scroll', async () => {
			const onScroll = vi.fn();
			const wrapper = mount(() => (
				<Scroller wheel native={true} height="200px" onScroll={onScroll}>
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientHeight: 200,
				scrollHeight: 1000
			});

			await makeScroll(wrapEl, 'scrollTop', 50);
			expect(onScroll).toHaveBeenCalled();
			expect(onScroll.mock.calls[0][0].target.scrollTop).toBe(50);

			restore();
			wrapper.unmount();
		});

		it('syncs position and emits scroll on external scroll when native=false', async () => {
			const onScroll = vi.fn();
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller wheel ref={scrollerRef} native={false} height="200px" onScroll={onScroll}>
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			const wrapEl = wrapper.element as HTMLElement;
			// 聚焦、scrollIntoView等由浏览器直接改写scrollTop
			await makeScroll(wrapEl, 'scrollTop', 50);

			expect(onScroll).toHaveBeenCalledTimes(1);
			expect(onScroll.mock.calls[0][0].target.scrollTop).toBe(50);
			expect(scrollerRef.value.scrollTop).toBe(50);

			wrapper.unmount();
		});

		it('does NOT emit scroll twice for its own scrollTo when native=false', async () => {
			const onScroll = vi.fn();
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller wheel ref={scrollerRef} native={false} height="200px" onScroll={onScroll}>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			scrollerRef.value.scrollTo({ x: 10, y: 20 });
			expect(onScroll).toHaveBeenCalledTimes(1);

			// scrollTo写入DOM后浏览器随后派发的scroll
			wrapper.element.dispatchEvent(new CustomEvent('scroll'));
			await sleep();
			expect(onScroll).toHaveBeenCalledTimes(1);

			wrapper.unmount();
		});

		it('wheel continues from the externally scrolled position when native=false', async () => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller wheel ref={scrollerRef} native={false} height="200px">
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 200,
				scrollHeight: 1000
			});

			await scrollerRef.value.refresh();
			await nextTick();

			await makeScroll(wrapEl, 'scrollTop', 300);

			wrapEl.dispatchEvent(new WheelEvent('wheel', {
				deltaY: 100,
				deltaX: 0,
				deltaMode: 0,
				bubbles: true,
				cancelable: true
			}));
			await sleep(30);

			// 修复前：从旧位置0开始 -> 100
			expect(scrollerRef.value.scrollTop).toBe(400);
			expect(wrapEl.scrollTop).toBe(400);

			restore();
			wrapper.unmount();
		});

		it('exposes scrollTo / setScrollTop / setScrollLeft / on / off', async () => {
			const scrollerRef = ref<any>();
			const onScroll = vi.fn();
			mount(() => (
				<Scroller
					wheel
					ref={scrollerRef}
					native={false}
					height="200px"
					onScroll={onScroll}
				>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			await nextTick();

			const exposed = scrollerRef.value;
			expect(typeof exposed.scrollTo).toBe('function');
			expect(typeof exposed.setScrollTop).toBe('function');
			expect(typeof exposed.setScrollLeft).toBe('function');
			expect(typeof exposed.on).toBe('function');
			expect(typeof exposed.off).toBe('function');

			const handler = vi.fn();
			exposed.on(handler);

			exposed.scrollTo({ x: 10, y: 20 });
			expect(onScroll).toHaveBeenCalledTimes(1);
			expect(handler).toHaveBeenCalledTimes(1);
			expect(handler.mock.calls[0][0].target.scrollTop).toBe(20);
			expect(handler.mock.calls[0][0].target.scrollLeft).toBe(10);

			exposed.off(handler);
			exposed.setScrollTop(100);
			expect(handler).toHaveBeenCalledTimes(1);
			expect(onScroll).toHaveBeenCalledTimes(2);
		});

		it('cleans up wheel listener without throwing on unmount', async () => {
			const wrapper = mount(() => (
				<Scroller wheel native={false} height="200px">
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			await nextTick();
			expect(() => wrapper.unmount()).not.toThrow();
		});

		it('wheel event triggers scroll on Y axis', async () => {
			const onScroll = vi.fn();
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller
					wheel
					ref={scrollerRef}
					native={false}
					height="200px"
					onScroll={onScroll}
				>
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 200,
				scrollHeight: 1000
			});

			await scrollerRef.value.refresh();
			await nextTick();

			wrapEl.dispatchEvent(new WheelEvent('wheel', {
				deltaY: 100,
				deltaX: 0,
				deltaMode: 0,
				bubbles: true,
				cancelable: true
			}));

			await sleep(30);

			expect(onScroll).toHaveBeenCalled();
			expect(scrollerRef.value.scrollTop).toBeGreaterThan(0);

			restore();
			wrapper.unmount();
		});

		it('wheel event triggers scroll on X axis', async () => {
			const onScroll = vi.fn();
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller
					wheel
					ref={scrollerRef}
					native={false}
					height="200px"
					stopPropagation={false}
					onScroll={onScroll}
				>
					<div style="height: 200px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 1000,
				scrollHeight: 200
			});

			await scrollerRef.value.refresh();
			await nextTick();

			wrapEl.dispatchEvent(new WheelEvent('wheel', {
				deltaX: 100,
				deltaY: 0,
				deltaMode: 0,
				bubbles: true,
				cancelable: true
			}));

			await sleep(30);

			expect(onScroll).toHaveBeenCalled();
			expect(scrollerRef.value.scrollLeft).toBeGreaterThan(0);

			restore();
			wrapper.unmount();
		});

		it('wheel is no-op when native=true (shouldWheelX/Y short-circuit)', async () => {
			const onScroll = vi.fn();
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller
					wheel
					ref={scrollerRef}
					native={true}
					height="200px"
					onScroll={onScroll}
				>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 1000,
				scrollHeight: 1000
			});

			await scrollerRef.value.refresh();
			await nextTick();

			wrapEl.dispatchEvent(new WheelEvent('wheel', {
				deltaY: 100,
				bubbles: true,
				cancelable: true
			}));
			await sleep(30);

			expect(onScroll).not.toHaveBeenCalled();

			restore();
			wrapper.unmount();
		});
	});

	describe('wheel', () => {
		const wheelOn = async (el: Element, deltaX: number, deltaY: number) => {
			el.dispatchEvent(new WheelEvent('wheel', {
				deltaX,
				deltaY,
				deltaMode: 0,
				bubbles: true,
				cancelable: true
			}));
			await sleep(30);
		};

		// 挂载并模拟 200x200 的可视区、默认 1000x1000 的内容；用例结束（含断言失败）时还原尺寸并卸载
		const setup = async (render: () => any, scrollerRef: any, content = 1000) => {
			const wrapper = mount(render, { attachTo: document.body });
			await nextTick();
			const el = wrapper.element as HTMLElement;
			const restore = mockSize(el, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: content,
				scrollHeight: content
			});
			onTestFinished(() => {
				restore();
				wrapper.unmount();
			});
			await scrollerRef.value.refresh();
			await nextTick();
			return { wrapper, el };
		};

		it('wheel defaults to false', () => {
			expect(Scroller.name).toBe('vc-scroller');
			expect((Scroller.props as any).wheel.default).toBe(false);
		});

		it('drives by wheel, syncs external scroll and skips its own scrollTo', async () => {
			const onScroll = vi.fn();
			const scrollerRef = ref<any>();
			const { wrapper, el } = await setup(() => (
				<Scroller ref={scrollerRef} wheel native={false} onScroll={onScroll}>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), scrollerRef);

			expect(wrapper.classes()).toContain('is-wheel');

			await wheelOn(el, 0, 100);
			expect(el.scrollTop).toBe(100);
			await wheelOn(el, 100, 0);
			expect(el.scrollLeft).toBe(100);

			// 聚焦、scrollIntoView 等由浏览器直接改写 scrollTop
			const calls = onScroll.mock.calls.length;
			await makeScroll(el, 'scrollTop', 300);
			expect(onScroll).toHaveBeenCalledTimes(calls + 1);
			expect(scrollerRef.value.scrollTop).toBe(300);

			// 自身 scrollTo 写入后浏览器派发的 scroll 不再重复派发
			scrollerRef.value.scrollTo({ y: 20 });
			expect(onScroll).toHaveBeenCalledTimes(calls + 2);
			el.dispatchEvent(new CustomEvent('scroll'));
			await sleep();
			expect(onScroll).toHaveBeenCalledTimes(calls + 2);
		});

		it('does not wheel past either edge, on a zero delta, or without overflow', async () => {
			const onScroll = vi.fn();
			const scrollerRef = ref<any>();
			const { el } = await setup(() => (
				<Scroller ref={scrollerRef} wheel native={false} onScroll={onScroll}>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), scrollerRef);

			// 起点再往回、取整后为 0 的增量：不滚动、不派发
			await wheelOn(el, 0, -100);
			await wheelOn(el, 0, 0.4);
			expect(el.scrollTop).toBe(0);
			expect(onScroll).not.toHaveBeenCalled();

			// 到达末端后继续向前：停在末端
			scrollerRef.value.scrollTo({ y: 800 });
			onScroll.mockClear();
			await wheelOn(el, 0, 100);
			expect(el.scrollTop).toBe(800);
			expect(onScroll).not.toHaveBeenCalled();

			// 内容不溢出：两个方向都不接管
			const noOverflowRef = ref<any>();
			const { el: noOverflow } = await setup(() => (
				<Scroller ref={noOverflowRef} wheel native={false}>
					<div style="height: 200px; width: 200px"></div>
				</Scroller>
			), noOverflowRef, 200);
			await wheelOn(noOverflow, 100, 100);
			expect([noOverflow.scrollLeft, noOverflow.scrollTop]).toEqual([0, 0]);
		});

		it('Scroller is not driven by wheel by default', async () => {
			const scrollerRef = ref<any>();
			const { wrapper, el } = await setup(() => (
				<Scroller ref={scrollerRef} native={false}>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), scrollerRef);

			expect(wrapper.classes()).not.toContain('is-wheel');
			await wheelOn(el, 0, 100);
			expect(el.scrollTop).toBe(0);
		});

		it.each([
			['wheel', { wheel: false, native: false }, { wheel: true }],
			['native', { wheel: true, native: true }, { native: false }]
		])('binds / unbinds when %s changes at runtime', async (_, initial, enabled) => {
			const state = reactive({ ...initial });
			const scrollerRef = ref<any>();
			const { wrapper, el } = await setup(() => (
				<Scroller ref={scrollerRef} wheel={state.wheel} native={state.native}>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), scrollerRef);

			expect(wrapper.classes()).not.toContain('is-wheel');
			await wheelOn(el, 0, 100);
			expect(el.scrollTop).toBe(0);

			Object.assign(state, enabled);
			await nextTick();
			expect(wrapper.classes()).toContain('is-wheel');
			await wheelOn(el, 0, 100);
			expect(el.scrollTop).toBe(100);

			Object.assign(state, initial);
			await nextTick();
			expect(wrapper.classes()).not.toContain('is-wheel');
			await wheelOn(el, 0, 100);
			expect(el.scrollTop).toBe(100);
		});

		it.each([
			[false, true],
			[true, false]
		])('native=%s: binds Wheel on the root = %s', async (native, expected) => {
			// 不统计 addEventListener('wheel')：@vue/test-utils 会给根节点挂上所有原生事件
			const spy = vi.spyOn(Wheel.prototype, 'on');
			const wrapper = mount(() => (
				<Scroller wheel native={native}>
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });
			onTestFinished(() => {
				spy.mockRestore();
				wrapper.unmount();
			});
			await nextTick();

			const bound = spy.mock.contexts.some((wheel: any) => wheel.el === wrapper.element);
			expect(bound).toBe(expected);
		});
	});

	describe('axis / scrollTo duration', () => {
		const mountX = async (props: any = {}) => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} axis="x" native={false} {...props}>
					<div style="width: 1000px">x</div>
				</Scroller>
			), { attachTo: document.body });
			await nextTick();
			const el = wrapper.element as HTMLElement;
			const restore = mockSize(el, { clientWidth: 200, clientHeight: 40, scrollWidth: 1000, scrollHeight: 40 });
			await scrollerRef.value.refresh();
			await nextTick();
			return { wrapper, el, scrollerRef, restore };
		};
		const wheel = (el: Element, deltaX: number, deltaY: number) => {
			const e = new WheelEvent('wheel', { deltaX, deltaY, deltaMode: 0, bubbles: true, cancelable: true });
			el.dispatchEvent(e);
			return e;
		};

		it('axis locks to one direction: is-x class, both wheel deltas scroll x, passes on at the edge', async () => {
			const { wrapper, el, scrollerRef, restore } = await mountX();
			expect(wrapper.classes()).toEqual(expect.arrayContaining(['is-x']));
			expect(wrapper.classes()).not.toContain('is-wheel');

			const e1 = wheel(el, 0, 120);
			await sleep(30);
			expect(e1.defaultPrevented).toBe(true);
			expect(el.scrollLeft).toBe(120);
			expect(scrollerRef.value.scrollLeft).toBe(120);

			wheel(el, 80, 0);
			await sleep(30);
			expect(el.scrollLeft).toBe(200);

			// 停手（超过 30ms）后已在起点：向前滚动直接交给外层
			await makeScroll(el, 'scrollLeft', 0);
			await sleep(50);
			expect(wheel(el, 0, -120).defaultPrevented).toBe(false);

			// 同一段手势里刚滚到起点：先拦住，松开后再交给外层
			wheel(el, 0, 120);
			await makeScroll(el, 'scrollLeft', 0);
			expect(wheel(el, 0, -120).defaultPrevented).toBe(true);
			await sleep(50);
			// 排队中的滚轮增量已写入，再回到起点
			await makeScroll(el, 'scrollLeft', 0);
			expect(wheel(el, 0, -120).defaultPrevented).toBe(false);

			expect((Scroller as any).props.axis.validator('y')).toBe(true);
			expect((Scroller as any).props.axis.validator('xy')).toBe(false);
			restore();
			wrapper.unmount();
		});

		it('pinch zoom (ctrl + wheel, multi-touch) is left to the browser', async () => {
			const { wrapper, el, restore } = await mountX({ wheel: true });

			const zoom = new WheelEvent('wheel', { deltaY: 120, ctrlKey: true, bubbles: true, cancelable: true });
			el.dispatchEvent(zoom);
			await sleep(30);
			expect(zoom.defaultPrevented).toBe(false);
			expect(el.scrollLeft).toBe(0);

			const touch = (type: string, points: number[]) => {
				const e = new Event(type, { bubbles: true, cancelable: true });
				const touches = points.map(x => ({ screenX: x, screenY: 0 }));
				Object.assign(e, { touches, changedTouches: touches });
				el.dispatchEvent(e);
				return e;
			};
			touch('touchstart', [100, 200]);
			expect(touch('touchmove', [60, 240]).defaultPrevented).toBe(false);
			await sleep(30);
			expect(el.scrollLeft).toBe(0);

			// 单指仍由 Scroller 模拟滚动
			touch('touchstart', [100]);
			expect(touch('touchmove', [60]).defaultPrevented).toBe(true);
			await sleep(30);
			expect(el.scrollLeft).toBe(40);
			restore();
			wrapper.unmount();
		});

		it('scrollTo duration animates, and the next scrollTo or a wheel cancels it', async () => {
			const { wrapper, el, scrollerRef, restore } = await mountX();

			scrollerRef.value.scrollTo({ x: 600, duration: 300 });
			await sleep(60);
			expect(el.scrollLeft).toBeGreaterThan(0);
			expect(el.scrollLeft).toBeLessThan(600);
			await sleep(400);
			expect(el.scrollLeft).toBe(600);
			el.dispatchEvent(new Event('scroll'));
			await nextTick();
			// 由 scroll 事件同步
			expect(scrollerRef.value.scrollLeft).toBe(600);

			// 超出范围的目标限制在可滚动范围内
			scrollerRef.value.scrollTo({ x: 5000, duration: 100 });
			await sleep(200);
			expect(el.scrollLeft).toBe(800);

			// 新的 scrollTo 取消进行中的动画
			scrollerRef.value.scrollTo({ x: 0, duration: 300 });
			await sleep(30);
			scrollerRef.value.scrollTo({ x: 300 });
			await sleep(400);
			expect(el.scrollLeft).toBe(300);

			// 滚轮同样取消
			scrollerRef.value.scrollTo({ x: 0, duration: 300 });
			await sleep(30);
			el.dispatchEvent(new Event('scroll'));
			await nextTick();
			wheel(el, 0, 50);
			await sleep(400);
			const settled = el.scrollLeft;
			await sleep(100);
			expect(el.scrollLeft).toBe(settled);
			expect(settled).toBeGreaterThan(0);

			restore();
			wrapper.unmount();
		});

		it('unmount cancels an animation in flight', async () => {
			const { wrapper, el, scrollerRef, restore } = await mountX();
			scrollerRef.value.scrollTo({ x: 600, duration: 300 });
			await sleep(30);
			const at = el.scrollLeft;
			wrapper.unmount();
			await sleep(400);
			expect(el.scrollLeft).toBe(at);
			restore();
		});
	});

	describe('Bar mode', () => {
		const flush = async () => {
			await sleep();
			await nextTick();
			await nextTick();
		};
		const tracksIn = (el: Element) => [...el.children].filter(
			child => child.classList.contains('vc-scroller-track')
		) as HTMLElement[];
		const trackOf = (tracks: HTMLElement[], cls: string) => tracks.find(el => el.classList.contains(cls))!;
		// 保留真实 Transition：默认的 transition-stub 会多包一层，无法验证轨道是滚动容器的直接子元素

		it('Scroller wheel pins tracks with sticky inside the wrapper', async () => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller
					wheel
					ref={scrollerRef}
					native={false}
					always
					height="200px"
					trackOffsetX={[0, 5, 6, 7]}
					trackOffsetY={[8, 9, 10, 11]}
				>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body, global: { stubs: { transition: false } } });

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 1000,
				scrollHeight: 1000
			});
			await scrollerRef.value.refresh();
			await flush();

			// 轨道是滚动容器的直接子元素
			const tracks = tracksIn(wrapEl);
			expect(tracks.length).toBe(2);
			tracks.forEach(el => expect(el.classList.contains('is-sticky')).toBe(true));

			// 竖轨：长度 = 可视高度 - 上偏移，负 margin 抵消占位
			const vertical = trackOf(tracks, 'is-vertical');
			expect(vertical.style.top).toBe('8px');
			expect(vertical.style.height).toBe('192px');
			expect(vertical.style.marginTop).toBe('-192px');
			expect(vertical.style.marginRight).toBe('9px');
			expect(vertical.style.getPropertyValue('--vc-scroller-track-offset')).toBe('9px');

			// 横轨：长度 = 可视宽度 - 左偏移
			const horizontal = trackOf(tracks, 'is-horizontal');
			expect(horizontal.style.left).toBe('7px');
			expect(horizontal.style.bottom).toBe('6px');
			expect(horizontal.style.width).toBe('193px');
			expect(horizontal.style.marginLeft).toBe('7px');
			expect(horizontal.style.getPropertyValue('--vc-scroller-track-offset')).toBe('6px');

			// 滚动后不再用 transform 补偿位移
			scrollerRef.value.scrollTo({ x: 100, y: 300 });
			await nextTick();
			tracks.forEach(el => expect(el.getAttribute('style') ?? '').not.toContain('translate('));

			restore();
			wrapper.unmount();
		});

		it('Scroller wheel with barTo keeps tracks absolute in the target', async () => {
			const target = document.createElement('div');
			target.className = 'bar-to-wheel-target';
			document.body.appendChild(target);

			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller
					wheel
					ref={scrollerRef}
					native={false}
					always
					height="200px"
					barTo=".bar-to-wheel-target"
					trackOffsetY={[8, 9, 10, 11]}
				>
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body, global: { stubs: { transition: false } } });

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 1000,
				scrollHeight: 1000
			});
			await scrollerRef.value.refresh();
			await flush();

			expect(tracksIn(wrapEl).length).toBe(0);
			const tracks = tracksIn(target);
			expect(tracks.length).toBe(2);
			tracks.forEach((el) => {
				expect(el.classList.contains('is-sticky')).toBe(false);
				expect(el.style.marginTop).toBe('');
				expect(el.style.getPropertyValue('--vc-scroller-track-offset')).toBe('');
			});
			const vertical = trackOf(tracks, 'is-vertical');
			expect(vertical.style.top).toBe('8px');
			expect(vertical.style.right).toBe('9px');
			expect(vertical.style.height).toBe('');

			restore();
			wrapper.unmount();
			target.parentNode?.removeChild(target);
		});

		it('Scroller is a single layer: the root scrolls and pins tracks with sticky', async () => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} always height="200px" class="custom">
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body, global: { stubs: { transition: false } } });

			const root = wrapper.element as HTMLElement;
			// 根节点即 vc-scroller（滚动容器），class 直接作用在滚动元素上
			expect(root.classList.contains('vc-scroller')).toBe(true);
			expect(root.classList.contains('vc-scroller__wrapper')).toBe(false);
			expect(root.classList.contains('custom')).toBe(true);
			expect(root.style.height).toBe('200px');
			expect(scrollerRef.value.wrapper).toBe(root);
			expect(root.firstElementChild!.classList.contains('vc-scroller__content')).toBe(true);

			const restore = mockSize(root, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 1000,
				scrollHeight: 1000
			});
			await scrollerRef.value.refresh();
			await flush();

			const tracks = tracksIn(root);
			expect(tracks.length).toBe(2);
			tracks.forEach(el => expect(el.classList.contains('is-sticky')).toBe(true));

			restore();
			wrapper.unmount();
		});

		it.each([
			['Scroller', {}],
			['Scroller wheel', { wheel: true }]
		])('%s offsets sticky tracks by the wrapper padding', async (_label, attrs) => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} {...attrs} native={false} always height="200px" style="padding: 10px 20px 30px 40px">
					<div style="height: 1000px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body, global: { stubs: { transition: false } } });

			const root = wrapper.element as HTMLElement;
			const restore = mockSize(root, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 1000,
				scrollHeight: 1000
			});
			await scrollerRef.value.refresh();
			await flush();

			const tracks = tracksIn(root);
			// 横轨：左 padding 用负偏移与负 margin 抵消，底 padding 用 transform 平移（负 margin-bottom 在 Safari 下会吃掉底 padding）
			const horizontal = trackOf(tracks, 'is-horizontal');
			expect(horizontal.style.left).toBe('-40px');
			expect(horizontal.style.bottom).toBe('0px');
			expect(horizontal.style.width).toBe('200px');
			expect(horizontal.style.marginLeft).toBe('-40px');
			expect(horizontal.style.marginRight).toBe('-20px');
			expect(horizontal.style.marginBottom).toBe('');
			expect(horizontal.style.transform).toBe('translateY(30px)');
			expect(horizontal.style.getPropertyValue('--vc-scroller-track-offset')).toBe('0px');

			// 竖轨：上 padding 用负偏移，右 padding 用 transform 平移（负 margin 会撑大 scrollWidth），长度扣掉底 padding
			const vertical = trackOf(tracks, 'is-vertical');
			expect(vertical.style.top).toBe('-10px');
			expect(vertical.style.height).toBe('170px');
			expect(vertical.style.marginTop).toBe('-170px');
			expect(vertical.style.marginBottom).toBe('');
			expect(vertical.style.transform).toBe('translateX(20px)');
			expect(vertical.style.getPropertyValue('--vc-scroller-track-offset')).toBe('0px');
			// 扣掉的底 padding 由伪元素补齐（点击区域与背景）
			expect(vertical.style.getPropertyValue('--vc-scroller-track-extend')).toBe('30px');

			restore();
			wrapper.unmount();
		});

		it('Bar mode=translate compensates the scroll offset with transform', async () => {
			const host = document.createElement('div');
			const target = document.createElement('div');
			target.id = 'bar-translate-target';
			document.body.append(host, target);

			const state = reactive<{ to?: string }>({});
			const wrapper = mount(() => (
				<Bar
					native={false}
					always
					mode="translate"
					to={state.to}
					wrapperW={200}
					wrapperH={200}
					contentW={1000}
					contentH={1000}
					scrollX={30}
					scrollY={40}
				/>
			), { attachTo: host, global: { stubs: { transition: false } } });
			await flush();

			// attachTo 会在 host 内再包一层挂载节点
			const tracks = [...host.querySelectorAll('.vc-scroller-track')] as HTMLElement[];
			expect(tracks.length).toBe(2);
			tracks.forEach((el) => {
				expect(el.classList.contains('is-sticky')).toBe(false);
				// transform 可能带厂商前缀，读 style 属性
				expect(el.getAttribute('style') ?? '').toContain('translate(30px, 40px)');
			});

			// 移出滚动容器后不再补偿
			state.to = '#bar-translate-target';
			await flush();
			const moved = tracksIn(target);
			expect(moved.length).toBe(2);
			moved.forEach(el => expect(el.getAttribute('style') ?? '').not.toContain('translate('));

			wrapper.unmount();
			host.remove();
			target.remove();
		});
	});

	describe('Track interactions', () => {
		it.each([
			['Scroller', {}],
			['Scroller wheel', { wheel: true }]
		])('passes track styling through %s', async (_label, attrs) => {
			const wrapper = mount(Scroller, {
				props: {
					...attrs,
					native: false,
					trackClass: 'custom-track',
					trackStyle: { opacity: '0.5' }
				}
			});
			await nextTick();
			await nextTick();

			const tracks = wrapper.findAll('.vc-scroller-track');
			expect(tracks).toHaveLength(2);
			tracks.forEach((track) => {
				expect(track.classes()).toContain('custom-track');
				expect((track.element as HTMLElement).style.opacity).toBe('0.5');
			});
			wrapper.unmount();
		});

		it('容器尺寸变化时同步写入滑块位置，不等下一帧（滑块不留在轨道外撑大 scrollHeight）', async () => {
			const size = ref(400);
			const trackRef = ref<any>();
			const wrapper = mount(() => (
				<Track ref={trackRef} vertical always wrapperSize={size.value} contentSize={1200} />
			), { attachTo: document.body });
			const thumb = wrapper.find('.vc-scroller-track__thumb').element as HTMLElement;
			const getMove = () => parseFloat((thumb.getAttribute('style') || '').split('translateY(')[1]);

			trackRef.value.scrollTo(600);
			await sleep(50);
			const before = getMove();
			expect(before).toBeGreaterThan(70);

			// 内容变少：轨道变为 100px，滑块（最小 30px）最多移动 70px
			size.value = 100;
			await nextTick();
			expect(getMove()).toBeLessThanOrEqual(70);

			wrapper.unmount();
		});

		it('clicking on vertical track moves scrollTop (handleClickTrack)', async () => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} always height="100px">
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 100,
				clientHeight: 100,
				scrollWidth: 100,
				scrollHeight: 1000
			});
			await scrollerRef.value.refresh();
			await nextTick();

			const track = wrapper.find('.vc-scroller-track.is-vertical');
			expect(track.exists()).toBe(true);

			const rectSpy = vi.spyOn(track.element, 'getBoundingClientRect').mockReturnValue({
				top: 0,
				left: 0,
				right: 6,
				bottom: 100,
				width: 6,
				height: 100,
				x: 0,
				y: 0,
				toJSON: () => ({})
			} as DOMRect);

			await track.trigger('mousedown', { clientY: 80, button: 0 });
			await nextTick();

			expect(scrollerRef.value.scrollTop).toBeGreaterThan(0);

			rectSpy.mockRestore();
			restore();
			wrapper.unmount();
		});

		it('clicking on horizontal track moves scrollLeft', async () => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} always height="100px">
					<div style="height: 100px; width: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 100,
				clientHeight: 100,
				scrollWidth: 1000,
				scrollHeight: 100
			});
			await scrollerRef.value.refresh();
			await nextTick();

			const track = wrapper.find('.vc-scroller-track.is-horizontal');
			expect(track.exists()).toBe(true);

			const rectSpy = vi.spyOn(track.element, 'getBoundingClientRect').mockReturnValue({
				top: 0,
				left: 0,
				right: 100,
				bottom: 6,
				width: 100,
				height: 6,
				x: 0,
				y: 0,
				toJSON: () => ({})
			} as DOMRect);

			await track.trigger('mousedown', { clientX: 80, button: 0 });
			await nextTick();

			expect(scrollerRef.value.scrollLeft).toBeGreaterThan(0);

			rectSpy.mockRestore();
			restore();
			wrapper.unmount();
		});

		describe('thumb drag gesture', () => {
			const mountThumb = async () => {
				const scrollerRef = ref<any>();
				const wrapper = mount(() => (
					<Scroller ref={scrollerRef} native={false} always height="100px">
						<div style="height: 1000px"></div>
					</Scroller>
				), { attachTo: document.body });

				const restore = mockSize(wrapper.find('.vc-scroller').element as HTMLElement, {
					clientWidth: 100,
					clientHeight: 100,
					scrollWidth: 100,
					scrollHeight: 1000
				});
				await scrollerRef.value.refresh();
				await nextTick();

				return {
					wrapper,
					restore,
					thumb: wrapper.find('.vc-scroller-track.is-vertical .vc-scroller-track__thumb').element,
					scrollTop: () => scrollerRef.value.scrollTop
				};
			};
			const fireMouse = async (
				el: EventTarget,
				type: 'mousedown' | 'mousemove' | 'mouseup',
				clientY: number,
				init: MouseEventInit = {}
			) => {
				drag.fireMouse(el, type, { clientY, ...init });
				await nextTick();
			};
			const { blocked } = drag;

			it('keeps following and ends when the pointer is outside the viewport', async () => {
				const { wrapper, restore, thumb, scrollTop } = await mountThumb();

				await fireMouse(thumb, 'mousedown', 5);
				// 指针在视口外时事件的 target 是 <html>，冒泡不到 body
				await fireMouse(document.documentElement, 'mousemove', 30);
				const top = scrollTop();
				expect(top).toBeGreaterThan(0);

				await fireMouse(document.documentElement, 'mouseup', 30);
				// 松开后，不按键的移动不再拖动
				await fireMouse(document.body, 'mousemove', 60, { buttons: 0 });
				expect(scrollTop()).toBe(top);

				restore();
				wrapper.unmount();
			});

			it('stops following when the primary button is no longer pressed without a mouseup', async () => {
				const { wrapper, restore, thumb, scrollTop } = await mountThumb();

				await fireMouse(thumb, 'mousedown', 5);
				await fireMouse(document.body, 'mousemove', 30);
				const top = scrollTop();
				expect(top).toBeGreaterThan(0);

				// 右键菜单、原生拖拽等吞掉了 mouseup：下一次移动时主键已松开
				await fireMouse(document.body, 'mousemove', 60, { buttons: 0 });
				expect(scrollTop()).toBe(top);

				// 已解绑：之后按着主键移动也不再拖动
				await fireMouse(document.body, 'mousemove', 80);
				expect(scrollTop()).toBe(top);

				restore();
				wrapper.unmount();
			});

			it('blocks text selection while dragging without taking over document.body.onselectstart', async () => {
				const { wrapper, restore, thumb } = await mountThumb();
				const own = () => {};
				document.body.onselectstart = own;

				await fireMouse(thumb, 'mousedown', 5);
				expect(blocked('selectstart')).toBe(true);
				expect(document.body.onselectstart).toBe(own);

				await fireMouse(document.body, 'mouseup', 5);
				expect(blocked('selectstart')).toBe(false);
				expect(document.body.onselectstart).toBe(own);

				document.body.onselectstart = null;
				restore();
				wrapper.unmount();
			});

			it('restores text selection when unmounted while dragging', async () => {
				const { wrapper, restore, thumb } = await mountThumb();

				await fireMouse(thumb, 'mousedown', 5);
				restore();
				wrapper.unmount();

				expect(blocked('selectstart')).toBe(false);
				expect(document.body.onselectstart).toBe(null);
			});

			it('ctrl + click does not start a drag', async () => {
				const { wrapper, restore, thumb, scrollTop } = await mountThumb();

				await fireMouse(thumb, 'mousedown', 5, { ctrlKey: true });
				await fireMouse(document.body, 'mousemove', 50);
				expect(scrollTop()).toBe(0);

				restore();
				wrapper.unmount();
			});

			it('non-primary mousedown on the thumb neither drags nor reaches the track', async () => {
				const { wrapper, restore, thumb, scrollTop } = await mountThumb();

				// 冒泡到轨道会按点击位置跳转
				await fireMouse(thumb, 'mousedown', 80, { button: 2, buttons: 2 });
				await fireMouse(thumb, 'mousedown', 80, { button: 1, buttons: 4 });
				expect(scrollTop()).toBe(0);

				// 也没有进入拖动
				await fireMouse(document.body, 'mousemove', 120, { buttons: 2 });
				expect(scrollTop()).toBe(0);

				restore();
				wrapper.unmount();
			});
		});

		it('mousemove on track parent shows track; mouseleave hides it', async () => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} height="100px">
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientHeight: 100,
				scrollHeight: 1000
			});
			await scrollerRef.value.refresh();
			await nextTick();

			const trackEl = wrapper.find('.vc-scroller-track.is-vertical').element as HTMLElement;
			const parentEl = trackEl.parentElement!;

			parentEl.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).not.toBe('none');

			parentEl.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
			await nextTick();
			expect(trackEl.style.display).toBe('none');

			restore();
			wrapper.unmount();
		});

		it('scrollTo updates thumb transform via rAF', async () => {
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} always height="100px">
					<div style="height: 1000px"></div>
				</Scroller>
			), { attachTo: document.body });

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientHeight: 100,
				scrollHeight: 1000
			});
			await scrollerRef.value.refresh();
			await nextTick();

			scrollerRef.value.setScrollTop(200);
			await sleep(50);

			const thumb = wrapper.find('.vc-scroller-track.is-vertical .vc-scroller-track__thumb').element as HTMLElement;
			expect(thumb.style.transform || thumb.getAttribute('style') || '').toMatch(/translateY/);

			restore();
			wrapper.unmount();
		});
	});

	describe('render reconciliation', () => {
		it('Scroller does not re-render renderItem on scroll', async () => {
			const renderItem = vi.fn((props: any) => <div class="item">{ props.index }</div>);
			const renderList = vi.fn((props: any) => {
				const { length } = props;
				return Array.from({ length }, (_, i) => i + 1).map(item => (
					<Customer key={item} render={renderItem} index={item} />
				));
			});

			const length = ref(100);
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} native={false} height="200px">
					<Customer length={length.value} render={renderList} />
				</Scroller>
			), { attachTo: document.body });

			await nextTick();

			expect(renderList).toHaveBeenCalledTimes(1);
			expect(renderItem).toHaveBeenCalledTimes(100);
			expect(wrapper.findAll('.item').length).toBe(100);

			const wrapEl = wrapper.find('.vc-scroller').element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 200,
				scrollHeight: 1000
			});

			await scrollerRef.value.refresh();
			await nextTick();

			// 滚动多次, renderItem不应被再次调用
			await makeScroll(wrapEl, 'scrollTop', 100);
			await makeScroll(wrapEl, 'scrollTop', 200);
			await makeScroll(wrapEl, 'scrollTop', 300);

			expect(renderItem).toHaveBeenCalledTimes(100);
			expect(renderList).toHaveBeenCalledTimes(1);

			// 确保新增1条数据后renderItem只执行1次, 而不是执行101次
			length.value = 101;
			await nextTick();

			expect(renderList).toHaveBeenCalledTimes(2);
			expect(renderItem).toHaveBeenCalledTimes(101);
			expect(wrapper.findAll('.item').length).toBe(101);

			restore();
			wrapper.unmount();
		});

		it('Scroller wheel does not re-render renderItem on wheel scroll', async () => {
			const renderItem = vi.fn((props: any) => <div class="item">{ props.index }</div>);
			const renderList = vi.fn((props: any) => {
				const { length } = props;
				return Array.from({ length }, (_, i) => i + 1).map(item => (
					<Customer key={item} render={renderItem} index={item} />
				));
			});

			const length = ref(100);
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller wheel ref={scrollerRef} native={false} height="200px">
					<Customer length={length.value} render={renderList} />
				</Scroller>
			), { attachTo: document.body });

			await nextTick();

			expect(renderList).toHaveBeenCalledTimes(1);
			expect(renderItem).toHaveBeenCalledTimes(100);
			expect(wrapper.findAll('.item').length).toBe(100);

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 200,
				scrollHeight: 1000
			});

			await scrollerRef.value.refresh();
			await nextTick();

			// wheel滚动多次, renderItem不应被再次调用
			wrapEl.dispatchEvent(new WheelEvent('wheel', {
				deltaY: 100,
				deltaX: 0,
				deltaMode: 0,
				bubbles: true,
				cancelable: true
			}));
			await sleep(30);

			wrapEl.dispatchEvent(new WheelEvent('wheel', {
				deltaY: 200,
				deltaX: 0,
				deltaMode: 0,
				bubbles: true,
				cancelable: true
			}));
			await sleep(30);

			expect(scrollerRef.value.scrollTop).toBeGreaterThan(0);
			expect(renderItem).toHaveBeenCalledTimes(100);
			expect(renderList).toHaveBeenCalledTimes(1);

			// 确保新增1条数据后renderItem只执行1次, 而不是执行101次
			length.value = 101;
			await nextTick();

			expect(renderList).toHaveBeenCalledTimes(2);
			expect(renderItem).toHaveBeenCalledTimes(101);
			expect(wrapper.findAll('.item').length).toBe(101);

			restore();
			wrapper.unmount();
		});

		it('Scroller wheel does not re-render v-for renderItem on wheel scroll', async () => {
			const renderItem = vi.fn((props: any) => <p class="item">{ props.index }</p>);

			const count = ref(100);
			const scrollerRef = ref<any>();
			const wrapper = mount(() => (
				<Scroller wheel ref={scrollerRef} native={false} height="200px">
					{
						Array.from({ length: count.value }, (_, i) => i + 1).map(item => (
							<Customer key={item} render={renderItem} index={item} />
						))
					}
				</Scroller>
			), { attachTo: document.body });

			await nextTick();

			expect(renderItem).toHaveBeenCalledTimes(100);
			expect(wrapper.findAll('.item').length).toBe(100);

			const wrapEl = wrapper.element as HTMLElement;
			const restore = mockSize(wrapEl, {
				clientWidth: 200,
				clientHeight: 200,
				scrollWidth: 200,
				scrollHeight: 1000
			});

			await scrollerRef.value.refresh();
			await nextTick();

			wrapEl.dispatchEvent(new WheelEvent('wheel', {
				deltaY: 150,
				deltaX: 0,
				deltaMode: 0,
				bubbles: true,
				cancelable: true
			}));
			await sleep(30);

			expect(scrollerRef.value.scrollTop).toBeGreaterThan(0);
			expect(renderItem).toHaveBeenCalledTimes(100);

			// 新增一条仅触发一次新增项的渲染
			count.value = 101;
			await nextTick();

			expect(renderItem).toHaveBeenCalledTimes(101);
			expect(wrapper.findAll('.item').length).toBe(101);

			restore();
			wrapper.unmount();
		});
	});

	describe('MScroller', () => {
		it('根节点为桌面端结构加标记类 vcm-scroller，仍按 vc-scroller 识别为滚动容器', async () => {
			const wrapper = mount(() => (<MScroller>content</MScroller>), { attachTo: document.body });
			await nextTick();

			expect(wrapper.classes()).toEqual(expect.arrayContaining(['vc-scroller', 'vcm-scroller']));
			expect(SCROLLER_REG.test(wrapper.element.className)).toBe(true);
			expect(wrapper.find('.vc-scroller__content').exists()).toBe(true);
			expect(ScrollerManager.get(wrapper.element as HTMLElement)).toBeTruthy();

			wrapper.unmount();
		});

		it('数字 height / maxHeight 为 750 稿长度，字符串原样使用；桌面端数字仍为 px', () => {
			const mobile = mount(() => (<MScroller height={400} maxHeight={600} />));
			const style = (mobile.element as HTMLElement).getAttribute('style')!;
			expect(style).toContain('height: calc(var(--vc-rem) * 400)');
			expect(style).toContain('max-height: calc(var(--vc-rem) * 600)');

			const text = mount(() => (<MScroller height="50vh" />));
			expect((text.element as HTMLElement).style.height).toBe('50vh');

			const desktop = mount(() => (<Scroller height={400} maxHeight={600} />));
			expect((desktop.element as HTMLElement).style.height).toBe('400px');
			expect((desktop.element as HTMLElement).style.maxHeight).toBe('600px');
		});

		it('未设置 always：始终使用原生滚动条，native=false 不生效，wheel 也不接管', async () => {
			const wrapper = mount(() => (<MScroller native={false} wheel>content</MScroller>), { attachTo: document.body });
			await nextTick();
			await nextTick();

			expect(wrapper.classes()).toContain('is-native');
			expect(wrapper.classes()).not.toContain('is-hidden');
			expect(wrapper.classes()).not.toContain('is-wheel');
			expect(wrapper.find('.vc-scroller-track').exists()).toBe(false);

			wrapper.unmount();
		});

		it('always：隐藏原生滚动条，轨道是根节点的直接子元素', async () => {
			// 不替换 Transition：测试工具默认的占位元素会多包一层
			const wrapper = mount(() => (<MScroller always>content</MScroller>), {
				attachTo: document.body,
				global: { stubs: { transition: false } }
			});
			await nextTick();
			await nextTick();

			expect(wrapper.classes()).toContain('is-hidden');
			expect(wrapper.classes()).not.toContain('is-native');
			// 移动端样式按 .vcm-scroller > .vc-scroller-track 匹配
			expect(wrapper.element.querySelectorAll(':scope > .vc-scroller-track')).toHaveLength(2);

			wrapper.unmount();
		});
	});

	describe('utils', () => {
		it('getPadding reads the computed padding as [top, right, bottom, left]', () => {
			const el = document.createElement('div');
			document.body.appendChild(el);
			expect(getPadding(el)).toEqual([0, 0, 0, 0]);

			el.style.padding = '10px 20px 30px 40px';
			expect(getPadding(el)).toEqual([10, 20, 30, 40]);

			el.remove();
		});

		it('getViewportRect excludes border and padding, and scales them with the element', () => {
			const el = document.createElement('div');
			el.style.padding = '10px 20px 30px 40px';
			document.body.appendChild(el);
			const restores = [
				defineGetter(el, 'clientTop', 2),
				defineGetter(el, 'clientLeft', 3),
				defineGetter(el, 'clientWidth', 300),
				defineGetter(el, 'clientHeight', 200),
				defineGetter(el, 'offsetHeight', 205)
			];
			const rect = (height: number) => ({ top: 100, left: 50, right: 0, bottom: 0, width: 0, height, x: 0, y: 0, toJSON: () => ({}) });

			// 未缩放：可视区 = 边框盒 - 边框 - padding
			el.getBoundingClientRect = () => rect(205);
			expect(getViewportRect(el)).toEqual({ top: 112, right: 333, bottom: 272, left: 93, scale: 1 });

			// 祖先 transform: scale(0.5)：边框与 padding 按同一比例换算
			el.getBoundingClientRect = () => rect(102.5);
			expect(getViewportRect(el)).toEqual({ top: 106, right: 191.5, bottom: 186, left: 71.5, scale: 0.5 });

			restores.forEach(fn => fn());
			el.remove();
		});

		it('getScale compares with the layout size, not with the rounded offsetHeight', () => {
			const el = document.createElement('div');
			el.style.cssText = 'box-sizing: border-box; height: 399.4px;';
			document.body.appendChild(el);
			const restore = defineGetter(el, 'offsetHeight', 399);
			const measure = (height: number) => getScale(el, 'y', { height } as DOMRect);
			// 没有缩放；计算样式转成数字有误差
			expect(measure(399.4)).toBe(1);
			expect(measure(399.4004)).toBe(1);
			// 有缩放，再接近 1 也算（弹层展开动画的末尾）
			expect(measure(199.7)).toBeCloseTo(0.5, 8);
			expect(measure(399.4 * 0.999)).toBeCloseTo(0.999, 8);
			expect(measure(0)).toBe(1);
			restore();
			el.remove();
		});

		it('getLayoutSize includes the scrollbar, which Chrome leaves out of the computed size of a content-box', () => {
			const el = document.createElement('div');
			el.style.cssText = 'box-sizing: content-box; padding: 5px; border: 1px solid;';
			document.body.appendChild(el);
			const restores = [defineGetter(el, 'offsetHeight', 212), defineGetter(el, 'clientHeight', 195)];
			el.style.height = '185.4px';
			expect(getLayoutSize(el)).toBeCloseTo(212.4, 8);
			// Firefox：已经含了
			el.style.height = '200.4px';
			expect(getLayoutSize(el)).toBeCloseTo(212.4, 8);
			restores.forEach(restore => restore());
			el.remove();
		});

		it('getViewportRect of window is the whole viewport', () => {
			expect(getViewportRect(window)).toEqual({ top: 0, right: window.innerWidth, bottom: window.innerHeight, left: 0, scale: 1 });
		});

		it('getScroller walks up to the closest wheel-driven Scroller (overflow: hidden) ancestor', () => {
			const root = document.createElement('div');
			root.className = 'vc-scroller is-wheel';
			root.style.overflow = 'hidden';
			const inner = document.createElement('span');
			root.appendChild(inner);
			document.body.appendChild(root);

			expect(getScroller(inner)).toBe(root);

			document.body.removeChild(root);
		});

		it('getScroller recognizes the Scroller root by class even before styles load', () => {
			const root = document.createElement('div');
			root.className = 'vc-scroller';
			const inner = document.createElement('span');
			root.appendChild(inner);
			document.body.appendChild(root);

			expect(getScroller(inner)).toBe(root);

			document.body.removeChild(root);
		});

		it('ScrollerManager finds the mounted Scroller by its root and forgets it after unmount', async () => {
			const scrollerRef = ref();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} wheel native={false} height="100px">
					<span class="inner" />
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			const root = scrollerRef.value.wrapper;
			expect(getScroller(wrapper.find('.inner').element)).toBe(root);
			const instance = ScrollerManager.get(root)!;
			expect(instance).toBeDefined();

			// 订阅的通知与写入滚动位置同步
			const listener = vi.fn();
			instance.on(listener);
			scrollerRef.value.scrollTo({ y: 10 });
			expect(listener).toHaveBeenCalledTimes(1);

			wrapper.unmount();
			expect(ScrollerManager.get(root)).toBeUndefined();
		});

		it('ScrollerManager registers the Scroller before its children mount', async () => {
			let found: unknown;
			const Child = defineComponent({
				setup() {
					const instance = getCurrentInstance()!;
					onMounted(() => {
						const root = getScroller(instance.vnode.el);
						found = root instanceof HTMLElement ? ScrollerManager.get(root) : undefined;
					});
					return () => <span class="child" />;
				}
			});
			const wrapper = mount(() => (
				<Scroller wheel native={false} height="100px">
					<Child />
				</Scroller>
			), { attachTo: document.body });
			await nextTick();

			// 子组件（如外部滚动的 RecycleList）在自身 onMounted 中即可取到外层 Scroller
			expect(found).toBeDefined();

			wrapper.unmount();
		});

		it('ScrollerManager.subscribe uses Scroller notifications and native scroll elsewhere, and off stops both', async () => {
			const scrollerRef = ref();
			const wrapper = mount(() => (
				<div class="native-box" style="overflow: auto">
					<Scroller ref={scrollerRef} wheel native={false} height="100px">
						<span class="inner" />
					</Scroller>
				</div>
			), { attachTo: document.body });
			await nextTick();

			const root = scrollerRef.value.wrapper;
			const box = wrapper.find('.native-box').element;
			const listener = vi.fn();
			const { scrollers, off } = ScrollerManager.subscribe(wrapper.find('.inner').element, listener);
			expect(scrollers).toEqual([root, box]);

			// Scroller 写入滚动位置时同步通知（滚轮驱动时不等下一帧的原生 scroll）
			scrollerRef.value.scrollTo({ y: 10 });
			expect(listener).toHaveBeenCalledTimes(1);
			box.dispatchEvent(new Event('scroll'));
			expect(listener).toHaveBeenCalledTimes(2);

			off();
			scrollerRef.value.scrollTo({ y: 20 });
			box.dispatchEvent(new Event('scroll'));
			expect(listener).toHaveBeenCalledTimes(2);

			wrapper.unmount();
		});

		it('滚轮驱动：原生滚动的事件派发前先重新测量过（内容变高），仍然通知一次', async () => {
			const scrollerRef = ref();
			const onScroll = vi.fn();
			const wrapper = mount(() => (
				<Scroller ref={scrollerRef} wheel native={false} height={100} onScroll={onScroll}><div /></Scroller>
			), { attachTo: document.body });
			onTestFinished(() => wrapper.unmount());
			await nextTick();
			const { wrapper: el, scrollTo, refresh } = scrollerRef.value;

			el.scrollTop = 50;
			await refresh();
			expect(scrollerRef.value.scrollTop).toBe(50);
			expect(onScroll).toHaveBeenCalledTimes(0);
			el.dispatchEvent(new Event('scroll'));
			expect(onScroll).toHaveBeenCalledTimes(1);
			expect(onScroll.mock.calls[0][0].target.scrollTop).toBe(50);

			// 移走又移回，浏览器只派发一次事件：监听者可能已按中间的位置计算过，仍要通知
			el.scrollTop = 500;
			el.scrollTop = 50;
			el.dispatchEvent(new Event('scroll'));
			expect(onScroll).toHaveBeenCalledTimes(2);

			// 自身写入时已经通知过，随后的 scroll 事件不重复通知，且只抵消一次
			scrollTo({ y: 80 });
			expect(onScroll).toHaveBeenCalledTimes(3);
			el.dispatchEvent(new Event('scroll'));
			expect(onScroll).toHaveBeenCalledTimes(3);
			el.dispatchEvent(new Event('scroll'));
			expect(onScroll).toHaveBeenCalledTimes(4);
		});

		it('滚动时不重新渲染内容', async () => {
			const render = vi.fn();
			const wrapper = mount(() => (
				<Scroller native={false} height={100}>{() => (render(), (<div />))}</Scroller>
			), { attachTo: document.body });
			const el = wrapper.find('.vc-scroller').element;
			const restore = mockSize(el, { clientWidth: 100, clientHeight: 100, scrollWidth: 100, scrollHeight: 1000 });
			onTestFinished(() => {
				typeof restore === 'function' && (restore as any)();
				wrapper.unmount();
			});
			await sleep(50);
			expect(wrapper.find('.vc-scroller-track').exists()).toBe(true);
			render.mockClear();
			for (const top of [10, 20, 30]) {
				el.scrollTop = top;
				el.dispatchEvent(new Event('scroll'));
				await sleep(20);
			}
			expect(render).toHaveBeenCalledTimes(0);
		});

		it('SCROLLER_REG matches the whole vc-scroller class only', () => {
			expect(SCROLLER_REG.test('vc-scroller')).toBe(true);
			expect(SCROLLER_REG.test('custom vc-scroller is-hidden is-wheel')).toBe(true);
			// getScroller 以整个 className 匹配：内容元素、轨道不能被当作滚动容器
			expect(SCROLLER_REG.test('vc-scroller__content')).toBe(false);
			expect(SCROLLER_REG.test('vc-scroller-track is-vertical')).toBe(false);

			const content = document.createElement('div');
			content.className = 'vc-scroller__content';
			const inner = document.createElement('span');
			content.appendChild(inner);
			document.body.appendChild(content);
			onTestFinished(() => content.remove());

			expect(getScroller(inner)).not.toBe(content);
		});
	});
});
