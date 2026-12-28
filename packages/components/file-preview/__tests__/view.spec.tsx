// @vitest-environment jsdom
/** @jsxImportSource vue */

import { FilePreviewView, ModalView } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { h, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Utils } from '@deot/dev-test';
import { VcInstance } from '../../vc';

const photo = { source: 'https://cdn.test/photo.jpg', width: 800, height: 600 };
const banner = { source: 'https://cdn.test/banner.png', width: 400, height: 300 };
const report = 'https://cdn.test/report.pdf';
const manual = 'https://cdn.test/manual.pdf';
const sheet = 'https://cdn.test/sheet.xlsx';
const zip = 'https://cdn.test/pack.zip';

const block = '.vc-file-preview-view';
const SIZE = { w: 1000, h: 500 };

const flush = async () => {
	for (let i = 0; i < 6; i++) await nextTick();
};

const mountView = (props: Record<string, unknown>) => mount(FilePreviewView as any, { props, attachTo: document.body });
type Wrapper = ReturnType<typeof mountView>;

const activeSlide = (wrapper: Wrapper) => wrapper.find(`${block}__slide.is-active`);
const items = (wrapper: Wrapper) => wrapper.findAll(`${block}__item`);
const frames = (wrapper: Wrapper) => wrapper.findAll('iframe').map(frame => frame.element);
const ratio = (wrapper: Wrapper) => wrapper.find(`${block}__ratio`).text();
const endSlide = async (wrapper: Wrapper) => {
	wrapper.find(`${block}__stage`).element.dispatchEvent(new Event('transitionend'));
	await flush();
};
const press = (key: string, target: EventTarget = document.body) => {
	const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	return event;
};
const pointer = (el: Element, type: string, x: number, y: number, extra = {}) => {
	el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true, ...extra }));
};

describe('FilePreviewView', () => {
	const fullscreen = { element: null as Element | null };
	const setFullscreen = (el: Element | null) => {
		fullscreen.element = el;
		document.dispatchEvent(new Event('fullscreenchange'));
	};
	let wrapper: Wrapper;

	beforeEach(() => {
		vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(SIZE.w);
		vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(SIZE.h);
		Utils.def(document, 'fullscreenEnabled', true);
		Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreen.element });
		HTMLElement.prototype.requestFullscreen = vi.fn(async function (this: HTMLElement) { setFullscreen(this); });
		document.exitFullscreen = vi.fn(async () => setFullscreen(null));
	});

	afterEach(() => {
		wrapper?.unmount();
		fullscreen.element = null;
		VcInstance.configure({ FilePreview: {} });
		vi.restoreAllMocks();
		document.body.innerHTML = '';
	});

	it('没有数据时只有容器，数据到了再显示', async () => {
		wrapper = mountView({ data: [], current: 1 });
		expect(wrapper.find(`${block}__bar`).exists()).toBe(false);
		expect(wrapper.findAll(`${block}__slide`)).toHaveLength(0);

		await wrapper.setProps({ data: [photo, banner] });
		expect(activeSlide(wrapper).find('img').attributes('src')).toBe(banner.source);
		expect(wrapper.emitted('update:current')).toBeUndefined();
	});

	it('只有一个文件时显示名称，不显示小橱窗；不内嵌的文件没有打开、下载图标', () => {
		wrapper = mountView({ data: [zip] });
		expect(items(wrapper)).toHaveLength(0);
		expect(wrapper.find(`${block}__name`).text()).toBe('pack.zip');
		expect(wrapper.find(`${block}__open`).exists()).toBe(false);
		expect(wrapper.find('.vc-file-slide__download').exists()).toBe(true);
	});

	it('v-model:current：点小图直接跳转，外部修改同步，越界时显示第一项', async () => {
		const current = ref(0);
		wrapper = mount(() => (
			<FilePreviewView data={[photo, sheet, report]} current={current.value} onUpdate:current={v => (current.value = v)} />
		), { attachTo: document.body }) as any;
		expect(items(wrapper).map(item => item.attributes('aria-current'))).toEqual(['true', undefined, undefined]);

		await items(wrapper)[2].trigger('click');
		await flush();
		expect(current.value).toBe(2);
		expect(activeSlide(wrapper).attributes('data-index')).toBe('2');
		expect(items(wrapper)[2].classes()).toContain('is-active');
		expect(wrapper.find(`${block}__open`).attributes('href')).toBe(report);

		current.value = 1;
		await flush();
		expect(activeSlide(wrapper).find('iframe').attributes('src')).toContain('/op/embed.aspx');
		expect(wrapper.find(`${block}__open`).attributes('href')).toContain('/op/view.aspx');
		expect(wrapper.find(`${block}__download`).attributes('href')).toBe(sheet);

		current.value = 9;
		await flush();
		expect(activeSlide(wrapper).attributes('data-index')).toBe('0');
	});

	it('只传 current 不写回时保持传入的值；不传时由组件记录', async () => {
		wrapper = mountView({ data: [photo, banner], current: 0 });
		await items(wrapper)[1].trigger('click');
		expect(wrapper.emitted('update:current')).toEqual([[1]]);
		expect(activeSlide(wrapper).attributes('data-index')).toBe('0');
		wrapper.unmount();

		wrapper = mountView({ data: [photo, banner] });
		await items(wrapper)[1].trigger('click');
		expect(activeSlide(wrapper).attributes('data-index')).toBe('1');
	});

	it('没访问过的文件不加载；数据变化时按地址复用，重新排序也不挪动节点，移除的卸载', async () => {
		wrapper = mountView({ data: [report, photo, manual, sheet] });
		expect(frames(wrapper)).toHaveLength(1);
		await items(wrapper)[2].trigger('click');
		await flush();
		const [first, second] = frames(wrapper);
		expect([first, second].map(el => el.getAttribute('src'))).toEqual([report, manual]);

		const moved: Node[] = [];
		const observer = new MutationObserver(list => list.forEach(item => moved.push(...item.removedNodes)));
		observer.observe(wrapper.find(`${block}__stage`).element, { childList: true, subtree: true });

		await wrapper.setProps({ data: [manual, banner, report] });
		await flush();
		expect(frames(wrapper)).toContain(first);
		expect(frames(wrapper)).toContain(second);
		observer.takeRecords().forEach(item => moved.push(...item.removedNodes));
		expect(moved.some(node => node.contains(first) || node.contains(second))).toBe(false);

		await wrapper.setProps({ data: [manual, banner] });
		await flush();
		expect(frames(wrapper)).toEqual([second]);
		observer.disconnect();
	});

	it('data: 地址：数据换了对象但地址没变时，沿用转换后的地址', async () => {
		const createObjectURL = vi.fn(() => `blob:test/${createObjectURL.mock.calls.length}`);
		const revokeObjectURL = vi.fn();
		Object.assign(URL, { createObjectURL, revokeObjectURL });
		const source = 'data:application/pdf;base64,JVBERi0=';
		wrapper = mountView({ data: [{ source }] });
		const src = frames(wrapper)[0].getAttribute('src');
		await wrapper.setProps({ data: [{ source }] });
		await flush();
		expect(frames(wrapper)[0].getAttribute('src')).toBe(src);
		expect(createObjectURL).toHaveBeenCalledTimes(1);
		expect(revokeObjectURL).not.toHaveBeenCalled();
	});

	it('图片按容器尺寸摆放，显示倍率，点倍率还原', async () => {
		wrapper = mountView({ data: [photo] });
		await flush();
		// 800×600 放进 1000×500：按高度适配
		expect(activeSlide(wrapper).find('img').attributes('style')).toContain('scale(0.8333');
		expect(ratio(wrapper)).toBe('100%');
		await wrapper.find(`${block}__zoom-in`).trigger('click');
		expect(ratio(wrapper)).toBe('200%');
		expect(wrapper.classes()).toContain('is-zoomed');
		await wrapper.find(`${block}__ratio`).trigger('click');
		expect(ratio(wrapper)).toBe('100%');
		await wrapper.find(`${block}__rotate-right`).trigger('click');
		expect(activeSlide(wrapper).find('img').attributes('style')).toContain('rotate(90deg)');
	});

	it('图片没加载完就切走卸载：之后的 load 不报错', async () => {
		wrapper = mountView({ data: [photo, zip, report, sheet] });
		const image = activeSlide(wrapper).find('img').element;
		const onError = vi.fn();
		process.on('unhandledRejection', onError);
		await items(wrapper)[2].trigger('click');
		await flush();
		expect(image.isConnected).toBe(false);
		image.dispatchEvent(new Event('load'));
		await new Promise(resolve => setTimeout(resolve));
		process.off('unhandledRejection', onError);
		expect(onError).not.toHaveBeenCalled();
	});

	it('左右拖动切换；纵向拖动、点空白不关闭也不移动', async () => {
		wrapper = mountView({ data: [photo, banner, zip] });
		await flush();
		const stage = wrapper.find(`${block}__stage`);
		const drag = async (x: number, y: number) => {
			pointer(stage.element, 'pointerdown', 500, 250);
			pointer(stage.element, 'pointermove', 500 + x / 2, 250 + y / 2);
			pointer(stage.element, 'pointermove', 500 + x, 250 + y);
			await nextTick();
			const style = stage.attributes('style');
			pointer(stage.element, 'pointerup', 500 + x, 250 + y);
			await nextTick();
			return style;
		};
		expect(await drag(0, 200)).toContain('translate3d(0px, 0px, 0)');
		expect(await drag(-200, 0)).toContain('translate3d(-200px, 0px, 0)');
		expect(stage.attributes('style')).toContain('translate3d(-1000px, 0px, 0)');
		await endSlide(wrapper);
		expect(wrapper.emitted('update:current')).toEqual([[1]]);

		pointer(stage.element, 'pointerdown', 10, 10);
		pointer(stage.element, 'pointerup', 10, 10);
		await flush();
		expect(activeSlide(wrapper).attributes('data-index')).toBe('1');
	});

	it('切换途中点别的小图：直接到那一项，先前的切换不再生效', async () => {
		wrapper = mountView({ data: [photo, banner, zip, report] });
		pointer(wrapper.element, 'pointerdown', 0, 0);
		await nextTick();
		press('ArrowRight');
		await nextTick();
		expect(wrapper.find(`${block}__stage`).classes()).toContain('is-sliding');
		await items(wrapper)[3].trigger('click');
		await endSlide(wrapper);
		expect(wrapper.emitted('update:current')).toEqual([[3]]);
		expect(activeSlide(wrapper).attributes('data-index')).toBe('3');
		expect(wrapper.find(`${block}__stage`).classes()).not.toContain('is-sliding');
	});

	it('左右键只在使用组件时处理，处理后不再传给页面', async () => {
		const outside = vi.fn();
		window.addEventListener('keydown', outside);
		wrapper = mountView({ data: [photo, banner] });

		press('ArrowRight');
		expect(outside).toHaveBeenCalledTimes(1);
		expect(wrapper.emitted('update:current')).toBeUndefined();

		(items(wrapper)[0].element as HTMLElement).focus();
		await nextTick();
		expect(press('ArrowRight', items(wrapper)[0].element).defaultPrevented).toBe(true);
		await nextTick();
		await endSlide(wrapper);
		expect(outside).toHaveBeenCalledTimes(1);
		expect(wrapper.emitted('update:current')).toEqual([[1]]);

		// 组合键留给浏览器；点到外面后不再处理
		items(wrapper)[0].element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }));
		expect(outside).toHaveBeenCalledTimes(2);
		pointer(document.body, 'pointerdown', 0, 0);
		await nextTick();
		press('ArrowRight');
		expect(outside).toHaveBeenCalledTimes(3);
		window.removeEventListener('keydown', outside);
	});

	it('滚轮在图片上缩放，在其余页不拦截页面滚动', async () => {
		wrapper = mountView({ data: [photo, zip] });
		await flush();
		const wheel = () => {
			const event = new WheelEvent('wheel', { deltaY: -200, bubbles: true, cancelable: true });
			wrapper.find(`${block}__stage`).element.dispatchEvent(event);
			return event.defaultPrevented;
		};
		expect(wheel()).toBe(true);
		await nextTick();
		expect(ratio(wrapper)).not.toBe('100%');
		await items(wrapper)[1].trigger('click');
		await flush();
		expect(wheel()).toBe(false);
	});

	const viewer = () => document.querySelector('.vc-file-viewer');
	const closeViewer = async () => {
		(document.querySelector('.vc-file-viewer__close') as HTMLElement).click();
		await flush();
	};

	it('全屏默认打开全屏查看器：定位到当前项，暂停正在播放的，关闭后停在最后看的那一项', async () => {
		const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
		wrapper = mountView({ data: [photo, 'https://cdn.test/movie.mp4', zip] });
		await items(wrapper)[1].trigger('click');
		await flush();
		pause.mockClear();
		await wrapper.find(`${block}__fullscreen`).trigger('click');
		await flush();
		expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();
		expect(pause).toHaveBeenCalled();
		expect(document.querySelector('.vc-file-viewer__counter')!.textContent).toBe('2 / 3');

		(document.querySelector('.vc-file-viewer__next') as HTMLElement).click();
		await nextTick();
		document.querySelector('.vc-file-viewer__stage')!.dispatchEvent(new Event('transitionend'));
		await flush();
		// 查看期间容器不跟着切换，避免重复加载
		expect(activeSlide(wrapper).attributes('data-index')).toBe('1');
		await closeViewer();
		expect(activeSlide(wrapper).attributes('data-index')).toBe('2');
		expect(wrapper.emitted('update:current')).toEqual([[1], [2]]);
		await vi.waitFor(() => expect(viewer()).toBeNull());
	});

	it('全屏查看器打开期间数据换了，关闭后不改当前项', async () => {
		wrapper = mountView({ data: [photo, zip] });
		await wrapper.find(`${block}__fullscreen`).trigger('click');
		await flush();
		(document.querySelector('.vc-file-viewer__next') as HTMLElement).click();
		await nextTick();
		document.querySelector('.vc-file-viewer__stage')!.dispatchEvent(new Event('transitionend'));
		await flush();
		await wrapper.setProps({ data: [banner, report] });
		await closeViewer();
		expect(wrapper.emitted('update:current')).toBeUndefined();
		await vi.waitFor(() => expect(viewer()).toBeNull());
	});

	it('fullscreen 为 false 时没有按钮；默认的全屏经过 enhancer', async () => {
		wrapper = mountView({ data: [photo], fullscreen: false });
		expect(wrapper.find(`${block}__fullscreen`).exists()).toBe(false);
		const enhancer = vi.fn(() => true);
		VcInstance.configure({ FilePreview: { enhancer } });
		await wrapper.setProps({ fullscreen: 'viewer' });
		await wrapper.find(`${block}__fullscreen`).trigger('click');
		expect(enhancer).toHaveBeenCalledWith(expect.objectContaining({ current: 0, mobile: false }));
		expect(viewer()).toBeNull();
	});

	it('fullscreen 为 native：原地切换、不重建节点；浏览器不支持时打开全屏查看器', async () => {
		wrapper = mountView({ data: [report], fullscreen: 'native' });
		await nextTick();
		const [frame] = frames(wrapper);
		const button = wrapper.find(`${block}__fullscreen`);
		expect(button.attributes('aria-label')).toBe('全屏');
		await button.trigger('click');
		await flush();
		expect(fullscreen.element).toBe(wrapper.element);
		expect(wrapper.find(`${block}__fullscreen`).attributes('aria-label')).toBe('退出全屏');
		await wrapper.find(`${block}__fullscreen`).trigger('click');
		await flush();
		expect(fullscreen.element).toBeNull();
		expect(frames(wrapper)).toEqual([frame]);
		wrapper.unmount();

		Utils.def(document, 'fullscreenEnabled', false);
		wrapper = mountView({ data: [report], fullscreen: 'native' });
		await wrapper.find(`${block}__fullscreen`).trigger('click');
		await flush();
		expect(fullscreen.element).toBeNull();
		expect(viewer()).not.toBeNull();
		await closeViewer();
		await vi.waitFor(() => expect(viewer()).toBeNull());
	});

	it('在 Modal 里全屏时，Esc 只退出全屏，再按才关闭 Modal', async () => {
		wrapper = mount(() => (
			<ModalView modelValue>
				<FilePreviewView data={[photo, banner]} fullscreen="native" />
			</ModalView>
		), { attachTo: document.body }) as any;
		await flush();
		(document.querySelector(`${block}__fullscreen`) as HTMLElement).click();
		await flush();
		expect(fullscreen.element).not.toBeNull();
		press('Escape');
		await flush();
		expect(fullscreen.element).toBeNull();
		const modal = wrapper.findComponent(ModalView).vm as any;
		expect(modal.isActive).toBe(true);
		press('Escape');
		await flush();
		expect(modal.isActive).toBe(false);
	});

	it('全局 renderSlide 可替换某一页，不经过 enhancer', async () => {
		const enhancer = vi.fn();
		const renderSlide = vi.fn(({ type, row }: any) => type === 'file' && h('i', { class: 'custom' }, row.name));
		VcInstance.configure({ FilePreview: { enhancer, renderSlide } });
		wrapper = mountView({ data: [photo, zip] });
		await items(wrapper)[1].trigger('click');
		await flush();
		expect(activeSlide(wrapper).find('.custom').text()).toBe('pack.zip');
		expect(renderSlide.mock.calls[0][0]).toMatchObject({ mobile: false, index: 0 });
		expect(enhancer).not.toHaveBeenCalled();
	});
});
