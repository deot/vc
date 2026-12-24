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
	Popover
} from '@deot/vc-components';
import { Resize } from '@deot/helper-resize';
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
	});
});
