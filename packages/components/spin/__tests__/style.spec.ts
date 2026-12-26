// @vitest-environment node
import * as sass from 'sass';
import { h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Launch } from '@deot/dev-test';
import { Spin } from '@deot/vc-components';

const { css } = sass.compile(new URL('../style.scss', import.meta.url).pathname);
const launch = new Launch();
let page: Awaited<ReturnType<Launch['createPage']>>;

beforeAll(async () => {
	page = await launch.createPage();
}, 30000);

// 无头 Chrome 退出要 10s 左右，超过默认的 10s hook 超时
afterAll(async () => {
	await launch.browser.close();
}, 30000);

// 每隔 1/8 圈取一次目标的位置
const collect = async (html: string, selector: string) => {
	await page.setContent(`<style>${css} body { margin: 10.3px; }</style>${html}`);
	return page.evaluate((target) => {
		const [animation] = document.getAnimations();
		animation.pause();
		return Array.from({ length: 8 }, (_, index) => {
			animation.currentTime = index * 125;
			const { left, top, width } = document.querySelector(target)!.getBoundingClientRect();
			return [left, top, width].map(value => Math.round(value * 100) / 100).join();
		});
	}, selector);
};

describe('Spin rotation', () => {
	it('只有圆弧转动，底圈与图标不动，圆心不会偏移', async () => {
		const html = await renderToString(h(Spin, { size: 15 }));

		expect(new Set(await collect(html, 'svg')).size).toBe(1);
		expect(new Set(await collect(html, '.vc-spin__track')).size).toBe(1);
		expect(new Set(await collect(html, '.vc-spin__arc')).size).toBeGreaterThan(4);
	});

	it('loading 插槽中的 svg 整体转动', async () => {
		const html = await renderToString(h(Spin, { size: 15 }, {
			loading: () => h('svg', { viewBox: '0 0 32 32' }, [h('path', { d: 'M 2 2 H 20' })])
		}));

		expect(new Set(await collect(html, 'path')).size).toBeGreaterThan(4);
	});
});
