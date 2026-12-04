// @vitest-environment jsdom

import { DatePicker } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { vi, onTestFinished } from 'vitest';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const flush = async () => {
	await nextTick();
	await nextTick();
};

// 快捷项都落在今天所在面板之外（面板默认显示今天所在的月 / 年）
const mountPicker = async (options: Record<string, any>) => {
	const onChange = vi.fn();
	const wrapper = mount(() => (
		<DatePicker
			open
			modelValue={[]}
			onChange={onChange}
			{...options}
		/>
	), { attachTo: document.body });
	onTestFinished(() => wrapper.unmount());
	await flush();
	await sleep(20);
	await flush();
	const clickShortcut = async (index = 0) => {
		const li = document.querySelectorAll('.vc-date-shortcuts__li')[index] as HTMLElement;
		li.click();
		await flush();
		await sleep(150);
		await flush();
	};
	const clickOK = async () => {
		const ok = document.querySelectorAll('.vc-date-confirm .vc-button');
		(ok[ok.length - 1] as HTMLElement).click();
		await flush();
		await sleep(150);
		await flush();
	};
	// 弹层是否打开：picker 传给 Popover 的 modelValue（程序关闭不发 visible-change）
	const isOpen = () => wrapper.findComponent({ name: 'vc-popover' }).props('modelValue');
	return { wrapper, onChange, clickShortcut, clickOK, isOpen };
};

describe('DatePicker - shortcuts 复现', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('daterange：落在可见月份之外的快捷项，confirm=false 时提交', async () => {
		const { onChange, clickShortcut } = await mountPicker({
			type: 'daterange',
			shortcuts: [{ text: '范围', value: () => [new Date(2020, 0, 1), new Date(2020, 0, 31)] }]
		});
		await clickShortcut();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0][0]).toEqual(['2020-01-01', '2020-01-31']);
	});

	it('daterange：跨月的快捷项（最近 N 天）提交', async () => {
		const { onChange, clickShortcut } = await mountPicker({
			type: 'daterange',
			shortcuts: [{ text: '跨月', value: () => [new Date(2020, 0, 25), new Date(2020, 1, 3)] }]
		});
		await clickShortcut();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0][0]).toEqual(['2020-01-25', '2020-02-03']);
	});

	it('monthrange：可见年份之外的快捷项提交', async () => {
		const { onChange, clickShortcut } = await mountPicker({
			type: 'monthrange',
			shortcuts: [{ text: '范围', value: () => [new Date(2020, 0, 1), new Date(2020, 2, 1)] }]
		});
		await clickShortcut();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0][0]).toEqual(['2020-01', '2020-03']);
	});

	it('quarterrange：快捷项提交', async () => {
		const { onChange, clickShortcut } = await mountPicker({
			type: 'quarterrange',
			shortcuts: [{ text: '范围', value: () => [new Date(2020, 0, 1), new Date(2020, 5, 30)] }]
		});
		await clickShortcut();
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it('daterange：confirm=false 点快捷项后关闭弹层', async () => {
		const { wrapper, isOpen, clickShortcut } = await mountPicker({
			type: 'daterange',
			open: undefined,
			shortcuts: [{ text: '范围', value: () => [new Date(2020, 0, 1), new Date(2020, 0, 31)] }]
		});
		await wrapper.trigger('click');
		await flush();
		await sleep(50);
		await flush();
		expect(isOpen()).toBe(true);
		await clickShortcut();
		expect(isOpen()).toBe(false);
	});

	it('daterange：confirm=true 点快捷项只填值，点确定才提交', async () => {
		const { onChange, clickShortcut, clickOK } = await mountPicker({
			type: 'daterange',
			confirm: true,
			shortcuts: [{ text: '范围', value: () => [new Date(2020, 0, 1), new Date(2020, 0, 31)] }]
		});
		await clickShortcut();
		expect(onChange).not.toHaveBeenCalled();
		await clickOK();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0][0]).toEqual(['2020-01-01', '2020-01-31']);
	});

	it('datetimerange：快捷项的时间原样保留', async () => {
		const { onChange, clickShortcut, clickOK } = await mountPicker({
			type: 'datetimerange',
			shortcuts: [{ text: '范围', value: () => [new Date(2020, 0, 1, 0, 0, 0), new Date(2020, 0, 31, 23, 59, 59)] }]
		});
		await clickShortcut();
		await clickOK();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0][0]).toEqual(['2020-01-01 00:00:00', '2020-01-31 23:59:59']);
	});

	it('date：confirm=true 点快捷项只填值，点确定才提交', async () => {
		const { onChange, clickShortcut, clickOK } = await mountPicker({
			type: 'date',
			confirm: true,
			modelValue: '',
			shortcuts: [{ text: '某天', value: () => new Date(2020, 0, 1) }]
		});
		await clickShortcut();
		expect(onChange).not.toHaveBeenCalled();
		await clickOK();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange.mock.calls[0][0]).toBe('2020-01-01');
	});

	it('disabledDate 命中的快捷项带 is-disabled', async () => {
		const { onChange, clickShortcut } = await mountPicker({
			type: 'daterange',
			disabledDate: (date: Date) => date.getFullYear() === 2020,
			shortcuts: [{ text: '禁用', value: () => [new Date(2020, 0, 1), new Date(2020, 0, 31)] }]
		});
		const li = document.querySelector('.vc-date-shortcuts__li') as HTMLElement;
		expect(li.classList.contains('is-disabled')).toBe(true);
		await clickShortcut();
		expect(onChange).not.toHaveBeenCalled();
	});
});
