// @vitest-environment jsdom

import { Menu, MMenu, VcInstance } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { h, nextTick, ref } from 'vue';
import { vi } from 'vitest';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));
const flush = async () => {
	await nextTick();
	await sleep();
	await nextTick();
};

const createData = (): any[] => [
	{ value: 'home', label: '首页', icon: 'search', to: '/home' },
	{
		value: 'order',
		label: '订单',
		icon: 'setting',
		children: [
			{ value: 'order-list', label: '订单列表', to: '/order/list' },
			{
				value: 'refund',
				label: '售后',
				children: [
					{ value: 'refund-list', label: '售后单', to: '/refund/list' }
				]
			}
		]
	},
	{
		value: 'goods',
		label: '商品',
		children: [
			{ value: 'goods-list', label: '商品列表' }
		]
	}
];

const getItem = (wrapper: any, label: string) => {
	return wrapper.findAll('.vc-menu__item').find((it: any) => it.find('.vc-menu__label').text() === label);
};
const getTrigger = (wrapper: any, label: string) => getItem(wrapper, label).find('.vc-menu__trigger');
// 过渡被 test-utils 替换，关闭后节点仍在、只是不显示
const getVisible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => {
	return el.closest<HTMLElement>('.vc-popover-wrapper')!.style.display !== 'none';
});
const getPanel = () => getVisible('.vc-menu.is-popup')[0] || null;
const getPanelTrigger = (label: string) => {
	return [...document.querySelectorAll<HTMLElement>('.is-popup .vc-menu__trigger')].find(it => it.textContent === label)!;
};
const isExpanded = (wrapper: any, label: string) => getItem(wrapper, label).classes().includes('is-expanded');

describe('Menu', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		VcInstance.options.Menu = undefined;
		vi.restoreAllMocks();
	});

	describe('选中', () => {
		it('没传 modelValue 时由组件记录，change 只在变化时触发，点已选中的项仍跳转', async () => {
			const to = vi.fn(() => true);
			VcInstance.options.Menu = { to };
			const onChange = vi.fn();
			const onItemClick = vi.fn();
			const data = createData();
			const wrapper = mount(() => (<Menu data={data} onChange={onChange} onItemClick={onItemClick} />));

			await getTrigger(wrapper, '首页').trigger('click');
			expect(getItem(wrapper, '首页').classes()).toContain('is-selected');
			expect(getTrigger(wrapper, '首页').attributes('aria-current')).toBe('page');
			await getTrigger(wrapper, '首页').trigger('click');

			expect(onChange).toHaveBeenCalledTimes(1);
			expect(onChange).toHaveBeenCalledWith('home');
			expect(onItemClick).toHaveBeenCalledTimes(2);
			expect(onItemClick.mock.calls[0][0].item).toBe(data[0]);
			expect(to).toHaveBeenCalledTimes(2);
			expect(to).toHaveBeenCalledWith(expect.objectContaining({ value: '/home', item: data[0], mobile: false }));
			wrapper.unmount();
		});

		it.each(['modelValue', 'model-value'])('传了 %s 就以它为准：外部不写回时高亮不变', async (key) => {
			const onChange = vi.fn();
			const value = ref<string | undefined>('order-list');
			const wrapper = mount(() => h(Menu, { data: createData(), [key]: value.value, onChange } as any));

			await getTrigger(wrapper, '首页').trigger('click');
			expect(onChange).toHaveBeenCalledWith('home');
			expect(getItem(wrapper, '首页').classes()).not.toContain('is-selected');
			expect(getItem(wrapper, '订单列表').classes()).toContain('is-selected');

			// 值为 undefined 也是受控：没有选中项
			value.value = undefined;
			await nextTick();
			await getTrigger(wrapper, '首页').trigger('click');
			expect(wrapper.find('.is-selected').exists()).toBe(false);
			wrapper.unmount();
		});

		it('祖先带 is-active，不带 is-selected；展开祖先但不收起其它分支', async () => {
			const value = ref('goods-list');
			const wrapper = mount(() => (<Menu data={createData()} modelValue={value.value} />));
			expect(isExpanded(wrapper, '商品')).toBe(true);
			value.value = 'refund-list';
			await nextTick();
			expect(isExpanded(wrapper, '商品')).toBe(true);
			expect(isExpanded(wrapper, '订单')).toBe(true);
			expect(isExpanded(wrapper, '售后')).toBe(true);
			const classes = getItem(wrapper, '订单').classes();
			expect(classes).toContain('is-active');
			expect(classes).not.toContain('is-selected');
			wrapper.unmount();
		});

		it('data 更新后选中值不存在：不高亮，不触发事件', async () => {
			const onChange = vi.fn();
			const data = ref(createData());
			const wrapper = mount(() => (<Menu data={data.value} modelValue="home" onChange={onChange} />));
			data.value = createData().slice(1);
			await nextTick();
			expect(wrapper.find('.is-selected').exists()).toBe(false);
			expect(onChange).not.toHaveBeenCalled();
			wrapper.unmount();
		});

		it('没有 value 的叶子可点但不会选中', async () => {
			const onChange = vi.fn();
			const onItemClick = vi.fn();
			const wrapper = mount(() => (<Menu data={[{ label: '帮助' }]} onChange={onChange} onItemClick={onItemClick} />));
			await getTrigger(wrapper, '帮助').trigger('click');
			expect(onItemClick).toHaveBeenCalledTimes(1);
			expect(onChange).not.toHaveBeenCalled();
			expect(wrapper.find('.is-selected').exists()).toBe(false);
			wrapper.unmount();
		});
	});

	describe('展开', () => {
		it('整行展开收起，触发 expand-change 与 update:expandedValues', async () => {
			const onExpandChange = vi.fn();
			const onUpdate = vi.fn();
			const data = createData();
			const wrapper = mount(() => (
				<Menu data={data} onExpandChange={onExpandChange} onUpdate:expandedValues={onUpdate} />
			));
			await getTrigger(wrapper, '订单').trigger('click');
			expect(isExpanded(wrapper, '订单')).toBe(true);
			expect(getTrigger(wrapper, '订单').attributes('aria-expanded')).toBe('true');
			expect(onExpandChange).toHaveBeenCalledWith({ item: data[1], value: 'order', expanded: true });
			expect(onUpdate).toHaveBeenLastCalledWith(['order']);
			await getTrigger(wrapper, '订单').trigger('click');
			expect(isExpanded(wrapper, '订单')).toBe(false);
			expect(onUpdate).toHaveBeenLastCalledWith([]);
			wrapper.unmount();
		});

		it('传了 expandedValues 就以它为准；不在 data 里的值原样保留', async () => {
			const onUpdate = vi.fn();
			const wrapper = mount(() => (
				<Menu data={createData()} expandedValues={['unknown']} onUpdate:expandedValues={onUpdate} />
			));
			await getTrigger(wrapper, '订单').trigger('click');
			expect(onUpdate).toHaveBeenLastCalledWith(['unknown', 'order']);
			expect(isExpanded(wrapper, '订单')).toBe(false);
			wrapper.unmount();
		});

		it('没有 value 的分支可以展开，不出现在 expandedValues 里', async () => {
			const onUpdate = vi.fn();
			const onExpandChange = vi.fn();
			const data = [{ label: '分组', children: [{ value: 'a', label: '甲' }] }];
			const wrapper = mount(() => (
				<Menu data={data} onUpdate:expandedValues={onUpdate} onExpandChange={onExpandChange} />
			));
			await getTrigger(wrapper, '分组').trigger('click');
			expect(isExpanded(wrapper, '分组')).toBe(true);
			expect(onUpdate).not.toHaveBeenCalled();
			expect(onExpandChange).toHaveBeenCalledWith({ item: data[0], value: undefined, expanded: true });
			wrapper.unmount();
		});

		it('accordion 同级只展开一个', async () => {
			const wrapper = mount(() => (<Menu data={createData()} accordion />));
			await getTrigger(wrapper, '订单').trigger('click');
			await getTrigger(wrapper, '售后').trigger('click');
			expect(isExpanded(wrapper, '订单')).toBe(true);
			await getTrigger(wrapper, '商品').trigger('click');
			expect(isExpanded(wrapper, '订单')).toBe(false);
			expect(isExpanded(wrapper, '售后')).toBe(true);
			expect(isExpanded(wrapper, '商品')).toBe(true);
			wrapper.unmount();
		});

		it('defaultExpandAll 对后到的分支生效，手动收起过的保持收起', async () => {
			const data = ref<any[]>([]);
			const wrapper = mount(() => (<Menu data={data.value} defaultExpandAll />));
			data.value = createData().slice(0, 2);
			await nextTick();
			expect(isExpanded(wrapper, '订单')).toBe(true);
			expect(isExpanded(wrapper, '售后')).toBe(true);
			await getTrigger(wrapper, '订单').trigger('click');
			data.value = createData();
			await nextTick();
			expect(isExpanded(wrapper, '订单')).toBe(false);
			expect(isExpanded(wrapper, '商品')).toBe(true);
			wrapper.unmount();
		});

		it('collapsible 为 false：标题不可点、始终展开，选项可单独覆盖', async () => {
			const data = createData();
			data[2].collapsible = true;
			const wrapper = mount(() => (<Menu data={data} collapsible={false} />));
			const title = getTrigger(wrapper, '订单');
			expect(title.element.tagName).toBe('DIV');
			expect(getItem(wrapper, '订单').classes()).toContain('is-group');
			expect(getItem(wrapper, '订单列表').exists()).toBe(true);
			expect(isExpanded(wrapper, '商品')).toBe(false);
			expect(getTrigger(wrapper, '商品').element.tagName).toBe('BUTTON');
			wrapper.unmount();
		});

		it('下级首次展开时才创建，收起后保留', async () => {
			const wrapper = mount(() => (<Menu data={createData()} />));
			expect(wrapper.text()).toBe('首页订单商品');
			await getTrigger(wrapper, '商品').trigger('click');
			expect(wrapper.text()).toBe('首页订单商品商品列表');
			await getTrigger(wrapper, '商品').trigger('click');
			expect(isExpanded(wrapper, '商品')).toBe(false);
			expect(wrapper.text()).toBe('首页订单商品商品列表');
			wrapper.unmount();
		});

		it('children 为空数组时按叶子处理', () => {
			const wrapper = mount(() => (<Menu data={[{ value: 'a', label: '甲', children: [] }]} />));
			expect(wrapper.find('.vc-menu__arrow').exists()).toBe(false);
			expect(getItem(wrapper, '甲').classes()).not.toContain('is-branch');
			wrapper.unmount();
		});

		it('分支带 to：点标题跳转、不展开，点箭头只展开', async () => {
			const to = vi.fn();
			const onItemClick = vi.fn();
			const data = [{ value: 'a', label: '甲', to, children: [{ value: 'b', label: '乙' }] }];
			const wrapper = mount(() => (<Menu data={data} onItemClick={onItemClick} />));
			await getTrigger(wrapper, '甲').trigger('click');
			expect(to).toHaveBeenCalledTimes(1);
			expect(isExpanded(wrapper, '甲')).toBe(false);
			const arrow = getItem(wrapper, '甲').find('button.vc-menu__arrow');
			expect(arrow.attributes('aria-label')).toBe('展开');
			await arrow.trigger('click');
			expect(isExpanded(wrapper, '甲')).toBe(true);
			expect(arrow.attributes('aria-label')).toBe('收起');
			expect(to).toHaveBeenCalledTimes(1);
			expect(onItemClick).toHaveBeenCalledTimes(1);
			wrapper.unmount();
		});
	});

	describe('跳转与链接', () => {
		it('有 href 渲染成链接：普通点击走 to，修饰键点击交给浏览器', async () => {
			const to = vi.fn();
			const onChange = vi.fn();
			const onItemClick = vi.fn();
			const data = [{ value: 'a', label: '甲', href: '/a', to }];
			const wrapper = mount(() => (<Menu data={data} onChange={onChange} onItemClick={onItemClick} />));
			const el = getTrigger(wrapper, '甲').element as HTMLAnchorElement;
			expect(el.tagName).toBe('A');
			expect(el.getAttribute('href')).toBe('/a');

			const modified = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
			// jsdom 没有实现跳转
			el.addEventListener('click', e => e.ctrlKey && setTimeout(() => {}), { once: true });
			vi.spyOn(console, 'error').mockImplementation(() => {});
			el.dispatchEvent(modified);
			expect(modified.defaultPrevented).toBe(false);
			expect(onItemClick).toHaveBeenCalledTimes(1);
			expect(onChange).not.toHaveBeenCalled();
			expect(to).not.toHaveBeenCalled();

			const plain = new MouseEvent('click', { bubbles: true, cancelable: true });
			el.dispatchEvent(plain);
			expect(plain.defaultPrevented).toBe(true);
			expect(to).toHaveBeenCalledTimes(1);

			// 中键产生 auxclick，不走组件的逻辑
			el.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 1 }));
			expect(onItemClick).toHaveBeenCalledTimes(2);
			wrapper.unmount();
		});

		it('禁用：没有 href，不触发事件与 attrs.onClick，全局监听仍收到点击', async () => {
			const onItemClick = vi.fn();
			const onContextmenu = vi.fn();
			const onClick = vi.fn();
			const onBody = vi.fn();
			const data = [{ value: 'a', label: '甲', href: '/a', to: '/a', disabled: true, attrs: { onClick } }];
			const wrapper = mount(() => (
				<Menu data={data} onItemClick={onItemClick} onItemContextmenu={onContextmenu} />
			), { attachTo: document.body });
			document.body.addEventListener('click', onBody, true);
			const trigger = getTrigger(wrapper, '甲');
			expect(trigger.attributes('href')).toBeUndefined();
			expect(trigger.attributes('aria-disabled')).toBe('true');
			await trigger.trigger('click');
			await trigger.trigger('contextmenu');
			expect(onItemClick).not.toHaveBeenCalled();
			expect(onContextmenu).not.toHaveBeenCalled();
			expect(onClick).not.toHaveBeenCalled();
			expect(onBody).toHaveBeenCalledTimes(1);
			document.body.removeEventListener('click', onBody, true);
			wrapper.unmount();
		});

		it('空格触发链接，产生原生 click', async () => {
			const to = vi.fn();
			const wrapper = mount(() => (<Menu data={[{ value: 'a', label: '甲', href: '/a', to }]} />), { attachTo: document.body });
			const onBody = vi.fn();
			document.body.addEventListener('click', onBody, true);
			await getTrigger(wrapper, '甲').trigger('keydown', { key: ' ' });
			expect(to).toHaveBeenCalledTimes(1);
			expect(onBody).toHaveBeenCalledTimes(1);
			document.body.removeEventListener('click', onBody, true);
			wrapper.unmount();
		});
	});

	describe('扩展', () => {
		it('顺序：attrs.onClick → item-click → change → to', async () => {
			const steps: string[] = [];
			VcInstance.options.Menu = { to: () => steps.push('to') };
			const data = [{ value: 'a', label: '甲', to: '/a', attrs: { onClick: () => steps.push('attrs') } }];
			const wrapper = mount(() => (
				<Menu data={data} onItemClick={() => steps.push('item-click')} onChange={() => steps.push('change')} />
			));
			await getTrigger(wrapper, '甲').trigger('click');
			expect(steps).toEqual(['attrs', 'item-click', 'change', 'to']);
			wrapper.unmount();
		});

		it('item-click 里 preventDefault：不选中、不展开、不跳转', async () => {
			const to = vi.fn();
			VcInstance.options.Menu = { to };
			const onChange = vi.fn();
			const wrapper = mount(() => (
				<Menu data={createData()} onChange={onChange} onItemClick={({ event }: any) => event.preventDefault()} />
			));
			await getTrigger(wrapper, '首页').trigger('click');
			await getTrigger(wrapper, '订单').trigger('click');
			expect(onChange).not.toHaveBeenCalled();
			expect(to).not.toHaveBeenCalled();
			expect(isExpanded(wrapper, '订单')).toBe(false);
			wrapper.unmount();
		});

		it('attrs 写到可点的元素上：class、style 合并，href、aria-* 以组件为准', () => {
			const data = [{
				value: 'a',
				label: '甲',
				href: '/a',
				class: 'custom-item',
				attrs: { 'data-tracking': 'x', 'class': 'custom', 'style': { color: 'red' }, 'href': '/b', 'aria-current': 'step', 'target': '_blank' }
			}];
			const wrapper = mount(() => (<Menu data={data} modelValue="a" />));
			const trigger = getTrigger(wrapper, '甲');
			expect(trigger.attributes('data-tracking')).toBe('x');
			expect(trigger.classes()).toEqual(expect.arrayContaining(['vc-menu__trigger', 'custom']));
			expect((trigger.element as HTMLElement).style.color).toBe('red');
			expect(trigger.attributes('href')).toBe('/a');
			expect(trigger.attributes('aria-current')).toBe('page');
			expect(trigger.attributes('target')).toBe('_blank');
			expect(getItem(wrapper, '甲').classes()).toContain('custom-item');
			wrapper.unmount();
		});

		it('插槽参数含状态与 toggle；#extra 在可点元素之外', async () => {
			const onItemClick = vi.fn();
			const onExtra = vi.fn();
			let props: any;
			const data = createData();
			const wrapper = mount(() => (
				<Menu data={data} modelValue="refund-list" onItemClick={onItemClick}>
					{{
						item: (e: any) => {
							e.value === 'refund' && (props = e);
							return (<b class="vc-menu__label">{e.item.label}</b>);
						},
						extra: () => (<i class="extra" onClick={onExtra} />)
					}}
				</Menu>
			));
			expect(props).toMatchObject({ value: 'refund', index: 1, level: 2, active: true, expanded: true, disabled: false, collapsed: false, popover: false });
			expect(props.item).toBe(data[1].children[1]);
			expect(props.parents).toEqual([data[1]]);
			props.toggle(false);
			await nextTick();
			expect(isExpanded(wrapper, '售后')).toBe(false);

			const extra = wrapper.find('.extra');
			expect(extra.element.closest('.vc-menu__trigger')).toBe(null);
			await extra.trigger('click');
			expect(onExtra).toHaveBeenCalledTimes(1);
			expect(onItemClick).not.toHaveBeenCalled();
			wrapper.unmount();
		});

		it('#icon #label #arrow 只替换对应的部分；label、icon 可为渲染函数', () => {
			const data = [{ value: 'a', label: ({ level }: any) => `第${level}级`, icon: () => (<em />), children: [{ value: 'b', label: '乙' }] }];
			const plain = mount(() => (<Menu data={data} />));
			expect(plain.find('.vc-menu__label').text()).toBe('第1级');
			expect(plain.find('.vc-menu__icon em').exists()).toBe(true);
			plain.unmount();
			const wrapper = mount(() => (
				<Menu data={data}>
					{{
						icon: () => (<u class="icon" />),
						label: ({ value }: any) => `[${value}]`,
						arrow: ({ expanded }: any) => (expanded ? '-' : '+')
					}}
				</Menu>
			));
			expect(wrapper.find('.vc-menu__label').text()).toBe('[a]');
			expect(wrapper.find('.vc-menu__icon .icon').exists()).toBe(true);
			expect(wrapper.find('.vc-menu__arrow').text()).toBe('+');
			wrapper.unmount();
		});

		it('keyValue 映射字段，事件里仍是原对象', async () => {
			const onItemClick = vi.fn();
			const data: any[] = [{ id: 1, name: '一级', items: [{ id: 2, name: '二级' }] }];
			const wrapper = mount(() => (
				<Menu data={data} keyValue={{ value: 'id', label: 'name', children: 'items' }} modelValue={2} onItemClick={onItemClick} />
			));
			expect(getItem(wrapper, '二级').classes()).toContain('is-selected');
			await getTrigger(wrapper, '二级').trigger('click');
			expect(onItemClick.mock.calls[0][0]).toMatchObject({ value: 2 });
			expect(onItemClick.mock.calls[0][0].item).toBe(data[0].items[0]);
			wrapper.unmount();
		});

		it('方法：toggle、getItemPath、scrollToItem', async () => {
			const data = createData();
			const wrapper = mount(Menu, { props: { data } });
			const vm = wrapper.vm as any;
			vm.toggle('order');
			await nextTick();
			expect(isExpanded(wrapper, '订单')).toBe(true);
			vm.toggle('order', true);
			await nextTick();
			expect(isExpanded(wrapper, '订单')).toBe(true);
			expect(vm.getItemPath('refund-list')).toEqual([data[1], data[1].children[1], data[1].children[1].children[0]]);
			expect(vm.getItemPath('none')).toEqual([]);
			await vm.scrollToItem('refund-list');
			wrapper.unmount();
		});

		it('不改动 data', async () => {
			const data = createData();
			const snapshot = JSON.stringify(data);
			const wrapper = mount(() => (<Menu data={data} defaultExpandAll />));
			await getTrigger(wrapper, '首页').trigger('click');
			expect(JSON.stringify(data)).toBe(snapshot);
			wrapper.unmount();
		});
	});

	describe('弹出面板', () => {
		it('悬停打开，一次显示全部下级，点叶子后关闭', async () => {
			const onChange = vi.fn();
			const wrapper = mount(() => (<Menu data={createData()} type="popover" onChange={onChange} />), { attachTo: document.body });
			expect(wrapper.findAll('.vc-menu__item').length).toBe(3);
			const row = getItem(wrapper, '订单').find('.vc-menu__row');
			await row.trigger('mouseenter');
			await flush();
			expect(getPanel()!.textContent).toBe('订单列表售后售后单');
			expect(getItem(wrapper, '订单').classes()).toContain('is-expanded');
			// 面板里的分支是分组标题
			expect(getPanelTrigger('售后').tagName).toBe('DIV');
			getPanelTrigger('售后单').click();
			await sleep(50);
			expect(onChange).toHaveBeenCalledWith('refund-list');
			expect(getPanel()).toBe(null);
			expect(getItem(wrapper, '订单').classes()).toContain('is-active');
			wrapper.unmount();
		});

		it('同时只开一个；鼠标点击已悬停打开的分支不关闭', async () => {
			const wrapper = mount(() => (<Menu data={createData()} type="popover" />), { attachTo: document.body });
			await getItem(wrapper, '订单').find('.vc-menu__row').trigger('mouseenter');
			await flush();
			getTrigger(wrapper, '订单').element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
			await flush();
			expect(getItem(wrapper, '订单').classes()).toContain('is-expanded');
			await getItem(wrapper, '商品').find('.vc-menu__row').trigger('mouseenter');
			await sleep(50);
			expect(getPanel()!.textContent).toBe('商品列表');
			expect(getVisible('.vc-menu.is-popup').length).toBe(1);
			wrapper.unmount();
		});

		it('键盘：方向键进入、移动，Esc 关闭并回到触发项', async () => {
			vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as any);
			const wrapper = mount(() => (<Menu data={createData()} type="popover" />), { attachTo: document.body });
			const trigger = getTrigger(wrapper, '订单');
			(trigger.element as HTMLElement).focus();
			await trigger.trigger('keydown', { key: 'ArrowRight' });
			await flush();
			await flush();
			expect(document.activeElement).toBe(getPanelTrigger('订单列表'));
			const press = (key: string) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
			press('ArrowDown');
			expect(document.activeElement).toBe(getPanelTrigger('售后单'));
			press('ArrowDown');
			expect(document.activeElement).toBe(getPanelTrigger('订单列表'));
			press('End');
			expect(document.activeElement).toBe(getPanelTrigger('售后单'));
			press('Escape');
			await flush();
			expect(document.activeElement).toBe(trigger.element);
			expect(getItem(wrapper, '订单').classes()).not.toContain('is-expanded');
			wrapper.unmount();
		});

		it('#popover 替换整个面板，close 关闭；closePopover 方法', async () => {
			const data = createData();
			const menu = ref<any>();
			const wrapper = mount(() => (
				<Menu ref={menu} data={data} type="popover">
					{{ popover: ({ item, close }: any) => (<button class="custom" onClick={close}>{item.label}</button>) }}
				</Menu>
			), { attachTo: document.body });
			menu.value.toggle('order');
			await flush();
			const custom = document.querySelector<HTMLElement>('.custom')!;
			expect(custom.textContent).toBe('订单');
			custom.click();
			await sleep(50);
			expect(getVisible('.custom').length).toBe(0);
			menu.value.toggle('order', true);
			await flush();
			expect(getVisible('.custom').length).toBe(1);
			menu.value.closePopover();
			await sleep(50);
			expect(getVisible('.custom').length).toBe(0);
			wrapper.unmount();
		});

		it('面板里的下级没有自己的面板：toggle 不影响已打开的面板', async () => {
			const menu = ref<any>();
			const wrapper = mount(() => (<Menu ref={menu} data={createData()} type="popover" />), { attachTo: document.body });
			menu.value.toggle('order');
			await flush();
			menu.value.toggle('refund');
			await flush();
			expect(getPanel()!.textContent).toBe('订单列表售后售后单');
			menu.value.toggle('order');
			await flush();
			expect(getPanel()).toBe(null);
			wrapper.unmount();
		});

		it('popoverOptions：选项上的优先，portalClass 都保留，disabled 时不打开', async () => {
			const data = createData();
			data[1].popoverOptions = { portalClass: 'from-item' };
			data[2].popoverOptions = { disabled: true };
			const wrapper = mount(() => (
				<Menu data={data} type="popover" popoverOptions={{ portalClass: 'from-menu' }} />
			), { attachTo: document.body });
			await getTrigger(wrapper, '商品').trigger('click');
			await flush();
			expect(getPanel()).toBe(null);
			await getTrigger(wrapper, '订单').trigger('click');
			await flush();
			const el = document.querySelector('.vc-menu-wrapper')!;
			expect(el.classList.contains('from-item')).toBe(true);
			expect(el.classList.contains('from-menu')).toBe(true);
			wrapper.unmount();
		});

		it('attrs 在弹出面板里仍写到可点的元素上', async () => {
			const data = [{ value: 'a', label: '甲', children: [{ value: 'b', label: '乙', attrs: { 'data-tracking': 'b' } }] }];
			const wrapper = mount(() => (<Menu data={data} type="popover" />), { attachTo: document.body });
			await getTrigger(wrapper, '甲').trigger('click');
			await flush();
			expect(getPanelTrigger('乙').dataset.tracking).toBe('b');
			wrapper.unmount();
		});
	});

	describe('收起', () => {
		it('inline 收起后改为弹出面板，带标题；没有图标时显示第一个字', async () => {
			const collapsed = ref(false);
			const wrapper = mount(() => (
				<Menu data={createData()} collapsed={collapsed.value} modelValue="order-list" />
			), { attachTo: document.body });
			expect(isExpanded(wrapper, '订单')).toBe(true);
			const el = getTrigger(wrapper, '订单').element;
			collapsed.value = true;
			await nextTick();
			expect(wrapper.classes()).toContain('is-collapsed');
			// 不换元素，动画才连续
			expect(getTrigger(wrapper, '订单').element).toBe(el);
			expect(isExpanded(wrapper, '订单')).toBe(false);
			expect(getItem(wrapper, '商品').find('.vc-menu__icon').text()).toBe('商');
			await getItem(wrapper, '订单').find('.vc-menu__row').trigger('mouseenter');
			await flush();
			expect(getPanel()!.querySelector('.vc-menu__title')!.textContent).toBe('订单');
			collapsed.value = false;
			await sleep(50);
			expect(getPanel()).toBe(null);
			expect(isExpanded(wrapper, '订单')).toBe(true);
			wrapper.unmount();
		});

		it('叶子悬停显示名称', async () => {
			const wrapper = mount(() => (<Menu data={createData()} collapsed />), { attachTo: document.body });
			await getItem(wrapper, '首页').find('.vc-menu__row').trigger('mouseenter');
			await flush();
			expect(document.querySelector('.vc-popover-wrapper')!.textContent).toBe('首页');
			wrapper.unmount();
		});
	});

	it('showLine', () => {
		const wrapper = mount(() => (<Menu data={createData()} />));
		expect(wrapper.find('nav').classes()).not.toContain('is-line');
		expect(mount(() => (<Menu data={createData()} showLine />)).find('nav').classes()).toContain('is-line');
		expect(mount(() => (<MMenu data={createData()} showLine />)).find('nav').classes()).toContain('is-line');
	});

	describe('flush', () => {
		it('默认关闭；只作用于菜单自身，不带到弹出面板', async () => {
			const menu = ref<any>();
			const isFlush = ref(false);
			const wrapper = mount(() => (<Menu ref={menu} data={createData()} type="popover" flush={isFlush.value} />), { attachTo: document.body });
			const nav = wrapper.find('nav');
			expect(nav.classes()).not.toContain('is-flush');

			isFlush.value = true;
			await flush();
			expect(nav.classes()).toContain('is-flush');
			menu.value.toggle('order');
			await flush();
			expect(getPanel()!.classList.contains('is-popup')).toBe(true);
			expect(getPanel()!.classList.contains('is-flush')).toBe(false);
			wrapper.unmount();
		});

		it('MMenu 同样支持', () => {
			const wrapper = mount(() => (<MMenu data={createData()} flush />));
			expect(wrapper.find('nav').classes()).toContain('is-flush');
			wrapper.unmount();
		});
	});

	describe('横向', () => {
		const mockWidth = (root: number) => {
			vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
			vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(root);
		};

		const resize = async () => {
			await flush();
			await sleep(20);
		};

		it('全部放得下时“更多”不可见', async () => {
			mockWidth(1000);
			const wrapper = mount(() => (<Menu data={createData()} type="horizontal" />), { attachTo: document.body });
			await resize();
			expect(wrapper.find('.is-more').classes()).toContain('is-hidden');
			expect(wrapper.findAll('.is-hidden').length).toBe(1);
			wrapper.unmount();
		});

		it('collapsible 为 false 时第一级仍是弹出面板；“更多”不触发 item-contextmenu', async () => {
			const menu = ref<any>();
			const onItemContextmenu = vi.fn();
			const wrapper = mount(() => (
				<Menu ref={menu} data={createData()} type="horizontal" collapsible={false} onItemContextmenu={onItemContextmenu} />
			), { attachTo: document.body });
			expect(getTrigger(wrapper, '订单').element.tagName).toBe('BUTTON');
			menu.value.toggle('order');
			await flush();
			expect(getPanel()!.textContent).toBe('订单列表售后售后单');
			await wrapper.find('.is-more .vc-menu__trigger').trigger('contextmenu');
			expect(onItemContextmenu).toHaveBeenCalledTimes(0);
			wrapper.unmount();
		});

		it('打开面板后在下方显示，方向键为下', async () => {
			const wrapper = mount(() => (<Menu data={createData()} type="horizontal" />), { attachTo: document.body });
			await getTrigger(wrapper, '订单').trigger('keydown', { key: 'ArrowDown' });
			await flush();
			expect(getPanel()!.textContent).toBe('订单列表售后售后单');
			wrapper.unmount();
		});
	});

	it('columns：收起后菜单为一列，弹出面板里仍是多列', async () => {
		const menu = ref<any>();
		const collapsed = ref(false);
		const wrapper = mount(() => (<Menu ref={menu} data={createData()} columns={2} collapsed={collapsed.value} />), { attachTo: document.body });
		const el = wrapper.element as HTMLElement;
		expect(wrapper.classes()).toContain('is-columns');
		expect(el.style.getPropertyValue('--vc-menu-columns')).toBe('2');
		collapsed.value = true;
		await nextTick();
		expect(wrapper.classes()).not.toContain('is-columns');
		expect(el.style.getPropertyValue('--vc-menu-columns')).toBe('');
		menu.value.toggle('order');
		await flush();
		expect(getPanel()!.closest<HTMLElement>('.vc-menu.is-popup')!.style.getPropertyValue('--vc-menu-columns')).toBe('2');
		wrapper.unmount();
	});

	it('divider 可经 keyValue 映射；showExtra 的类名在菜单与弹出面板的行尾上，MMenu 没有', async () => {
		const data = [{ value: 'a', label: '甲' }, { value: 'b', label: '乙', line: true, children: [{ value: 'b1', label: '乙一' }] }];
		const menu = ref<any>();
		const wrapper = mount(() => (
			<Menu ref={menu} data={data} keyValue={{ divider: 'line' }} type="popover" showExtra="hover">{{ extra: () => (<i />) }}</Menu>
		), { attachTo: document.body });
		expect(getItem(wrapper, '甲').classes()).not.toContain('is-divider');
		expect(getItem(wrapper, '乙').classes()).toContain('is-divider');
		expect(getItem(wrapper, '甲').find('.vc-menu__extra').classes()).toContain('is-hover');
		menu.value.toggle('b');
		await flush();
		expect(getPanel()!.closest('.vc-menu.is-popup')!.querySelector('.vc-menu__extra')!.classList).toContain('is-hover');
		wrapper.unmount();
		const mobile = mount(() => h(MMenu, { data, showExtra: 'hover' } as any, { extra: () => h('i') }));
		expect(mobile.find('.vc-menu__extra').classes()).not.toContain('is-hover');
		mobile.unmount();
	});

	describe('MMenu', () => {
		it('标记类，缩进为 750 稿；忽略弹出面板相关的属性', async () => {
			const wrapper = mount(() => h(MMenu, { data: createData(), modelValue: 'refund-list', type: 'popover' } as any));
			expect(wrapper.classes()).toEqual(expect.arrayContaining(['vc-menu', 'vcm-menu', 'is-inline']));
			const list = getItem(wrapper, '售后单').element.parentElement as HTMLElement;
			expect(list.style.getPropertyValue('--vc-menu-offset')).toBe('calc(var(--vc-menu-align) + calc(var(--vc-rem) * 32))');
			await getTrigger(wrapper, '商品').trigger('click');
			expect(isExpanded(wrapper, '商品')).toBe(true);
			wrapper.unmount();
		});
	});
});
