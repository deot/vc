// @vitest-environment jsdom

import {
	Layout,
	LayoutContent,
	LayoutFooter,
	LayoutHeader,
	LayoutSidebar,
	Menu,
	MLayout,
	MLayoutContent,
	MLayoutSidebar,
	MMenu,
	Popover
} from '@deot/vc-components';
import { Resize } from '@deot/helper-resize';
import { fireMouse, fireTouch } from '../../../hooks/__tests__/fixtures/drag';
import { mount } from '@vue/test-utils';
import { h, nextTick, ref } from 'vue';
import { vi } from 'vitest';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));

describe('Layout', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('分区的标签与 tag', () => {
		const wrapper = mount(() => (
			<Layout>
				<LayoutHeader>头</LayoutHeader>
				<LayoutContent>内容</LayoutContent>
				<LayoutFooter tag="div">尾</LayoutFooter>
			</Layout>
		));
		expect(wrapper.element.tagName).toBe('SECTION');
		expect(wrapper.find('.vc-layout-header').element.tagName).toBe('HEADER');
		expect(wrapper.find('.vc-layout-content').element.tagName).toBe('MAIN');
		expect(wrapper.find('.vc-layout-content > .vc-scroller').exists()).toBe(true);
		expect(wrapper.find('.vc-layout-footer').element.tagName).toBe('DIV');
		wrapper.unmount();
	});

	it('Layout：fullscreen 只作用于自己', () => {
		const wrapper = mount(() => (<Layout fullscreen><Layout /></Layout>));
		expect(wrapper.classes()).toContain('is-fullscreen');
		expect(wrapper.find('.vc-layout .vc-layout').classes()).not.toContain('is-fullscreen');
		wrapper.unmount();
	});

	it('Layout：type 只写在自己身上，默认不加类名', () => {
		const wrapper = mount(() => (<Layout type="card"><Layout /></Layout>));
		expect(wrapper.classes()).toContain('is-card');
		expect(wrapper.find('.vc-layout .vc-layout').attributes('class')).toBe('vc-layout');
		wrapper.unmount();
	});

	it('LayoutContent：scrollable 为 false 时不滚动；scrollTo 与 scroller', async () => {
		const plain = mount(() => (<LayoutContent scrollable={false}><p /></LayoutContent>));
		expect(plain.find('.vc-scroller').exists()).toBe(false);
		plain.unmount();

		const content = ref<any>();
		const wrapper = mount(() => (<LayoutContent ref={content} scrollerOptions={{ contentClass: 'custom' }}><p /></LayoutContent>));
		expect(wrapper.find('.custom p').exists()).toBe(true);
		// 使用方的类名不会冲掉让内容铺满的类名
		expect(wrapper.find('.custom').classes()).toContain('vc-layout-content__view');
		const { scroller } = content.value;
		scroller.scrollTo = vi.fn();
		content.value.scrollTo({ y: 10 });
		expect(scroller.wrapper).toBeInstanceOf(HTMLElement);
		wrapper.unmount();
	});

	it('MLayoutContent：由 MScroller 滚动，使用原生滚动条；方法与 LayoutContent 相同', () => {
		const content = ref<any>();
		const wrapper = mount(() => (<MLayoutContent ref={content} scrollerOptions={{ contentClass: 'custom' }}><p /></MLayoutContent>));
		expect(wrapper.element.tagName).toBe('MAIN');
		expect(wrapper.classes()).toEqual(expect.arrayContaining(['vc-layout-content', 'vcm-layout-content']));
		expect(wrapper.find('.vc-scroller').classes()).toEqual(expect.arrayContaining(['vcm-scroller', 'is-native']));
		expect(wrapper.find('.vc-scroller-track').exists()).toBe(false);
		expect(wrapper.find('.custom').classes()).toContain('vc-layout-content__view');
		expect(content.value.scroller.wrapper).toBeInstanceOf(HTMLElement);
		expect(() => content.value.scrollTo({ y: 10 })).not.toThrow();
		wrapper.unmount();

		const plain = mount(() => (<MLayoutContent scrollable={false}><p /></MLayoutContent>));
		expect(plain.find('.vc-scroller').exists()).toBe(false);
		plain.unmount();
	});

	it('移动端除侧栏、内容区外为别名', () => {
		expect(MLayout).toBe(Layout);
	});

	describe('MLayoutSidebar', () => {
		// 离场动画结束（jsdom 没有 CSS 动画，按 duration 计时）
		const LEAVE = 320;
		// 默认的 transition 替身不触发离场结束
		const MOUNT = { attachTo: document.body, global: { stubs: { transition: false } } };

		it('盖在页面上：没传 collapsed 时初始收起，首次展开才渲染内容；遮罩关闭', async () => {
			const onUpdate = vi.fn();
			const onCollapseChange = vi.fn();
			const sidebar = ref<any>();
			const wrapper = mount(() => (
				<MLayout>
					<MLayoutSidebar ref={sidebar} width={500} onUpdate:collapsed={onUpdate} onCollapse-change={onCollapseChange}>
						{{
							header: () => 'Logo',
							default: ({ collapsed }: any) => (<p class="body">{`${collapsed}`}</p>),
							footer: ({ toggle }: any) => (<button class="footer" onClick={() => toggle()} />)
						}}
					</MLayoutSidebar>
				</MLayout>
			), MOUNT);
			const panel = wrapper.find<HTMLElement>('.vcm-layout-sidebar__panel');
			expect(panel.element.style.position).toBe('fixed');
			expect(panel.element.style.width).toContain('500');
			expect(panel.element.style.display).toBe('none');
			expect(wrapper.find('.body').exists()).toBe(false);

			sidebar.value.toggle();
			await sleep(20);
			expect(onCollapseChange).toHaveBeenLastCalledWith({ collapsed: false, source: 'method' });
			expect(panel.element.style.display).toBe('');
			expect(wrapper.find('.body').text()).toBe('false');
			// 弹窗由头部命名
			expect(document.getElementById(panel.attributes('aria-labelledby')!)?.textContent).toBe('Logo');

			// 点击时立即通知，不等离场结束
			await wrapper.find('.vcm-popup__mask').trigger('click');
			expect(onUpdate).toHaveBeenLastCalledWith(true);
			expect(onCollapseChange).toHaveBeenLastCalledWith({ collapsed: true, source: 'trigger' });
			await sleep(LEAVE);
			expect(panel.element.style.display).toBe('none');
			expect(onUpdate).toHaveBeenCalledTimes(2);

			// 再次展开，由插槽里的 toggle 收起
			sidebar.value.toggle();
			await sleep(20);
			expect(panel.element.style.display).toBe('');
			await wrapper.find('.footer').trigger('click');
			await sleep(LEAVE);
			expect(panel.element.style.display).toBe('none');
			expect(onUpdate).toHaveBeenCalledTimes(4);
			wrapper.unmount();
		});

		it('closeOnSelect：选中、点当前项、跳转后收起；展开分支、被拦截、新标签页打开、关闭该属性时不收起', async () => {
			const closeOnSelect = ref(true);
			const collapsed = ref(false);
			const onCollapseChange = vi.fn();
			const to = vi.fn();
			const data = [
				{ value: 'a', label: '甲' },
				{ value: 'b', label: '乙', children: [{ value: 'b1', label: '乙一' }] },
				{ value: 'c', label: '拦截' },
				{ value: 'd', label: '链接', href: '#d', to }
			];
			const wrapper = mount(() => (
				<MLayoutSidebar v-model:collapsed={collapsed.value} closeOnSelect={closeOnSelect.value} onCollapse-change={onCollapseChange}>
					<MMenu data={data} onItem-click={({ value, event }: any) => value === 'c' && event.preventDefault()} />
				</MLayoutSidebar>
			), MOUNT);
			await sleep(20);
			const click = async (label: string, init = {}) => {
				collapsed.value = false;
				await nextTick();
				await wrapper.findAll('.vc-menu__trigger').find(it => it.text() === label)!.trigger('click', init);
				return collapsed.value;
			};
			expect(await click('乙')).toBe(false);
			expect(await click('甲')).toBe(true);
			expect(onCollapseChange).toHaveBeenLastCalledWith({ collapsed: true, source: 'select' });
			expect(await click('甲')).toBe(true);
			expect(await click('拦截')).toBe(false);
			expect(await click('链接', { ctrlKey: true })).toBe(false);
			expect(await click('链接')).toBe(true);
			expect(to).toHaveBeenCalledOnce();
			closeOnSelect.value = false;
			expect(await click('甲')).toBe(false);
			wrapper.unmount();
		});

		it('v-model:collapsed；只传值不写回时重新打开；其余属性透传给 MPopup', async () => {
			const collapsed = ref(false);
			const isLocked = ref(false);
			const maskClosable = ref(true);
			const wrapper = mount(() => (
				<MLayoutSidebar
					collapsed={collapsed.value}
					{...{ maskClosable: maskClosable.value }}
					onUpdate:collapsed={(v: boolean) => !isLocked.value && (collapsed.value = v)}
				>
					<p class="body" />
				</MLayoutSidebar>
			), MOUNT);
			const isVisible = () => wrapper.find<HTMLElement>('.vcm-layout-sidebar__panel').element.style.display !== 'none';
			// 初始展开时直接渲染内容
			expect(isVisible()).toBe(true);
			expect(wrapper.find('.body').exists()).toBe(true);

			await wrapper.find('.vcm-popup__mask').trigger('click');
			expect(collapsed.value).toBe(true);
			await sleep(LEAVE);
			expect(isVisible()).toBe(false);

			collapsed.value = false;
			await sleep(20);
			isLocked.value = true;
			await wrapper.find('.vcm-popup__mask').trigger('click');
			await sleep(LEAVE);
			expect(collapsed.value).toBe(false);
			expect(isVisible()).toBe(true);

			isLocked.value = false;
			maskClosable.value = false;
			await nextTick();
			await wrapper.find('.vcm-popup__mask').trigger('click');
			await sleep(LEAVE);
			expect(isVisible()).toBe(true);
			wrapper.unmount();
		});
	});

	describe('LayoutSidebar', () => {
		it('没传 collapsed 时由组件记录；宽度、按钮文案与事件', async () => {
			const onUpdate = vi.fn();
			const onCollapseChange = vi.fn();
			const wrapper = mount(() => (
				<LayoutSidebar collapsible onUpdate:collapsed={onUpdate} onCollapseChange={onCollapseChange} />
			));
			const el = wrapper.element as HTMLElement;
			const button = wrapper.find('button.vc-layout-sidebar__trigger');
			expect(el.tagName).toBe('ASIDE');
			expect(el.style.width).toBe('200px');
			expect(button.attributes('aria-label')).toBe('收起侧栏');
			expect(button.attributes('aria-expanded')).toBe('true');
			await button.trigger('click');
			expect(el.style.width).toBe('48px');
			expect(wrapper.classes()).toContain('is-collapsed');
			expect(button.attributes('aria-label')).toBe('展开侧栏');
			expect(onUpdate).toHaveBeenCalledWith(true);
			expect(onCollapseChange).toHaveBeenCalledWith({ collapsed: true, source: 'trigger' });
			wrapper.unmount();
		});

		it('传了 collapsed 就以它为准；方法 toggle', async () => {
			const onUpdate = vi.fn();
			const onCollapseChange = vi.fn();
			const sidebar = ref<any>();
			const wrapper = mount(() => (
				<LayoutSidebar ref={sidebar} collapsed={false} onUpdate:collapsed={onUpdate} onCollapseChange={onCollapseChange} />
			));
			sidebar.value.toggle(false);
			expect(onUpdate).not.toHaveBeenCalled();
			sidebar.value.toggle();
			await nextTick();
			expect(onUpdate).toHaveBeenCalledWith(true);
			expect(onCollapseChange).toHaveBeenCalledWith({ collapsed: true, source: 'method' });
			expect(wrapper.classes()).not.toContain('is-collapsed');
			wrapper.unmount();
		});

		it('插槽参数 { collapsed, toggle }，#trigger 替换按钮', async () => {
			const wrapper = mount(() => (
				<LayoutSidebar collapsible>
					{{
						header: ({ collapsed }: any) => (collapsed ? 'L' : 'Logo'),
						default: () => 'body',
						footer: ({ toggle }: any) => (<b class="footer" onClick={toggle} />),
						trigger: ({ toggle }: any) => (<b class="trigger" onClick={() => toggle(false)} />)
					}}
				</LayoutSidebar>
			));
			expect(wrapper.find('.vc-layout-sidebar__header').text()).toBe('Logo');
			expect(wrapper.find('.vc-scroller.vc-layout-sidebar__content').text()).toBe('body');
			expect(wrapper.find('button').exists()).toBe(false);
			// 直接写 @click="toggle" 时参数是事件对象，按取反处理
			await wrapper.find('.footer').trigger('click');
			expect(wrapper.find('.vc-layout-sidebar__header').text()).toBe('L');
			await wrapper.find('.trigger').trigger('click');
			expect(wrapper.find('.vc-layout-sidebar__header').text()).toBe('Logo');
			wrapper.unmount();
		});

		it('断点只在跨过时触发，中间的手动切换保留；卸载后不再监听', async () => {
			let handler!: () => void;
			vi.spyOn(Resize, 'on').mockImplementation((el: any, fn: any) => {
				el.classList.contains('vc-layout') && (handler = fn);
				return {} as any;
			});
			const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000);
			const onCollapseChange = vi.fn();
			const sidebar = ref<any>();
			const resize = async (value: number) => {
				width.mockReturnValue(value);
				handler();
				await nextTick();
			};
			const wrapper = mount(() => (
				<Layout><LayoutSidebar ref={sidebar} breakpoint={1200} onCollapseChange={onCollapseChange} /></Layout>
			));
			await nextTick();
			const classes = () => wrapper.find('.vc-layout-sidebar').classes();
			expect(classes()).toContain('is-collapsed');
			// 首次测量引起的收起不播放动画
			expect(classes()).not.toContain('is-animated');
			expect(onCollapseChange).toHaveBeenLastCalledWith({ collapsed: true, source: 'breakpoint' });

			sidebar.value.toggle();
			await resize(1100);
			expect(classes()).not.toContain('is-collapsed');
			await resize(1300);
			expect(onCollapseChange).toHaveBeenCalledTimes(2);
			await resize(1100);
			expect(classes()).toContain('is-collapsed');
			// 隐藏时宽度为 0，不算跨过
			await resize(0);
			await resize(1100);
			expect(onCollapseChange).toHaveBeenCalledTimes(3);
			await sleep(50);
			expect(classes()).toContain('is-animated');
			wrapper.unmount();
		});

		it('足够宽时保持传入的收起状态', async () => {
			vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1600);
			const onUpdate = vi.fn();
			const wrapper = mount(() => (
				<Layout><LayoutSidebar collapsed breakpoint={1200} onUpdate:collapsed={onUpdate} /></Layout>
			));
			await nextTick();
			expect(onUpdate).not.toHaveBeenCalled();
			wrapper.unmount();
		});

		it('collapsedWidth 为 0：内容不可聚焦，Menu 不变成图标', async () => {
			const wrapper = mount(() => (
				<LayoutSidebar collapsed collapsedWidth={0} width="30%"><Menu data={[{ value: 'a', label: '甲' }]} /></LayoutSidebar>
			));
			const el = wrapper.element as HTMLElement;
			expect(el.style.width).toBe('0px');
			expect(el.style.getPropertyValue('--vc-layout-sidebar-width')).toBe('30%');
			expect(wrapper.find('.vc-layout-sidebar__inner').attributes('inert')).toBeDefined();
			expect(wrapper.find('.vc-menu').classes()).not.toContain('is-collapsed');
			wrapper.unmount();
		});

		it('Menu 跟随收起状态，自己的 collapsed 优先；侧栏内弹层里的 Menu 不跟随', async () => {
			const data = [{ value: 'a', label: '甲' }];
			const wrapper = mount(() => (
				<LayoutSidebar collapsed>
					<Menu class="follow" data={data} />
					<Menu class="own" data={data} collapsed={false} />
					<Popover modelValue>
						{{ default: () => (<i />), content: () => (<Menu class="inside" data={data} />) }}
					</Popover>
				</LayoutSidebar>
			), { attachTo: document.body });
			await sleep(20);
			expect(document.querySelector('.follow')!.classList).toContain('is-collapsed');
			expect(document.querySelector('.own')!.classList).not.toContain('is-collapsed');
			expect(document.querySelector('.inside')!.classList).not.toContain('is-collapsed');
			wrapper.unmount();
		});

		it('placement', () => {
			const wrapper = mount(() => h(LayoutSidebar, { placement: 'right', scrollable: false }));
			expect(wrapper.classes()).toContain('is-right');
			expect(wrapper.find('.vc-scroller').exists()).toBe(false);
			wrapper.unmount();
		});

		describe('整条边、拖动与快捷键', () => {
			const mountSidebar = (props: Record<string, any> = {}) => {
				const onWidth = vi.fn();
				const onCollapseChange = vi.fn();
				const attrs = ref<Record<string, any>>({ collapsible: true, resizable: true, ...props });
				const sidebar = ref<any>();
				const renderContent = vi.fn(() => (<p />));
				const wrapper = mount(() => (
					<LayoutSidebar ref={sidebar} {...attrs.value} {...{ 'onUpdate:width': onWidth }} onCollapse-change={onCollapseChange}>
						{renderContent}
					</LayoutSidebar>
				), { attachTo: document.body });
				const el = wrapper.element as HTMLElement;
				// jsdom 没有布局：实测宽度取行内样式
				Object.defineProperty(el, 'offsetWidth', { configurable: true, get: () => Number.parseFloat(el.style.width) });
				const edge = wrapper.find<HTMLElement>('.vc-layout-sidebar__edge');
				const drag = async (...xs: number[]) => {
					fireMouse(edge.element, 'mousedown', { clientX: 0 });
					xs.forEach(clientX => fireMouse(document, 'mousemove', { clientX }));
					await nextTick();
				};
				const drop = async () => {
					fireMouse(document, 'mouseup');
					// 拖动后吞掉 click 的监听到下一个任务才撤掉
					await sleep();
				};
				return { wrapper, el, edge, attrs, sidebar, onWidth, onCollapseChange, renderContent, drag, drop };
			};

			it('点击收起、展开；只有 collapsible 时边不可聚焦，都没有时不渲染', async () => {
				const { wrapper, edge, attrs, onCollapseChange } = mountSidebar({ resizable: false });
				expect(edge.attributes('tabindex')).toBeUndefined();
				expect(edge.attributes('aria-hidden')).toBe('true');
				await edge.trigger('click');
				expect(wrapper.classes()).toContain('is-collapsed');
				expect(onCollapseChange).toHaveBeenLastCalledWith({ collapsed: true, source: 'trigger' });
				attrs.value = {};
				await nextTick();
				expect(wrapper.find('.vc-layout-sidebar__edge').exists()).toBe(false);
				wrapper.unmount();
			});

			it('拖动限制在范围内，松开才回写；只传 width 也能拖，外部改变时跟随', async () => {
				const { wrapper, el, edge, attrs, onWidth, renderContent, drag, drop } = mountSidebar({ width: 200, maxWidth: 300 });
				await drag(20);
				const count = renderContent.mock.calls.length;
				await fireMouse(document, 'mousemove', { clientX: 60 });
				expect(el.style.width).toBe('260px');
				expect(edge.classes()).toContain('is-dragging');
				fireMouse(document, 'mousemove', { clientX: 500 });
				await nextTick();
				expect(el.style.width).toBe('300px');
				// 移动中不重新渲染侧栏内容
				expect(renderContent).toHaveBeenCalledTimes(count);
				expect(onWidth).not.toHaveBeenCalled();
				await drop();
				expect(onWidth).toHaveBeenCalledExactlyOnceWith(300);
				expect(el.style.width).toBe('300px');
				expect(edge.attributes('aria-valuenow')).toBe('300');
				await drag(-100, -200 + 50);
				expect(el.style.width).toBe('160px');
				await drop();
				attrs.value = { ...attrs.value, width: 220 };
				await nextTick();
				expect(el.style.width).toBe('220px');
				wrapper.unmount();
			});

			it('移动不超过 3px 不算拖动；松开后的 click 只在拖动过时被吞掉', async () => {
				const { wrapper, edge, onWidth, drag, drop } = mountSidebar();
				await drag(3);
				await drop();
				await edge.trigger('click');
				expect(onWidth).not.toHaveBeenCalled();
				expect(wrapper.classes()).toContain('is-collapsed');
				await edge.trigger('click');
				await drag(30);
				fireMouse(document, 'mouseup', { clientX: 30 });
				edge.element.click();
				await nextTick();
				expect(onWidth).toHaveBeenCalledExactlyOnceWith(230);
				expect(wrapper.classes()).not.toContain('is-collapsed');
				wrapper.unmount();
			});

			it('拖过 minWidth 的一半收起，保留原宽度；从收起向外拖则展开；placement 为 right 时方向相反', async () => {
				const { wrapper, el, attrs, onWidth, onCollapseChange, drag, drop } = mountSidebar();
				await drag(-119);
				expect(el.style.width).toBe('160px');
				await drop();
				onWidth.mockClear();
				await drag(-81);
				expect(el.style.width).toBe('48px');
				expect(onCollapseChange).toHaveBeenLastCalledWith({ collapsed: true, source: 'resize' });
				await drop();
				expect(onWidth).not.toHaveBeenCalled();
				attrs.value = { ...attrs.value, placement: 'right' };
				await nextTick();
				await drag(-152);
				expect(wrapper.classes()).not.toContain('is-collapsed');
				await drop();
				expect(onWidth).toHaveBeenLastCalledWith(200);
				wrapper.unmount();
			});

			it('触摸被打断时恢复拖动前的宽度与收起状态', async () => {
				const { wrapper, el, edge, onWidth } = mountSidebar();
				fireTouch(edge.element, 'touchstart', { clientX: 0 });
				fireTouch(edge.element, 'touchmove', { clientX: -180 });
				await nextTick();
				expect(wrapper.classes()).toContain('is-collapsed');
				fireTouch(edge.element, 'touchcancel', { clientX: -180 });
				await nextTick();
				expect(wrapper.classes()).not.toContain('is-collapsed');
				expect(el.style.width).toBe('200px');
				expect(onWidth).not.toHaveBeenCalled();
				wrapper.unmount();
			});

			it('不能收起时：拖不到更窄，由外部收起后没有边', async () => {
				const { wrapper, el, attrs, onCollapseChange, drag, drop } = mountSidebar({ collapsible: false, collapsedWidth: 0 });
				await drag(-190);
				expect(el.style.width).toBe('160px');
				await drop();
				expect(onCollapseChange).not.toHaveBeenCalled();
				attrs.value = { ...attrs.value, collapsed: true };
				await nextTick();
				expect(wrapper.find('.vc-layout-sidebar__edge').exists()).toBe(false);
				wrapper.unmount();
			});

			it('键盘：方向键每次 10px，Home / End 到边界，Enter 收起或展开', async () => {
				const { wrapper, edge, onWidth } = mountSidebar();
				const press = async (key: string) => {
					await edge.trigger('keydown', { key });
					return onWidth.mock.lastCall?.[0];
				};
				expect(edge.attributes('role')).toBe('separator');
				expect(await press('ArrowRight')).toBe(210);
				expect(await press('ArrowLeft')).toBe(200);
				expect(await press('Home')).toBe(160);
				expect(await press('End')).toBe(480);
				await press('Enter');
				expect(wrapper.classes()).toContain('is-collapsed');
				onWidth.mockClear();
				await press('ArrowRight');
				expect(onWidth).not.toHaveBeenCalled();
				wrapper.unmount();
			});

			it('shortcut：输入框内不响应，按住不放只切换一次；改变、卸载后退订', async () => {
				const { wrapper, attrs, onCollapseChange } = mountSidebar({ shortcut: 'mod+b' });
				const press = (key: string, target: EventTarget = document.body, init = {}) => {
					const e = new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true, ...init });
					target.dispatchEvent(e);
					return e.defaultPrevented;
				};
				expect(wrapper.find('button.vc-layout-sidebar__trigger').attributes('aria-keyshortcuts')).toBe('Meta+B Control+B');
				const input = document.body.appendChild(document.createElement('input'));
				expect(press('b', input)).toBe(false);
				expect(onCollapseChange).not.toHaveBeenCalled();
				expect(press('b')).toBe(true);
				expect(press('b', document.body, { repeat: true })).toBe(true);
				expect(onCollapseChange).toHaveBeenCalledExactlyOnceWith({ collapsed: true, source: 'shortcut' });
				attrs.value = { ...attrs.value, shortcut: 'ctrl+k' };
				await nextTick();
				expect(press('b')).toBe(false);
				expect(press('k')).toBe(true);
				wrapper.unmount();
				expect(press('k')).toBe(false);
			});
		});
	});
});
