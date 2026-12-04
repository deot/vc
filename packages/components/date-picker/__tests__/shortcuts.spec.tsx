// @vitest-environment jsdom

import { DatePicker, VcInstance } from '@deot/vc-components';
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

describe('DatePicker - 全局 shortcuts', () => {
	const setGlobal = (shortcuts: any) => {
		const original = VcInstance.options.DatePicker;
		VcInstance.options.DatePicker = { ...original, shortcuts };
		onTestFinished(() => {
			VcInstance.options.DatePicker = original;
		});
	};
	const texts = () => Array.from(document.querySelectorAll('.vc-date-shortcuts__li')).map(li => li.textContent);

	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('组件未传时使用全局数组', async () => {
		setGlobal([{ text: '全局', value: () => new Date(2020, 0, 1) }]);
		const { onChange, clickShortcut } = await mountPicker({ type: 'date', modelValue: '' });
		expect(texts()).toEqual(['全局']);
		await clickShortcut();
		expect(onChange.mock.calls[0][0]).toBe('2020-01-01');
	});

	it('组件传了 shortcuts 时只用组件的，不与全局合并', async () => {
		setGlobal([{ text: '全局', value: () => new Date(2020, 0, 1) }]);
		await mountPicker({ type: 'date', modelValue: '', shortcuts: [{ text: '组件', value: () => new Date(2020, 0, 2) }] });
		expect(texts()).toEqual(['组件']);
	});

	it('组件传 [] 关闭快捷栏', async () => {
		setGlobal([{ text: '全局', value: () => new Date(2020, 0, 1) }]);
		await mountPicker({ type: 'date', modelValue: '', shortcuts: [] });
		expect(document.querySelector('.vc-date-shortcuts')).toBeNull();
	});

	it('函数按 type 返回，并收到 { type, instance }', async () => {
		const config = vi.fn(({ type }: any) => {
			if (type === 'monthrange') return [{ text: '月份', value: () => [new Date(2020, 0, 1), new Date(2020, 2, 1)] }];
			if (type === 'date') return [{ text: '日期', value: () => new Date(2020, 0, 1) }];
		});
		setGlobal(config);

		const monthrange = await mountPicker({ type: 'monthrange' });
		expect(texts()).toEqual(['月份']);
		expect(config.mock.calls.at(-1)![0].type).toBe('monthrange');
		expect(config.mock.calls.at(-1)![0].instance.type.name).toBe('vc-date-picker');
		await monthrange.clickShortcut();
		expect(monthrange.onChange.mock.calls[0][0]).toEqual(['2020-01', '2020-03']);
		monthrange.wrapper.unmount();
		document.body.innerHTML = '';

		await mountPicker({ type: 'date', modelValue: '' });
		expect(texts()).toEqual(['日期']);
		document.body.innerHTML = '';
	});

	it('数组共用时，范围类型收到单个日期按起止相同处理', async () => {
		setGlobal([{ text: '某天', value: () => new Date(2020, 0, 1) }]);
		const { onChange, clickShortcut } = await mountPicker({ type: 'daterange' });
		await clickShortcut();
		expect(onChange.mock.calls[0][0]).toEqual(['2020-01-01', '2020-01-01']);
	});

	it('数组共用时，单日类型收到 [起, 止] 取起点', async () => {
		setGlobal([{ text: '范围', value: () => [new Date(2020, 0, 1), new Date(2020, 0, 31)] }]);
		const { onChange, clickShortcut } = await mountPicker({ type: 'date', modelValue: '' });
		await clickShortcut();
		expect(onChange.mock.calls[0][0]).toBe('2020-01-01');
	});

	it('函数返回 undefined 时不显示快捷栏', async () => {
		setGlobal(() => undefined);
		await mountPicker({ type: 'daterange' });
		expect(document.querySelector('.vc-date-shortcuts')).toBeNull();
	});

	it('运行时修改全局配置即时生效', async () => {
		setGlobal([{ text: 'A', value: () => new Date(2020, 0, 1) }]);
		await mountPicker({ type: 'date', modelValue: '' });
		expect(texts()).toEqual(['A']);
		VcInstance.options.DatePicker = { ...VcInstance.options.DatePicker, shortcuts: [{ text: 'B', value: () => new Date(2020, 0, 1) }] };
		await flush();
		expect(texts()).toEqual(['B']);
	});
});
