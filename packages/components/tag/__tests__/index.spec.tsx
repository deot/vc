// @vitest-environment jsdom

import { Tag, Icon } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import * as path from 'node:path';
import * as sass from 'sass';
import { vi } from 'vitest';
import { MTag } from '../index.m';
import { VcInstance } from '../../vc/instance';
import { PRESETS, resolveColor } from '../utils';

describe('index.ts', () => {
	it('basic', () => {
		expect(typeof Tag).toBe('object');
	});

	it('create', async () => {
		const wrapper = mount(() => (<Tag />));

		expect(wrapper.classes()).toContain('vc-tag');
	});

	it('slot default: 渲染文本内容', () => {
		const wrapper = mount(() => (<Tag>标签</Tag>));

		expect(wrapper.text()).toBe('标签');
	});

	it('color: 自定义颜色类名', () => {
		const wrapper = mount(() => (<Tag color="primary" />));

		expect(wrapper.classes()).toContain('is-primary');
	});

	it('type: border 类型类名', () => {
		const wrapper = mount(() => (<Tag type="border" />));

		expect(wrapper.classes()).toContain('is-border');
	});

	it('type: dot 类型渲染圆点', () => {
		const wrapper = mount(() => (<Tag type="dot" />));

		expect(wrapper.classes()).toContain('is-dot');
		expect(wrapper.find('.vc-tag__dot').exists()).toBe(true);
	});

	it('type: 非 dot 类型不渲染圆点', () => {
		const wrapper = mount(() => (<Tag />));

		expect(wrapper.find('.vc-tag__dot').exists()).toBe(false);
	});

	it('closable: 默认不渲染关闭图标', () => {
		const wrapper = mount(() => (<Tag />));

		expect(wrapper.find('.vc-tag__close').exists()).toBe(false);
	});

	it('closable: 为 true 时渲染关闭图标', () => {
		const wrapper = mount(() => (<Tag closable />));

		expect(wrapper.find('.vc-tag__close').exists()).toBe(true);
	});

	it('close: 点击关闭图标触发 close 事件', async () => {
		const handleClose = vi.fn();
		const wrapper = mount(() => (
			<Tag closable value="tag1" onClose={handleClose} />
		));

		await wrapper.find('.vc-tag__close').trigger('click');

		expect(handleClose).toHaveBeenCalledTimes(1);
		expect(handleClose.mock.calls[0][1]).toBe('tag1');
	});

	it('checkable: 为 false 时点击不触发 change 事件', async () => {
		const handleChange = vi.fn();
		const wrapper = mount(() => (<Tag onChange={handleChange} />));

		await wrapper.trigger('click');

		expect(handleChange).not.toHaveBeenCalled();
	});

	it('checkable: 为 true 时点击触发 change 事件', async () => {
		const handleChange = vi.fn();
		const wrapper = mount(() => (
			<Tag checkable value="tag1" onChange={handleChange} />
		));

		await wrapper.trigger('click');

		expect(handleChange).toHaveBeenCalledTimes(1);
		expect(handleChange.mock.calls[0][0]).toBe(false);
		expect(handleChange.mock.calls[0][1]).toBe('tag1');
	});

	it('checkable: 点击切换选中状态类名', async () => {
		const wrapper = mount(() => (<Tag checkable />));

		expect(wrapper.classes()).not.toContain('is-unchecked');

		await wrapper.trigger('click');
		expect(wrapper.classes()).toContain('is-unchecked');

		await wrapper.trigger('click');
		expect(wrapper.classes()).not.toContain('is-unchecked');
	});

	it('checked: 为 false 时初始为未选中状态', () => {
		const wrapper = mount(() => (<Tag checked={false} />));

		expect(wrapper.classes()).toContain('is-unchecked');
	});

	it('checked: 为 true 时初始为选中状态', () => {
		const wrapper = mount(() => (<Tag checked />));

		expect(wrapper.classes()).not.toContain('is-unchecked');
	});

	it('propagation: 非 checkable 时点击冒泡', async () => {
		const handleClick = vi.fn();
		const wrapper = mount(() => (
			<div onClick={handleClick}><Tag /></div>
		));

		await wrapper.find('.vc-tag').trigger('click');

		expect(handleClick).toHaveBeenCalledTimes(1);
	});

	it('propagation: checkable 时点击不冒泡', async () => {
		const handleClick = vi.fn();
		const wrapper = mount(() => (
			<div onClick={handleClick}><Tag checkable /></div>
		));

		await wrapper.find('.vc-tag').trigger('click');

		expect(handleClick).not.toHaveBeenCalled();
	});

	it('propagation: 点击关闭图标不冒泡, 也不切换选中状态', async () => {
		const handleClick = vi.fn();
		const handleClose = vi.fn();
		const handleChange = vi.fn();
		const wrapper = mount(() => (
			<div onClick={handleClick}>
				<Tag closable checkable onClose={handleClose} onChange={handleChange} />
			</div>
		));

		await wrapper.find('.vc-tag__close').trigger('click');

		expect(handleClose).toHaveBeenCalledTimes(1);
		expect(handleChange).not.toHaveBeenCalled();
		expect(handleClick).not.toHaveBeenCalled();
	});

	it('MTag: 与 Tag 结构相同，根节点另有标记类 vcm-tag', () => {
		const wrapper = mount(() => (<MTag type="dot" color="primary">标签</MTag>));

		expect(wrapper.classes()).toEqual(expect.arrayContaining(['vc-tag', 'vcm-tag', 'is-dot', 'is-primary']));
		expect(wrapper.find('.vc-tag__wrapper').exists()).toBe(true);
		expect(wrapper.find('.vc-tag__dot').exists()).toBe(true);
		expect(wrapper.text()).toBe('标签');
	});

	it('MTag: 关闭图标与 Tag 相同', () => {
		const wrapper = mount(() => (<MTag closable />));
		const close = wrapper.find('.vc-tag__close');

		expect(close.exists()).toBe(true);
		expect(wrapper.findComponent(Icon).exists()).toBe(true);
	});

	it('MTag: close / change 事件与 Tag 一致', async () => {
		const handleClose = vi.fn();
		const handleChange = vi.fn();
		const wrapper = mount(() => (
			<MTag closable checkable value="tag1" onClose={handleClose} onChange={handleChange} />
		));

		await wrapper.find('.vc-tag__close').trigger('click');
		expect(handleClose).toHaveBeenCalledTimes(1);
		expect(handleClose.mock.calls[0][1]).toBe('tag1');
		expect(handleChange).not.toHaveBeenCalled();

		await wrapper.trigger('click');
		expect(handleChange).toHaveBeenCalledTimes(1);
		expect(handleChange.mock.calls[0]).toEqual([false, 'tag1']);
		expect(wrapper.classes()).toContain('is-unchecked');
	});

	it('移动端尺寸为 750 稿（medium 在 375 宽下 20px），行高等于高度', () => {
		const compile = (file: string) => sass.compile(path.resolve(process.cwd(), 'packages/components/tag', file)).css;
		const mobile = compile('mobile/style.scss');
		expect(mobile).toContain('--vc-tag-medium-height: calc(var(--vc-rem) * 40)');
		expect(mobile).toContain('--vc-tag-medium-font-size: calc(var(--vc-rem) * 24)');

		const desktop = compile('style.scss');
		Object.entries({ mini: 20, small: 22, medium: 24, large: 28 }).forEach(([size, height]) => {
			expect(desktop).toMatch(new RegExp(`\\sheight: var\\(--vc-tag-${size}-height, ${height}px\\)`));
			expect(desktop).toContain(`line-height: var(--vc-tag-${size}-height, ${height}px)`);
		});

		// 预设名单与样式一一对应，漏写时会静默显示为灰色
		PRESETS.forEach((name) => {
			name !== 'default' && expect(desktop).toContain(`.vc-tag.is-${name} {`);
		});
	});

	it('未勾选时不带 is-colored，各 type 都显示为中性描边', async () => {
		const wrapper = mount(() => (<Tag checkable type="border" color="primary" />));
		expect(wrapper.classes()).toContain('is-colored');
		await wrapper.trigger('click');
		expect(wrapper.classes()).toContain('is-unchecked');
		expect(wrapper.classes()).not.toContain('is-colored');
	});

	it('type / size: 类名与默认值', () => {
		expect(mount(() => (<Tag />)).classes()).toEqual(expect.arrayContaining(['is-default', 'is-medium']));
		expect(mount(() => (<Tag type="fill" size="mini" color="error" />)).classes())
			.toEqual(expect.arrayContaining(['is-fill', 'is-mini', 'is-error', 'is-colored']));
		expect(mount(() => (<Tag type="border" />)).classes()).not.toContain('is-colored');
	});

	it('value: 0、空字符串、false 原样带回，不传为 undefined', async () => {
		for (const value of [0, '', false, void 0]) {
			const handleClose = vi.fn();
			const handleChange = vi.fn();
			const wrapper = mount(() => (<Tag closable checkable value={value} onClose={handleClose} onChange={handleChange} />));
			await wrapper.find('.vc-tag__close').trigger('click');
			await wrapper.trigger('click');
			expect(handleClose.mock.calls[0][1]).toBe(value);
			expect(handleChange.mock.calls[0]).toEqual([false, value]);
		}
	});

	it('checkable: 可聚焦，空格与回车切换', async () => {
		const handleChange = vi.fn();
		const wrapper = mount(() => (<Tag checkable onChange={handleChange}><input /></Tag>));
		expect(wrapper.attributes()).toMatchObject({ 'role': 'checkbox', 'aria-checked': 'true', 'tabindex': '0' });

		await wrapper.trigger('keydown', { key: ' ' });
		expect(wrapper.attributes('aria-checked')).toBe('false');
		await wrapper.trigger('keydown', { key: 'Enter' });
		expect(wrapper.attributes('aria-checked')).toBe('true');
		await wrapper.trigger('keydown', { key: 'a' });
		await wrapper.trigger('keydown', { key: 'Enter', repeat: true });
		await wrapper.find('input').trigger('keydown', { key: ' ' });
		expect(handleChange).toHaveBeenCalledTimes(2);

		const plain = mount(() => (<Tag />));
		expect(plain.attributes('role')).toBe(undefined);
		expect(plain.attributes('tabindex')).toBe(undefined);
	});
});

describe('颜色与按值匹配', () => {
	const getColorName = (props: any) => resolveColor(props).name;
	const style = (props: any) => mount(Tag, { props }).attributes('style');

	afterEach(() => {
		VcInstance.configure({ Tag: {} });
	});

	it('options: 1 与 "1" 相同，匹配不到为 default', () => {
		const options = { success: [1], error: [0, false], warning: ['2'] };
		expect(getColorName({ value: 1, options, color: 'default' })).toBe('success');
		expect(getColorName({ value: '1', options, color: '' })).toBe('success');
		expect(getColorName({ value: 2, options, color: 'default' })).toBe('warning');
		expect(getColorName({ value: false, options, color: 'default' })).toBe('error');
		expect(getColorName({ value: '9', options, color: 'default' })).toBe('default');
	});

	it('options: 空值不匹配', () => {
		[void 0, null, ''].forEach((value: any) => {
			expect(getColorName({ value, color: 'default', options: { error: [0, 'null', 'undefined'] } })).toBe('default');
		});
	});

	it('options: 支持函数；直接指定的 color 优先', () => {
		const options = (score: number) => (score >= 60 ? 'success' : void 0);
		expect(getColorName({ value: 80, options, color: 'default' })).toBe('success');
		expect(getColorName({ value: 10, options, color: 'default' })).toBe('default');
		expect(getColorName({ value: 80, options, color: 'error' })).toBe('error');
	});

	it('auto: 同一编码始终得到同一颜色', () => {
		const get = (value: any) => getColorName({ value, options: void 0, color: 'auto' });
		// 期望值固定，改动后已有编码会变色
		expect(['a', 'b', 'order', 'finance', '商品', 12].map(get)).toEqual(['pink', 'purple', 'lime', 'cyan', 'blue', 'lime']);
		expect(get('')).toBe('default');
		expect(getColorName({ value: 'a', options: () => 'auto', color: 'default' })).toBe('pink');
	});

	it('color: 预设只加类名，其余写入变量', () => {
		expect(style({ color: 'purple' })).toBe(undefined);
		expect(style({ color: '#d4380d' })).toContain('--vc-tag-color: #d4380d');
		const pair = style({ color: ['#222', '#ffd591'] });
		expect(pair).toContain('--vc-tag-background: #222');
		expect(pair).toContain('--vc-tag-text-color: #ffd591');
		expect(style({ color: ['#222'] })).not.toContain('--vc-tag-text-color');
	});

	it('color: 对象按匹配到的名称取色', () => {
		const color = { success: '#0a0', custom: ['#fff', '#00f'] };
		const options = { success: [1], custom: [2], error: [3] };
		expect(style({ value: 1, color, options })).toContain('--vc-tag-color: #0a0');
		expect(style({ value: 2, color, options })).toContain('--vc-tag-background: #fff');
		expect(mount(Tag, { props: { value: 3, color, options } }).classes()).toContain('is-error');
	});

	it('Tag.colors: 应用自己的名称，可覆盖预设，低于 color', () => {
		VcInstance.configure({ Tag: { colors: { vip: '#b8860b', success: ['#fff', '#080'], pending: 'orange' } } });
		expect(style({ color: 'vip' })).toContain('--vc-tag-color: #b8860b');
		expect(style({ color: 'success' })).toContain('--vc-tag-text-color: #080');
		expect(mount(Tag, { props: { color: 'pending' } }).classes()).toContain('is-orange');
		expect(style({ value: 1, options: { vip: [1] }, color: { vip: '#f00' } })).toContain('--vc-tag-color: #f00');
	});

	it('label / icon: 按名称选取，默认插槽优先', () => {
		const props = { value: 1, options: { success: [1] }, label: { success: '成功' }, icon: { success: 'success' } };
		const wrapper = mount(Tag, { props });
		expect(wrapper.text()).toBe('成功');
		expect(wrapper.findComponent(Icon).props('type')).toBe('success');
		expect(mount(Tag, { props: { label: 0 } }).text()).toBe('0');
		expect(mount(Tag, { props, slots: { default: () => '插槽' } }).text()).toBe('插槽');
	});

	it('trend: 数值按正负判断方向，也可直接指定；空值与无效值没有方向', () => {
		const trend = (v: any) => resolveColor({ trend: v } as any).trend;
		expect([0.1, 3, '2.5', 'up'].map(trend)).toEqual(['up', 'up', 'up', 'up']);
		expect([-0.1, '-2.1', 'down'].map(trend)).toEqual(['down', 'down', 'down']);
		expect([0, -0, '0', 'flat'].map(trend)).toEqual(['flat', 'flat', 'flat', 'flat']);
		expect([void 0, null, '', NaN, '-', '3%'].map(trend)).toEqual(Array.from({ length: 6 }));
	});

	it('trend: 默认绿涨红跌，持平为灰色', () => {
		const classes = (props: any) => mount(Tag, { props }).classes();
		expect(classes({ trend: 1 })).toEqual(expect.arrayContaining(['is-trend', 'is-success', 'is-colored']));
		expect(classes({ trend: -1 })).toEqual(expect.arrayContaining(['is-trend', 'is-error', 'is-colored']));
		expect(classes({ trend: 0 })).toContain('is-trend');
		expect(classes({ trend: 0 })).not.toContain('is-colored');
		expect(classes({ trend: null })).not.toContain('is-trend');
		expect(classes({})).not.toContain('is-trend');
	});

	it('trend: color 对象反转单个，Tag.colors 反转全部', () => {
		const preset = (props: any) => resolveColor(props).preset;
		const color = { up: 'error', down: 'success' };
		expect([1, -1, 0].map(trend => preset({ trend, color }))).toEqual(['error', 'success', 'default']);

		VcInstance.configure({ Tag: { colors: color } });
		expect([1, -1, 0].map(trend => preset({ trend }))).toEqual(['error', 'success', 'default']);
		expect(preset({ trend: 1, color: { up: 'success' } })).toBe('success');
		expect(preset({ value: 1, options: { paid: [1] }, color: { paid: 'up' } })).toBe('error');
	});

	it('trend: 直接指定的 color 与 options 优先，箭头方向不变', () => {
		const options = { warning: [1] };
		expect(resolveColor({ trend: -1, color: 'primary' } as any)).toMatchObject({ preset: 'primary', trend: 'down' });
		expect(resolveColor({ trend: -1, value: 1, options } as any)).toMatchObject({ preset: 'warning', trend: 'down' });
		expect(resolveColor({ trend: -1, value: 2, options } as any)).toMatchObject({ preset: 'error', trend: 'down' });
	});

	it('Tag.colors: color 对象与 trend 默认颜色中的名称同样取应用的配置，互换时不绕回', () => {
		VcInstance.configure({ Tag: { colors: { error: '#f00' } } });
		expect(style({ color: 'error' })).toContain('--vc-tag-color: #f00');
		expect(style({ trend: 1, color: { up: 'error' } })).toContain('--vc-tag-color: #f00');
		expect(style({ trend: -1 })).toContain('--vc-tag-color: #f00');

		VcInstance.configure({ Tag: { colors: { success: 'error', error: 'success' } } });
		expect(resolveColor({ trend: 1 } as any).preset).toBe('error');
		expect(resolveColor({ color: 'error' } as any).preset).toBe('success');
	});

	it('trend: 箭头可替换或隐藏，label / icon 按方向选取', () => {
		[Tag, MTag].forEach((Component: any) => {
			const icon = (props: any) => {
				const wrapper = mount(Component, { props }).find('.vc-tag__icon');
				return wrapper.exists() ? wrapper.findComponent(Icon).props('type') : void 0;
			};
			expect([1, -1, 0].map(trend => icon({ trend }))).toEqual(['arrow-up', 'arrow-down', void 0]);
			expect(icon({ trend: 1, icon: false })).toBe(void 0);
			expect(icon({ trend: 1, icon: true })).toBe('arrow-up');
			expect(icon({ trend: 1, icon: 'star' })).toBe('star');
			expect(icon({ trend: 1, icon: { up: 'trending-up' } })).toBe('trending-up');
			expect(icon({ trend: -1, icon: { up: 'trending-up' } })).toBe('arrow-down');
		});
		const label = { up: '上涨', down: '下跌', flat: '持平' };
		expect([1, -1, 0].map(trend => mount(Tag, { props: { trend, label } }).text())).toEqual(['上涨', '下跌', '持平']);
	});

	it('icon: 为 true 时使用 color 中的图标', () => {
		const icon = (props: any) => mount(Tag, { props }).findComponent(Icon);
		const color = ['#fff', '#f00', 'time'];
		expect(icon({ color }).exists()).toBe(false);
		expect(icon({ color, icon: true }).props('type')).toBe('time');
		expect(icon({ color, icon: 'star' }).props('type')).toBe('star');
		expect(icon({ icon: true }).exists()).toBe(false);
	});
});
