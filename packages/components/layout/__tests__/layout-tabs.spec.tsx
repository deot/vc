// @vitest-environment jsdom

import { LayoutTabs } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { vi } from 'vitest';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));
const createData = (): any[] => [
	{ value: 'a', label: '甲', closable: false },
	{ value: 'b', label: '乙' },
	{ value: 'c', label: '丙' },
	{ value: 'd', label: '丁', disabled: true },
	{ value: 'e', label: '戊' }
];
const getItem = (wrapper: any, index: number) => wrapper.findAll('.vc-layout-tabs__item')[index];
const getTrigger = (wrapper: any, index: number) => getItem(wrapper, index).find('.vc-layout-tabs__trigger');

describe('LayoutTabs', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('点击：item-click 每次触发，change 只在变化时触发', async () => {
		const onChange = vi.fn();
		const onItemClick = vi.fn();
		const onContextmenu = vi.fn();
		const data = createData();
		const wrapper = mount(() => (
			<LayoutTabs data={data} onChange={onChange} onItemClick={onItemClick} onItemContextmenu={onContextmenu} />
		));
		await getTrigger(wrapper, 1).trigger('click');
		await getTrigger(wrapper, 1).trigger('click');
		expect(getItem(wrapper, 1).classes()).toContain('is-active');
		expect(getTrigger(wrapper, 1).attributes('aria-current')).toBe('page');
		expect(getTrigger(wrapper, 1).attributes('title')).toBe('乙');
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onItemClick).toHaveBeenCalledTimes(2);
		expect(onItemClick.mock.calls[0][0]).toMatchObject({ value: 'b', index: 1 });
		expect(onItemClick.mock.calls[0][0].item).toBe(data[1]);
		await getTrigger(wrapper, 1).trigger('contextmenu');
		await getTrigger(wrapper, 3).trigger('contextmenu');
		expect(onContextmenu).toHaveBeenCalledTimes(1);

		await getTrigger(wrapper, 3).trigger('click');
		expect(onItemClick).toHaveBeenCalledTimes(2);
		expect(getTrigger(wrapper, 3).attributes('aria-disabled')).toBe('true');
		wrapper.unmount();
	});

	it('preventDefault 后不切换；只传值时以传入的为准', async () => {
		const onChange = vi.fn();
		const isPrevented = ref(true);
		const wrapper = mount(() => (
			<LayoutTabs
				data={createData()}
				modelValue="a"
				onChange={onChange}
				onItemClick={({ event }: any) => isPrevented.value && event.preventDefault()}
			/>
		));
		await getTrigger(wrapper, 1).trigger('click');
		expect(onChange).not.toHaveBeenCalled();
		isPrevented.value = false;
		await getTrigger(wrapper, 1).trigger('click');
		expect(onChange).toHaveBeenCalledWith('b');
		expect(getItem(wrapper, 0).classes()).toContain('is-active');
		wrapper.unmount();
	});

	it('close 只是请求：不处理时数据与选中都不变；不算切换，不冒泡', async () => {
		const onClose = vi.fn();
		const onItemClick = vi.fn();
		const onOuter = vi.fn();
		const data = createData();
		const wrapper = mount(() => (
			<div onClick={onOuter}><LayoutTabs data={data} modelValue="c" onClose={onClose} onItemClick={onItemClick} /></div>
		));
		expect(wrapper.findAll('.vc-layout-tabs__close').length).toBe(3);
		expect(wrapper.findAll('.vc-layout-tabs__close > .vc-layout-tabs__close-icon').length).toBe(3);
		await getItem(wrapper, 2).find('.vc-layout-tabs__close').trigger('click');
		// 后一项被禁用，继续向后找
		expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ items: [data[2]], value: 'e', source: 'trigger' }));
		expect(data.length).toBe(5);
		expect(getItem(wrapper, 2).classes()).toContain('is-active');
		expect(onItemClick).not.toHaveBeenCalled();
		expect(onOuter).not.toHaveBeenCalled();

		await getItem(wrapper, 1).find('.vc-layout-tabs__close').trigger('click');
		expect(onClose.mock.lastCall![0]).toMatchObject({ value: 'c' });
		wrapper.unmount();
	});

	it('没有后一项时选中前一项；全部关闭时为 undefined', async () => {
		const onClose = vi.fn();
		const tabs = ref<any>();
		const data = ref(createData());
		const wrapper = mount(() => (<LayoutTabs ref={tabs} data={data.value} modelValue="e" onClose={onClose} />));
		tabs.value.close('e');
		expect(onClose.mock.lastCall![0]).toMatchObject({ value: 'c', source: 'method' });
		data.value = [data.value[4]];
		await nextTick();
		tabs.value.close(['e']);
		expect(onClose.mock.lastCall![0].value).toBe(undefined);
		wrapper.unmount();
	});

	it('closeOthers、closeRight 跳过不可关闭与禁用的项', () => {
		const onClose = vi.fn();
		const tabs = ref<any>();
		const data = createData();
		const wrapper = mount(() => (<LayoutTabs ref={tabs} data={data} modelValue="e" onClose={onClose} />));
		tabs.value.closeOthers('c');
		expect(onClose.mock.lastCall![0]).toMatchObject({ items: [data[1], data[4]], value: 'c' });
		tabs.value.closeRight('b');
		expect(onClose.mock.lastCall![0]).toMatchObject({ items: [data[2], data[4]], value: 'b' });
		onClose.mockClear();
		tabs.value.closeRight('e');
		tabs.value.closeRight('none');
		tabs.value.close('a');
		tabs.value.close('d');
		expect(onClose).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it('中键与 Delete 关闭；键盘关闭后焦点移到新的选中项', async () => {
		const sources: string[] = [];
		const data = ref(createData());
		const value = ref('b');
		const wrapper = mount(() => (
			<LayoutTabs
				data={data.value}
				modelValue={value.value}
				onClose={(e: any) => {
					sources.push(e.source);
					data.value = data.value.filter(it => !e.items.includes(it));
					value.value = e.value;
				}}
			/>
		), { attachTo: document.body });
		getItem(wrapper, 4).element.dispatchEvent(new MouseEvent('auxclick', { button: 1, bubbles: true }));
		await nextTick();
		expect(data.value.length).toBe(4);
		const trigger = getTrigger(wrapper, 1).element as HTMLElement;
		trigger.focus();
		trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
		await new Promise(r => setTimeout(r, 20));
		expect(sources).toEqual(['auxclick', 'keyboard']);
		expect(value.value).toBe('c');
		expect(document.activeElement).toBe(getTrigger(wrapper, 1).element);
		wrapper.unmount();
	});

	it('Enter 与空格产生原生 click', async () => {
		const onChange = vi.fn();
		const onBody = vi.fn();
		const wrapper = mount(() => (<LayoutTabs data={createData()} onChange={onChange} />), { attachTo: document.body });
		document.body.addEventListener('click', onBody, true);
		await getTrigger(wrapper, 1).trigger('keydown', { key: 'Enter' });
		await getTrigger(wrapper, 2).trigger('keydown', { key: ' ' });
		expect(onChange.mock.calls).toEqual([['b'], ['c']]);
		expect(onBody).toHaveBeenCalledTimes(2);
		document.body.removeEventListener('click', onBody, true);
		wrapper.unmount();
	});

	it('插槽、attrs、class 与 #extra', async () => {
		const onClose = vi.fn();
		const onClick = vi.fn();
		const data = [{ value: 'a', label: '甲', icon: 'search', class: 'custom', attrs: { 'data-tracking': 'a', 'draggable': true, onClick } }];
		const wrapper = mount(() => (
			<LayoutTabs data={data} modelValue="a" onClose={onClose}>
				{{
					label: ({ item, active }: any) => `${item.label}${active}`,
					close: () => (<u class="close" />),
					extra: () => (<b class="extra" />)
				}}
			</LayoutTabs>
		));
		expect(getItem(wrapper, 0).classes()).toContain('custom');
		expect(getTrigger(wrapper, 0).attributes()).toMatchObject({ 'data-tracking': 'a', 'draggable': 'true' });
		expect(wrapper.find('.vc-layout-tabs__icon .vc-icon').exists()).toBe(true);
		expect(wrapper.find('.vc-layout-tabs__label').text()).toBe('甲true');
		expect(wrapper.find('.vc-layout-tabs__extra .extra').exists()).toBe(true);
		await getTrigger(wrapper, 0).trigger('click');
		expect(onClick).toHaveBeenCalledTimes(1);
		await wrapper.find('.close').trigger('click');
		expect(onClose).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});

	it('#item 的 close 参数', async () => {
		const onClose = vi.fn();
		const tabs = ref<any>();
		const wrapper = mount(() => (
			<LayoutTabs ref={tabs} data={createData()} onClose={onClose}>
				{{ item: ({ value, close }: any) => (<b class={`item-${value}`} onClick={(e: Event) => close(e)} />) }}
			</LayoutTabs>
		));
		await wrapper.find('.item-b').trigger('click');
		expect(onClose.mock.lastCall![0]).toMatchObject({ source: 'trigger', items: [{ value: 'b' }] });
		wrapper.unmount();
	});

	it('scrollToItem：滚到该项；不存在时不动', async () => {
		const mock = (key: string, value: number) => vi.spyOn(HTMLElement.prototype, key as any, 'get').mockReturnValue(value);
		mock('offsetLeft', 500);
		mock('offsetWidth', 100);
		vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(200);
		vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1000);
		const tabs = ref<any>();
		const wrapper = mount(() => (<LayoutTabs ref={tabs} modelValue="a" data={createData()} />), { attachTo: document.body });
		const el = wrapper.find('.vc-layout-tabs__scroll').element;
		await sleep(20);
		el.scrollLeft = 0;
		await tabs.value.scrollToItem('none');
		await sleep(400);
		expect(el.scrollLeft).toBe(0);
		await tabs.value.scrollToItem('e');
		await sleep(400);
		expect(el.scrollLeft).toBe(400);
		wrapper.unmount();
	});
});
