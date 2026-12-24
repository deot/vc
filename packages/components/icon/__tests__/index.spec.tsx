// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nextTick, ref } from 'vue';
import { Icon, IconManager, MIcon } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { Utils } from '@deot/dev-test';
import { vi } from 'vitest';

const basicUrl = readFileSync(resolve(__dirname, '../manager.ts'), 'utf8').match(/basicUrl = '([^']+)'/)![1];

describe('index.ts', () => {
	it('basic', () => {
		expect(typeof Icon).toBe('object');
	});

	it('create', async () => {
		await IconManager.basicStatus;
		const wrapper = mount(() => (
			<Icon
				type="search"
				inherit
			/>
		));

		expect(wrapper.classes()).toContain('vc-icon');
	});

	it('empty', async () => {
		const wrapper = mount(() => (
			<Icon />
		));

		expect(wrapper.classes()).toContain('vc-icon');
	});

	it('size/color, 缺省时不输出额外的class/style', () => {
		const wrapper = mount(() => (
			<Icon type="search" />
		));

		expect(wrapper.classes()).toEqual(['vc-icon']);
		expect(wrapper.attributes('style')).toBeUndefined();
		expect(wrapper.find('svg').attributes('style')).toBeUndefined();
	});

	it('color', () => {
		const wrapper = mount(() => (
			<Icon type="search" color="red" />
		));
		const el = wrapper.element as HTMLElement;

		expect(wrapper.classes()).toEqual(['vc-icon']);
		expect(el.style.color).toBe('red');
		expect(el.style.width).toBe('');
		expect(el.style.fontSize).toBe('');
	});

	it('size', () => {
		// [size, 外层宽高, 图标宽高]
		const cases: any[] = [
			[12, [12, 12], [12, 12]],
			[[20, 12], [20, 20], [12, 12]],
			[[[20], [12]], [20, 20], [12, 12]],
			[[[100, 24], 12], [100, 24], [12, 12]],
			[[[100, 24], [12, 12]], [100, 24], [12, 12]],
			[[[100, 24]], [100, 24], [100, 24]],
			[[[24, 100]], [24, 100], [24, 100]]
		];

		cases.forEach(([size, box, glyph]) => {
			const wrapper = mount(() => (
				<Icon type="search" size={size} color="red" />
			));
			const el = wrapper.element as HTMLElement;
			const svg = wrapper.find('svg').element as SVGElement;

			expect(wrapper.classes()).toEqual(['vc-icon', 'is-size']);
			expect(el.style.color).toBe('red');
			expect(el.style.width).toBe(`${box[0]}px`);
			expect(el.style.height).toBe(`${box[1]}px`);
			// 根节点不设置字号，字符框跟随外层字体；对齐由字符框决定，不输出 vertical-align
			expect(el.style.fontSize).toBe('');
			expect(el.style.verticalAlign).toBe('');
			expect(svg.style.width).toBe(`${glyph[0]}px`);
			expect(svg.style.height).toBe(`${glyph[1]}px`);
			wrapper.unmount();
		});
	});

	it('MIcon, size 为 750 稿长度', () => {
		// [size, 外层宽高, 图标宽高]
		const cases: any[] = [
			[32, [32, 32], [32, 32]],
			[[48, 32], [48, 48], [32, 32]],
			[[[200, 48]], [200, 48], [200, 48]]
		];
		const rem = (v: number) => `calc(var(--vc-rem) * ${v})`;

		cases.forEach(([size, box, glyph]) => {
			const wrapper = mount(() => (
				<MIcon type="search" size={size} color="red" />
			));
			const el = wrapper.element as HTMLElement;
			const svg = wrapper.find('svg').element as SVGElement;

			expect(wrapper.classes()).toEqual(['vc-icon', 'vcm-icon', 'is-size']);
			expect(el.style.color).toBe('red');
			expect(el.style.width).toBe(rem(box[0]));
			expect(el.style.height).toBe(rem(box[1]));
			expect(svg.style.width).toBe(rem(glyph[0]));
			expect(svg.style.height).toBe(rem(glyph[1]));
			wrapper.unmount();
		});
	});

	it('MIcon, 缺省时跟随外层字号，不输出 style', () => {
		const wrapper = mount(() => (
			<MIcon type="search" />
		));

		expect(wrapper.classes()).toEqual(['vc-icon', 'vcm-icon']);
		expect(wrapper.attributes('style')).toBeUndefined();
		expect(wrapper.find('svg').attributes('style')).toBeUndefined();
	});

	it('MIcon, 与 Icon 共用图标加载', async () => {
		const type = 'any-mobile-loaded';
		IconManager.icons[type] = { viewBox: '0 0 16 16', path: [{ d: 'M0 0h16v16H0z', fill: '#f00' }] };
		const wrapper = mount(() => (
			<MIcon type={type} inherit />
		));

		expect(wrapper.find('svg').attributes('viewBox')).toBe('0 0 16 16');
		expect(wrapper.find('path').attributes('fill')).toBe('#f00');
		wrapper.unmount();
	});

	it('size, 透传的style可覆盖', () => {
		const wrapper = mount(() => (
			<Icon type="search" size={[20, 12]} style="width: 30px; vertical-align: middle" />
		));
		const el = wrapper.element as HTMLElement;

		expect(el.style.width).toBe('30px');
		expect(el.style.height).toBe('20px');
		expect(el.style.verticalAlign).toBe('middle');
	});

	it('icon waiting, coverage', async () => {
		const wrapper = mount(() => (
			<Icon type="any-need-wait" />
		));

		expect(wrapper.classes()).toContain('vc-icon');
	});

	it('icon waiting, unmount removes pending listener', () => {
		const type = 'any-unmount-need-wait';

		expect(() => {
			Array.from({ length: 150 }).forEach(() => {
				const wrapper = mount(() => (
					<Icon type={type} />
				));
				expect(IconManager.events[type].length).toBe(1);
				wrapper.unmount();
			});
		}).not.toThrow();

		expect(IconManager.events[type].length).toBe(0);
	});

	it('icon waiting, type changed removes pending listener', async () => {
		const waiting = 'any-changed-need-wait';
		const loaded = 'any-changed-loaded';
		IconManager.icons[loaded] = { viewBox: '0 0 24 24', path: [] };

		const icon = ref(waiting);
		const wrapper = mount(() => (
			<Icon type={icon.value} />
		));
		expect(IconManager.events[waiting].length).toBe(1);

		icon.value = '';
		await nextTick();
		expect(IconManager.events[waiting].length).toBe(0);

		icon.value = waiting;
		await nextTick();
		expect(IconManager.events[waiting].length).toBe(1);

		icon.value = loaded;
		await nextTick();
		expect(IconManager.events[waiting].length).toBe(0);
		expect(wrapper.find('svg').attributes('viewBox')).toBe('0 0 24 24');

		wrapper.unmount();
	});

	it('click, changed', async () => {
		let count = 0;
		const icon = ref('search');
		const handler = () => {
			count++;
			icon.value += '-';
		};

		const wrapper = mount(() => (
			<Icon
				type={icon.value}
				// @ts-ignore
				onClick={handler}
			/>
		));

		await wrapper.trigger('click');
		await wrapper.trigger('click');
		await wrapper.trigger('click');

		await Utils.sleep(10);

		expect(count).toBe(3);
	});

	it('aria-hidden, 图形对读屏软件隐藏，名称写在根节点上', () => {
		const wrapper = mount(() => (
			<Icon type="search" role="img" aria-label="搜索" />
		));

		expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true');
		expect(wrapper.attributes('aria-hidden')).toBeUndefined();
		expect(wrapper.attributes('role')).toBe('img');
		expect(wrapper.attributes('aria-label')).toBe('搜索');
	});

	it('IconName 与内置图标集一致', async () => {
		await IconManager.load(basicUrl);
		const icons = JSON.parse(window.localStorage.getItem(`@deot/vc-icon:${basicUrl}`)!);
		const names = [...readFileSync(resolve(__dirname, '../icon-names.ts'), 'utf8').matchAll(/\| '([^']+)'/g)].map(i => i[1]);

		expect(names).toEqual(Object.keys(icons).sort());
	});

	describe('开发环境提示不存在的图标', () => {
		const manager = IconManager as any;
		const setup = async () => {
			await IconManager.basicStatus;
			manager.failed = false;
			manager.events = {};
			clearTimeout(manager.missingTimer);
			manager.missingTimer = undefined;
			vi.stubEnv('NODE_ENV', 'development');
			vi.useFakeTimers();
			return vi.spyOn(console, 'error').mockImplementation(() => {});
		};

		afterEach(() => {
			vi.useRealTimers();
			vi.unstubAllEnvs();
			vi.restoreAllMocks();
			manager.failed = false;
			manager.loading = 0;
		});

		it('每个名称只提示一次；已有的图标、空值不提示', async () => {
			const error = await setup();
			const wrapper = mount(() => [
				<Icon type="missing-once" />,
				<Icon type="missing-once" />,
				<Icon type="search" />,
				<Icon />
			]);
			expect(error).not.toHaveBeenCalled();
			vi.advanceTimersByTime(1000);
			expect(error).toHaveBeenCalledTimes(1);
			expect(error.mock.calls[0][0]).toContain('图标「missing-once」不存在');

			const other = mount(() => <Icon type="missing-once" />);
			vi.advanceTimersByTime(1000);
			expect(error).toHaveBeenCalledTimes(1);

			wrapper.unmount();
			other.unmount();
		});

		it('等待期间卸载或加载成功时不提示', async () => {
			const error = await setup();
			const removed = mount(() => <Icon type="missing-removed" />);
			const late = mount(() => <Icon type="missing-late" />);
			removed.unmount();

			// 随后才开始加载的图标集：加载中不判断，加载后已有该图标
			const url = '//at.alicdn.com/t/any-late.js';
			const key = `@deot/vc-icon:${url}`;
			window.localStorage.setItem(key, JSON.stringify({ 'missing-late': { viewBox: '0 0 1 1', path: [] } }));
			await IconManager.load(url);
			window.localStorage.removeItem(key);

			vi.advanceTimersByTime(3000);
			expect(error).not.toHaveBeenCalled();
			late.unmount();
		});

		it('加载中不判断，加载结束后提示', async () => {
			const error = await setup();
			IconManager.loading++;
			const wrapper = mount(() => <Icon type="missing-loading" />);
			vi.advanceTimersByTime(3000);
			expect(error).not.toHaveBeenCalled();
			IconManager.loading--;

			const url = '//at.alicdn.com/t/any-loading-end.js';
			const key = `@deot/vc-icon:${url}`;
			window.localStorage.setItem(key, JSON.stringify({ any: { viewBox: '0 0 1 1', path: [] } }));
			await IconManager.load(url);
			await Promise.resolve();
			window.localStorage.removeItem(key);
			vi.advanceTimersByTime(1000);
			expect(error).toHaveBeenCalledTimes(1);
			wrapper.unmount();
		});

		it('有图标集加载失败、非开发环境时不提示', async () => {
			const error = await setup();
			manager.failed = true;
			const failed = mount(() => <Icon type="missing-failed" />);
			vi.advanceTimersByTime(3000);
			failed.unmount();
			manager.failed = false;

			vi.stubEnv('NODE_ENV', 'production');
			const wrapper = mount(() => <Icon type="missing-production" />);
			vi.advanceTimersByTime(3000);
			expect(error).not.toHaveBeenCalled();
			wrapper.unmount();
		});
	});

	it('IconManager, load', async () => {
		expect.assertions(1);
		try {
			await IconManager.load('any empty');
		} catch (e: any) {
			expect(e.message).toMatch('invaild url');
		}
	});

	it('IconManager, on/off', async () => {
		expect.assertions(2);
		expect(IconManager.icons['q-complete-1']).toBeFalsy();

		IconManager.on('q-complete-1', () => {});

		await IconManager.load('//at.alicdn.com/t/font_1169912_ith92i2hims.js');
		expect(IconManager.icons['q-complete-1']).toBeTruthy();
	});

	it('IconManager, on/off, maxLimit', async () => {
		expect.assertions(1);
		await IconManager.basicStatus;
		try {
			Array.from({ length: 101 }).forEach(() => {
				IconManager.on('any', () => {});
			});
		} catch (e: any) {
			expect(e.message).toMatch('any nonexistent');
		}
	});

	it('IconManager, maxLimit is skipped while icon sets are loading', async () => {
		await IconManager.basicStatus;
		const type = 'any-loading-need-wait';
		const fn = vi.fn();

		// 加载中：长列表首屏的大量等待不判定为不存在
		IconManager.loading++;
		try {
			expect(() => {
				Array.from({ length: 150 }).forEach(() => IconManager.on(type, fn));
			}).not.toThrow();
			expect(IconManager.events[type].length).toBe(150);
		} finally {
			IconManager.loading--;
		}

		// 加载结束后仍在等待：判定为不存在
		expect(() => IconManager.on(type, fn)).toThrow(`${type} nonexistent`);
	});

	it('IconManager, types still waiting are cleared when loading ends', async () => {
		await IconManager.basicStatus;
		const type = 'any-settle-need-wait';
		const url = '//at.alicdn.com/t/any-settle-check.js';
		const key = `@deot/vc-icon:${url}`;
		const fn = vi.fn();

		IconManager.loading++;
		try {
			Array.from({ length: 120 }).forEach(() => IconManager.on(type, fn));
		} finally {
			IconManager.loading--;
		}
		expect(IconManager.events[type].length).toBe(120);

		// 任意一次加载结束时检查：图标集都已加载完，仍在等待的 type 视为不存在，清空等待队列
		window.localStorage.setItem(key, JSON.stringify({}));
		try {
			await IconManager.load(url);
			await Promise.resolve();
			expect(IconManager.events[type]).toBeUndefined();
			expect(fn).not.toHaveBeenCalled();
		} finally {
			window.localStorage.removeItem(key);
		}
	});

	it('IconManager, loading counts pending loads', async () => {
		await IconManager.basicStatus;
		const url = '//at.alicdn.com/t/any-loading-counter.js';
		const type = 'any-loading-counter';
		const key = `@deot/vc-icon:${url}`;
		window.localStorage.setItem(key, JSON.stringify({ [type]: { viewBox: '0 0 1 1', path: [] } }));

		try {
			const before = IconManager.loading;
			const status = IconManager.load(url);
			expect(IconManager.loading).toBe(before + 1);
			// 重复加载同一个图标集不重复计数
			expect(IconManager.load(url)).toBe(status);
			expect(IconManager.loading).toBe(before + 1);
			await status;
			await Promise.resolve();
			expect(IconManager.loading).toBe(before);
			expect(IconManager.icons[type]).toBeTruthy();

			// 加载失败也会结束计数
			await IconManager.load('any-invalid-url').catch(() => {});
			await Promise.resolve();
			expect(IconManager.loading).toBe(before);
		} finally {
			window.localStorage.removeItem(key);
		}
	});
});
