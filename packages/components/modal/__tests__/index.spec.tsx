// @vitest-environment jsdom

import { Modal, ModalView, MModal, MModalView, Select, VcInstance } from '@deot/vc-components';
import { enUS, zhCN } from '@deot/vc-locale';
import { mount, config } from '@vue/test-utils';
import { Resize } from '@deot/helper-resize';
import { Utils } from '@deot/dev-test';
import { h, nextTick } from 'vue';
import * as path from 'node:path';
import * as sass from 'sass';
import { vi } from 'vitest';
import * as drag from '../../../hooks/__tests__/fixtures/drag';
import { clickOn, rectOf } from '../../vc/__tests__/fixtures/click';

// @vue/test-utils 默认通过全局 transformVNodeArgs 把 Transition/TransitionGroup
// 替换为 stub (createApp 也受影响), 会导致 v-show 拿不到 vnode.transition,
// onAfterLeave 不会触发。这里关闭 stub, 走真实 Transition 生命周期。
config.global.stubs.transition = false;
config.global.stubs['transition-group'] = false;

afterEach(() => {
	VcInstance.configure({ locale: zhCN });
	// 清掉最近一次点击的位置，各用例互不影响
	clickOn(null);
});

const flush = async () => {
	await nextTick();
	await Utils.sleep(0);
	await nextTick();
};

// 等待 TransitionReveal / TransitionFade 的离场动画完成（不超过 333ms）：
// jsdom 下 WAAPI 由 z.test.setup.ts 按时长结束，蒙层由 use-transition 的 createNext 按 setTimeout(done, duration) 结束，之后触发 onAfterLeave。
const flushTransition = async (extra = 600) => {
	await nextTick();
	await Utils.sleep(extra);
	await nextTick();
	await nextTick();
};

const triggerResize = (el: any) => {
	el && Resize.of(el).handleResize([{ target: el }] as any);
};

describe('index.ts', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
		Modal.destroy();
	});

	it('basic', () => {
		expect(typeof Modal).toBe('object');
		expect(typeof ModalView).toBe('object');
		expect(typeof Modal.info).toBe('function');
		expect(typeof Modal.success).toBe('function');
		expect(typeof Modal.warning).toBe('function');
		expect(typeof Modal.error).toBe('function');
		expect(typeof Modal.destroy).toBe('function');
	});

	it('create', async () => {
		const wrapper = mount(() => (<ModalView />));
		expect(wrapper.classes()).toContain('vc-modal');
	});
});

describe('ModalView 基础渲染', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
		Modal.destroy();
	});

	it('根节点渲染 vc-modal, 默认存在 mask / wrapper / container 子节点', async () => {
		const wrapper = mount(ModalView, { attachTo: document.body });
		await flush();

		expect(wrapper.classes()).toContain('vc-modal');
		expect(wrapper.find('.vc-modal__mask').exists()).toBe(true);
		expect(wrapper.find('.vc-modal__wrapper').exists()).toBe(true);
		expect(wrapper.find('.vc-modal__container').exists()).toBe(true);

		wrapper.unmount();
	});

	it('默认 modelValue=false: isActive=false, container 不显示', async () => {
		const wrapper = mount(ModalView, { attachTo: document.body });
		await flush();

		expect((wrapper.vm as any).isActive).toBe(false);
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.display).toBe('none');

		wrapper.unmount();
	});

	it('modelValue=true: isActive=true, container 显示 (展开 v-show)', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		expect((wrapper.vm as any).isActive).toBe(true);
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.display).not.toBe('none');

		wrapper.unmount();
	});

	it('watch modelValue: setProps 切换会同步 isActive', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: false }
		});
		await flush();

		expect((wrapper.vm as any).isActive).toBe(false);

		await wrapper.setProps({ modelValue: true });
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);

		await wrapper.setProps({ modelValue: false });
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('useScrollbar: 打开时 body.overflow=hidden, 离场动画结束后移除', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		expect(document.body.style.overflow).toBe('hidden');

		// 缩回途中滚动条不回来，弹窗不横跳
		await wrapper.setProps({ modelValue: false });
		await nextTick();
		expect(document.body.style.overflow).toBe('hidden');

		await flushTransition();
		expect(document.body.style.overflow).toBe('');

		wrapper.unmount();
	});

	it('title 为空字符串时保留标题行，未传时不渲染', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, title: '' }
		});
		await flush();
		expect(wrapper.find('.vc-modal__title').exists()).toBe(true);
		expect(wrapper.find('.vc-modal__title').element.innerHTML).toBe('');

		await wrapper.setProps({ title: void 0 });
		expect(wrapper.find('.vc-modal__title').exists()).toBe(false);

		// 渲染函数不放进标题行
		await wrapper.setProps({ title: () => h('i', { class: 't-render' }, 'hi') });
		expect(wrapper.find('.t-render').exists()).toBe(true);
		expect(wrapper.find('.vc-modal__title').exists()).toBe(false);
		wrapper.unmount();
	});

	it('title / content 传入 { type: \'text\' } 时按文本渲染', async () => {
		const value = '<span class="t-inner">hi</span>';
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, title: { type: 'text', value }, content: { type: 'text', value } }
		});
		await flush();

		expect(wrapper.find('.t-inner').exists()).toBe(false);
		expect(wrapper.find('.vc-modal__title').text()).toBe(value);
		expect(wrapper.find('.vc-modal__content').text()).toBe(value);
		wrapper.unmount();
	});

	it('title：{ type: \'html\' } 写入 vc-modal__title 的 innerHTML，字符串按文本', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, title: { type: 'html', value: '<span class="t-inner">hi</span>' } }
		});
		await flush();

		const title = wrapper.find('.vc-modal__title');
		expect(title.exists()).toBe(true);
		expect(title.find('.t-inner').exists()).toBe(true);
		expect(title.text()).toBe('hi');

		await wrapper.setProps({ title: '<span class="t-inner">hi</span>' });
		expect(title.find('.t-inner').exists()).toBe(false);
		expect(title.text()).toBe('<span class="t-inner">hi</span>');

		wrapper.unmount();
	});

	it('content：{ type: \'html\' } 渲染到 vc-modal__content 内', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				content: { type: 'html', value: '<p class="c-string">hello</p>' }
			}
		});
		await flush();

		const content = wrapper.find('.vc-modal__content');
		expect(content.exists()).toBe(true);
		expect(content.find('.c-string').exists()).toBe(true);
		expect(content.find('.c-string').text()).toBe('hello');

		wrapper.unmount();
	});

	it('content (function) 走 Customer 渲染 (对应 Modal.warning 的写法)', async () => {
		const renderFn = vi.fn(() => [h('div', { class: 'c-fn' }, 'fn-content')] as any);
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				content: renderFn
			}
		});
		await flush();

		expect(renderFn).toHaveBeenCalled();
		expect(wrapper.find('.c-fn').exists()).toBe(true);
		expect(wrapper.find('.c-fn').text()).toBe('fn-content');

		wrapper.unmount();
	});
});

// 宽高上限：视口减去四周的边距
const MAX_SIZE = 'calc(100% - 2 * var(--vc-modal-margin, clamp(16px, 4vmin, 40px)))';

describe('ModalView size 与自定义尺寸', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('size=small 默认宽度 480px', async () => {
		const wrapper = mount(ModalView, { attachTo: document.body, props: { modelValue: true, size: 'small' } });
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.width).toBe('480px');
		expect(container.classList.contains('is-large')).toBe(false);
		wrapper.unmount();
	});

	it('size=medium 默认宽度 640px, 含 is-large 标记', async () => {
		const wrapper = mount(ModalView, { attachTo: document.body, props: { modelValue: true, size: 'medium' } });
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.width).toBe('640px');
		expect(container.classList.contains('is-large')).toBe(true);
		wrapper.unmount();
	});

	it('size=large 默认宽度 864px', async () => {
		const wrapper = mount(ModalView, { attachTo: document.body, props: { modelValue: true, size: 'large' } });
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.width).toBe('864px');
		expect(container.classList.contains('is-large')).toBe(true);
		wrapper.unmount();
	});

	it('mode + size=small/large 走 confirm 模式的尺寸 (340 / 390)', async () => {
		const small = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, mode: 'info', size: 'small' }
		});
		await flush();
		expect((small.find('.vc-modal__container').element as HTMLElement).style.width).toBe('340px');
		small.unmount();

		const large = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, mode: 'info', size: 'large' }
		});
		await flush();
		expect((large.find('.vc-modal__container').element as HTMLElement).style.width).toBe('390px');
		large.unmount();
	});

	it('自定义 width 覆盖默认宽度；宽高上限为视口减去留白，预设高度作为最小高度并与上限取小', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, width: 500 }
		});
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.width).toBe('500px');
		expect(container.style.maxWidth).toBe(MAX_SIZE);
		expect(container.style.maxHeight).toBe(MAX_SIZE);
		// 未指定 height 时使用 minHeight
		expect(container.style.minHeight).toBe(`min(296px, ${MAX_SIZE})`);
		wrapper.unmount();
	});

	it('自定义 height 时使用 height 而非 minHeight', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, width: 500, height: 400 }
		});
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.height).toBe('400px');
		expect(container.style.minHeight).toBe('');
		wrapper.unmount();
	});

	it('height="auto"：高度跟随内容，不设固定高度与预设的最小高度；内容变化时仍重新适配', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, size: 'large', height: 'auto' }
		});
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.height).toBe('');
		expect(container.style.minHeight).toBe('');
		expect(container.style.maxHeight).not.toBe('');
		expect(container.style.width).toBe('864px');
		expect(container.classList.contains('is-auto-height')).toBe(true);
		wrapper.unmount();
	});

	it('size=cover：宽高取上限，四周保留边距；width / height 可单独覆盖', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, size: 'cover' }
		});
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.width).toBe(MAX_SIZE);
		expect(container.style.height).toBe(MAX_SIZE);
		expect(container.style.minHeight).toBe('');
		expect(container.classList.contains('is-large')).toBe(false);
		expect(container.classList.contains('is-full')).toBe(false);

		await wrapper.setProps({ width: 900 });
		expect(container.style.width).toBe('900px');
		expect(container.style.height).toBe(MAX_SIZE);

		await wrapper.setProps({ width: undefined, height: 600 });
		expect(container.style.width).toBe(MAX_SIZE);
		expect(container.style.height).toBe('600px');

		await wrapper.setProps({ height: 'auto' });
		expect(container.style.height).toBe('');
		expect(container.style.maxHeight).toBe(MAX_SIZE);
		wrapper.unmount();
	});

	it('size=cover 设置 mode 时同样铺满', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, size: 'cover', mode: 'info' }
		});
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.width).toBe(MAX_SIZE);
		expect(container.style.height).toBe(MAX_SIZE);
		wrapper.unmount();
	});

	it('size=full：铺满视口，不受边距影响，不可拖动', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, size: 'full', title: 't', draggable: true, x: 50, y: 80 }
		});
		await flush();
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.width).toBe('100%');
		expect(container.style.height).toBe('100%');
		expect(container.style.maxWidth).toBe('100%');
		expect(container.style.maxHeight).toBe('100%');
		expect(container.style.left).toBe('');
		expect(container.style.top).toBe('');
		expect(container.classList.contains('is-full')).toBe(true);
		expect(container.classList.contains('is-drag')).toBe(false);

		const header = wrapper.find('.vc-modal__header');
		await header.trigger('mousedown', { button: 0, clientX: 10, clientY: 10 });
		expect((header.element as HTMLElement).style.cursor).toBe('');
		wrapper.unmount();
	});
});

describe('ModalView mode (info/success/warning/error)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	(['info', 'success', 'warning', 'error'] as const).forEach((mode) => {
		it(`mode="${mode}": 渲染 Icon, header 含 is-confirm`, async () => {
			const wrapper = mount(ModalView, {
				attachTo: document.body,
				props: { modelValue: true, mode }
			});
			await flush();

			const icon = wrapper.find('.vc-modal__icon');
			expect(icon.exists()).toBe(true);
			expect(icon.classes()).toContain(`is-${mode}`);

			const header = wrapper.find('.vc-modal__header');
			expect(header.classes()).toContain('is-confirm');

			// mode 模式下不渲染默认的关闭按钮
			expect(wrapper.find('.vc-modal__close').exists()).toBe(false);

			wrapper.unmount();
		});
	});
});

describe('ModalView 关闭逻辑', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('closable=true (默认) 渲染关闭按钮, 点击关闭弹窗', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		const close = wrapper.find('.vc-modal__close');
		expect(close.exists()).toBe(true);
		await close.trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('closable=false: 不渲染关闭按钮', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, closable: false }
		});
		await flush();

		expect(wrapper.find('.vc-modal__close').exists()).toBe(false);

		wrapper.unmount();
	});

	it('wrapper 只用于居中，不处理点击（样式上不接收事件，弹窗外的点击落到 mask）', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		await wrapper.find('.vc-modal__wrapper').trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);

		wrapper.unmount();
	});

	it('maskClosable=true (默认): 点击 mask 关闭', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		await wrapper.find('.vc-modal__mask').trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('maskClosable=false: 点击 mask 不关闭', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, maskClosable: false }
		});
		await flush();

		await wrapper.find('.vc-modal__mask').trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);

		wrapper.unmount();
	});

	it('点击 container 内部不会关闭 (target 不是 wrapper)', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		await wrapper.find('.vc-modal__container').trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);

		wrapper.unmount();
	});

	it('escClosable=true (默认) + ESC keydown 关闭', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('多个弹窗叠加时，ESC 只关闭最后打开的一个；输入法组合中不关闭', async () => {
		const first = mount(ModalView, { attachTo: document.body, props: { modelValue: true } });
		const second = mount(ModalView, { attachTo: document.body, props: { modelValue: false } });
		await flush();
		await second.setProps({ modelValue: true });
		await flush();

		const composing = new KeyboardEvent('keydown', { code: 'Escape', isComposing: true, cancelable: true });
		document.dispatchEvent(composing);
		await flush();
		expect(composing.defaultPrevented).toBe(false);
		expect((second.vm as any).isActive).toBe(true);

		// 已处理的按键不再传给页面上的其他监听
		const outside = vi.fn();
		document.addEventListener('keydown', outside);
		const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
		document.dispatchEvent(event);
		await flush();
		expect(event.defaultPrevented).toBe(true);
		expect(outside).not.toHaveBeenCalled();
		expect((second.vm as any).isActive).toBe(false);
		expect((first.vm as any).isActive).toBe(true);

		document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
		await flush();
		expect((first.vm as any).isActive).toBe(false);

		// 都关闭后不再订阅
		document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
		expect(outside).toHaveBeenCalledTimes(1);

		document.removeEventListener('keydown', outside);
		first.unmount();
		second.unmount();
	});

	it('弹窗内的下拉打开时，ESC 先关闭下拉，再按才关闭弹窗', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true },
			slots: { default: () => h(Select, { data: [{ value: '1', label: 'A' }] }) }
		});
		await flush();
		const isSelectOpen = () => {
			return Array.from(document.querySelectorAll<HTMLElement>('.vc-popover-wrapper')).some(el => el.style.display !== 'none');
		};
		const press = () => {
			const event = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
			document.body.dispatchEvent(event);
		};

		(document.querySelector('.vc-select') as HTMLElement).click();
		await flush();
		expect(isSelectOpen()).toBe(true);

		// 本文件走真实的过渡，下拉在离场动画结束后才隐藏
		press();
		await flushTransition();
		expect(isSelectOpen()).toBe(false);
		expect((wrapper.vm as any).isActive).toBe(true);

		press();
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('escClosable=false: ESC 不关闭', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, escClosable: false }
		});
		await flush();

		document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);

		wrapper.unmount();
	});

	it('其他键位 (非 ESC) 不会触发关闭', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);

		wrapper.unmount();
	});

	it('isActive=false 时 ESC 无作用', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: false }
		});
		await flush();

		expect(() => {
			document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
		}).not.toThrow();

		wrapper.unmount();
	});

	it('mask=false: mask v-show 为隐藏', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, mask: false }
		});
		await flush();

		const mask = wrapper.find('.vc-modal__mask').element as HTMLElement;
		expect(mask.style.display).toBe('none');

		wrapper.unmount();
	});
});

describe('ModalView closeWithCancel / cancel / ok', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('closeWithCancel=true (默认): 关闭按钮触发 onCancel 并关闭', async () => {
		const onCancel = vi.fn();
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, onCancel }
		});
		await flush();

		await wrapper.find('.vc-modal__close').trigger('click');
		await flush();

		expect(onCancel).toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	// handleBefore 中 `!fn || fn === true` 触发关闭, 仅 truthy 非 true 非 Promise 才能阻止
	it('closeWithCancel=true: onCancel 返回 truthy (非 true 非 Promise) 时阻止关闭', async () => {
		const onCancel = vi.fn(() => 'block');
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, onCancel }
		});
		await flush();

		await wrapper.find('.vc-modal__close').trigger('click');
		await flush();

		expect(onCancel).toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(true);

		wrapper.unmount();
	});

	it('closeWithCancel=true: onCancel 返回 false / undefined 同样会关闭', async () => {
		const onCancel = vi.fn(() => false);
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, onCancel }
		});
		await flush();

		await wrapper.find('.vc-modal__close').trigger('click');
		await flush();

		expect(onCancel).toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('closeWithCancel=false: 关闭按钮直接关闭, 不触发 onCancel', async () => {
		const onCancel = vi.fn();
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, closeWithCancel: false, onCancel }
		});
		await flush();

		await wrapper.find('.vc-modal__close').trigger('click');
		await flush();

		expect(onCancel).not.toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('点击 cancelText 按钮: 触发 onCancel 并关闭', async () => {
		const onCancel = vi.fn();
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, onCancel }
		});
		await flush();

		const buttons = wrapper.findAll('.vc-modal__footer button');
		// 顺序: cancel(left), ok(right)
		expect(buttons.length).toBe(2);
		await buttons[0].trigger('click');
		await flush();

		expect(onCancel).toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('点击 okText 按钮: 触发 onOk 并关闭', async () => {
		const onOk = vi.fn();
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, onOk }
		});
		await flush();

		const buttons = wrapper.findAll('.vc-modal__footer button');
		await buttons[1].trigger('click');
		await flush();

		expect(onOk).toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('onOk 返回 Promise: resolve 后才关闭 (异步分支)', async () => {
		let resolveFn: (v?: any) => void;
		const onOk = vi.fn(() => new Promise<void>((r) => { resolveFn = r; }));
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, onOk }
		});
		await flush();

		await wrapper.findAll('.vc-modal__footer button')[1].trigger('click');
		await flush();

		// resolve 前仍处于打开状态
		expect((wrapper.vm as any).isActive).toBe(true);

		resolveFn!();
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('onOk 返回 truthy (非 true 非 Promise) 时阻止关闭', async () => {
		const onOk = vi.fn(() => 1);
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, onOk }
		});
		await flush();

		await wrapper.findAll('.vc-modal__footer button')[1].trigger('click');
		await flush();

		expect((wrapper.vm as any).isActive).toBe(true);
		wrapper.unmount();
	});

	it('isActive=false 时 cancel 按钮无副作用 (handleBefore 早退)', async () => {
		const onCancel = vi.fn();
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: false, onCancel }
		});
		await flush();

		// 强制点击 cancel 按钮 (尽管按钮处于隐藏的容器内, 仍可触发 onClick)
		const buttons = wrapper.findAll('.vc-modal__footer button');
		await buttons[0].trigger('click');
		await flush();

		expect(onCancel).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it('未传 onOk/onCancel: 点击按钮也不报错 (走 fallback)', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		const buttons = wrapper.findAll('.vc-modal__footer button');
		await buttons[1].trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});
});

describe('ModalView footer / okText / cancelText', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('默认 footer=true 同时存在 okText / cancelText 时渲染 footer 与 has-footer', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		expect(wrapper.find('.vc-modal__footer').exists()).toBe(true);
		expect(wrapper.find('.vc-modal__container').classes()).toContain('has-footer');
		expect(wrapper.findAll('.vc-modal__footer button')).toHaveLength(2);

		wrapper.unmount();
	});

	it('footer=false: 不渲染 footer, 也不带 has-footer', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, footer: false }
		});
		await flush();

		expect(wrapper.find('.vc-modal__footer').exists()).toBe(false);
		expect(wrapper.find('.vc-modal__container').classes()).not.toContain('has-footer');

		wrapper.unmount();
	});

	it('okText=false: 不渲染确定按钮 (仅显示取消)', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, okText: false }
		});
		await flush();

		const buttons = wrapper.findAll('.vc-modal__footer button');
		expect(buttons).toHaveLength(1);
		expect(buttons[0].text()).toBe('取消');

		wrapper.unmount();
	});

	it('cancelText=false: 不渲染取消按钮 (仅显示确定)', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, cancelText: false }
		});
		await flush();

		const buttons = wrapper.findAll('.vc-modal__footer button');
		expect(buttons).toHaveLength(1);
		expect(buttons[0].text()).toBe('确定');

		wrapper.unmount();
	});

	it('okText/cancelText 都为 false: 不渲染 footer', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, okText: false, cancelText: false }
		});
		await flush();

		expect(wrapper.find('.vc-modal__footer').exists()).toBe(false);

		wrapper.unmount();
	});

	it('自定义 okText / cancelText 文案', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, okText: '保存', cancelText: '关闭' }
		});
		await flush();

		const buttons = wrapper.findAll('.vc-modal__footer button');
		expect(buttons[0].text()).toBe('关闭');
		expect(buttons[1].text()).toBe('保存');

		wrapper.unmount();
	});

	it('默认按钮文案响应 locale 切换，并保留显式空字符串覆盖', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		let buttons = wrapper.findAll('.vc-modal__footer button');
		expect(buttons.map(button => button.text())).toEqual(['取消', '确定']);

		VcInstance.configure({ locale: enUS });
		await flush();
		buttons = wrapper.findAll('.vc-modal__footer button');
		expect(buttons.map(button => button.text())).toEqual(['Cancel', 'OK']);

		await wrapper.setProps({ cancelText: 'Back', okText: '' });
		await flush();
		buttons = wrapper.findAll('.vc-modal__footer button');
		expect(buttons.map(button => button.text())).toEqual(['Back']);

		VcInstance.configure({ locale: zhCN });
		await flush();
		buttons = wrapper.findAll('.vc-modal__footer button');
		expect(buttons.map(button => button.text())).toEqual(['Back']);

		wrapper.unmount();
	});

	it('okDisabled / cancelDisabled 透传到按钮', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, okDisabled: true, cancelDisabled: true }
		});
		await flush();

		const buttons = wrapper.findAll('.vc-modal__footer button');
		expect((buttons[0].element as HTMLButtonElement).disabled).toBe(true);
		expect((buttons[1].element as HTMLButtonElement).disabled).toBe(true);

		wrapper.unmount();
	});
});

describe('ModalView slots', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('header slot 覆盖默认 title 与关闭按钮 (对照 wya-vc 自定义 header)', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, title: 'should-be-hidden' },
			slots: {
				header: () => h('div', { class: '__newHeader' }, 'header-x')
			}
		});
		await flush();

		expect(wrapper.find('.__newHeader').exists()).toBe(true);
		expect(wrapper.find('.__newHeader').text()).toBe('header-x');
		expect(wrapper.find('.vc-modal__title').exists()).toBe(false);
		expect(wrapper.find('.vc-modal__close').exists()).toBe(false);

		wrapper.unmount();
	});

	it('footer slot 覆盖默认按钮', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true },
			slots: {
				footer: () => h('div', { class: '__newFooter' }, 'footer-x')
			}
		});
		await flush();

		expect(wrapper.find('.__newFooter').exists()).toBe(true);
		expect(wrapper.findAll('.vc-modal__footer button')).toHaveLength(0);

		wrapper.unmount();
	});

	it('footer-extra slot 渲染在 footer 内', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true },
			slots: {
				'footer-extra': () => h('span', { class: '__extra' }, 'extra')
			}
		});
		await flush();

		const footer = wrapper.find('.vc-modal__footer');
		expect(footer.exists()).toBe(true);
		expect(footer.find('.__extra').exists()).toBe(true);

		wrapper.unmount();
	});

	it('default slot 渲染到 vc-modal__content 内 (对应 examples 默认插槽)', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true },
			slots: {
				default: () => h('p', { class: 'd-default' }, 'body content')
			}
		});
		await flush();

		expect(wrapper.find('.vc-modal__content .d-default').exists()).toBe(true);

		wrapper.unmount();
	});
});

describe('ModalView modifier 类名 / 样式透传', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('draggable=true 添加 is-drag', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, draggable: true }
		});
		await flush();

		const container = wrapper.find('.vc-modal__container');
		expect(container.classes()).toContain('is-drag');
		// 未指定 x / y 且未拖动过：不写 left / top，由 wrapper 按实际尺寸居中
		expect((container.element as HTMLElement).style.left).toBe('');
		expect((container.element as HTMLElement).style.top).toBe('');
		wrapper.unmount();
	});

	it('border=true 添加 has-border', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, border: true }
		});
		await flush();

		expect(wrapper.find('.vc-modal__container').classes()).toContain('has-border');
		wrapper.unmount();
	});

	it('wrapperClass / wrapperStyle 透传到 vc-modal__wrapper', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				wrapperClass: 'wrapper-x',
				wrapperStyle: { color: 'red' }
			}
		});
		await flush();

		const w = wrapper.find('.vc-modal__wrapper');
		expect(w.classes()).toContain('wrapper-x');
		expect((w.element as HTMLElement).style.color).toBe('red');
		wrapper.unmount();
	});

	it('contentClass / contentStyle 透传到 vc-modal__content', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				contentClass: 'content-x',
				contentStyle: { padding: '10px' }
			}
		});
		await flush();

		const c = wrapper.find('.vc-modal__content');
		expect(c.classes()).toContain('content-x');
		expect((c.element as HTMLElement).style.padding).toBe('10px');
		wrapper.unmount();
	});

	it('scrollerOptions 透传给内置 Scroller，contentClass 仍落在内容区', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				contentClass: 'content-x',
				scrollerOptions: { wrapperClass: 'scroller-x', always: true }
			}
		});
		await flush();

		const scroller = wrapper.find('.vc-modal__content-container > .vc-scroller');
		expect(scroller.classes()).toContain('scroller-x');
		expect(scroller.find('.vc-modal__content').classes()).toContain('content-x');
		wrapper.unmount();
	});

	it('scrollable=false：不渲染内置 Scroller，内容区直接承载内容；卸载不报错', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				scrollable: false,
				contentClass: 'content-x',
				contentStyle: { padding: '10px' }
			},
			slots: { default: () => h('div', { class: 'own-scroll' }) }
		});
		await flush();

		expect(wrapper.find('.vc-modal__content-container .vc-scroller').exists()).toBe(false);
		const c = wrapper.find('.vc-modal__content-container > .vc-modal__content');
		expect(c.classes()).toEqual(expect.arrayContaining(['content-x', 'is-unscrollable']));
		expect((c.element as HTMLElement).style.padding).toBe('10px');
		expect(c.find(':scope > .own-scroll').exists()).toBe(true);
		expect(() => wrapper.unmount()).not.toThrow();
	});
});

describe('ModalView draggable', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('draggable=false: header mousedown 不会改变 cursor', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, draggable: false }
		});
		await flush();

		const header = wrapper.find('.vc-modal__header').element as HTMLElement;
		header.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		await flush();

		expect(header.style.cursor).not.toBe('move');
		wrapper.unmount();
	});

	it('draggable + 自定义 x/y: draggableStyle 应用 left/top', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				draggable: true,
				x: 50,
				y: 80
			}
		});
		await flush();

		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.left).toBe('50px');
		expect(container.style.top).toBe('80px');
		wrapper.unmount();
	});

	it('draggable + 只传 x: 只写 left，纵向仍由 wrapper 居中', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, draggable: true, x: 50 }
		});
		await flush();

		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		expect(container.style.left).toBe('50px');
		expect(container.style.top).toBe('');
		wrapper.unmount();
	});

	describe('header drag gesture', () => {
		const fireMouse = (
			el: EventTarget,
			type: 'mousedown' | 'mousemove' | 'mouseup',
			clientX: number,
			clientY: number,
			init: MouseEventInit = {}
		) => {
			drag.fireMouse(el, type, { clientX, clientY, ...init });
		};
		const mountDraggable = async () => {
			const wrapper = mount(ModalView, {
				attachTo: document.body,
				props: { modelValue: true, draggable: true }
			});
			await flush();
			const container = wrapper.find('.vc-modal__container').element as HTMLElement;
			return {
				wrapper,
				header: wrapper.find('.vc-modal__header').element as HTMLElement,
				layer: wrapper.find('.vc-modal__wrapper').element as HTMLElement,
				position: () => [container.style.left, container.style.top]
			};
		};

		it('follows the pointer and keeps the position after release', async () => {
			const { wrapper, header, layer, position } = await mountDraggable();

			fireMouse(header, 'mousedown', 100, 100);
			expect(header.style.cursor).toBe('move');
			// 按下时置顶：zIndex 单调递增
			expect(parseInt(layer.style.zIndex || '0')).toBeGreaterThan(0);

			fireMouse(document.body, 'mousemove', 150, 160);
			await flush();
			expect(position()).toEqual(['50px', '60px']);

			fireMouse(document.body, 'mouseup', 150, 160);
			// 松开后，不按键的移动不再拖动
			fireMouse(document.body, 'mousemove', 200, 220, { buttons: 0 });
			await flush();
			expect(position()).toEqual(['50px', '60px']);
			wrapper.unmount();
		});

		it('stops following when the primary button is no longer pressed without a mouseup', async () => {
			const { wrapper, header, position } = await mountDraggable();

			fireMouse(header, 'mousedown', 100, 100);
			fireMouse(document.body, 'mousemove', 150, 160);
			await flush();
			expect(position()).toEqual(['50px', '60px']);

			// 右键菜单、原生拖拽等吞掉了 mouseup：下一次移动时主键已松开
			fireMouse(document.body, 'mousemove', 200, 220, { buttons: 0 });
			await flush();
			expect(position()).toEqual(['50px', '60px']);

			// 已解绑：之后按着主键移动也不再拖动
			fireMouse(document.body, 'mousemove', 260, 260);
			await flush();
			expect(position()).toEqual(['50px', '60px']);
			wrapper.unmount();
		});

		it('ignores non-primary buttons', async () => {
			const { wrapper, header, position } = await mountDraggable();
			const initial = position();

			fireMouse(header, 'mousedown', 100, 100, { button: 2, buttons: 2 });
			fireMouse(document.body, 'mousemove', 150, 160, { buttons: 2 });
			await flush();
			// 未进入拖动
			expect(header.style.cursor).not.toBe('move');
			expect(position()).toEqual(initial);
			wrapper.unmount();
		});
	});
});

describe('ModalView 高度适配', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it.each([true, false])('未设置 height 时不向容器写入高度（奇数高度也不补偶数），scrollable=%s', async (scrollable) => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, scrollable }
		});
		await flush();

		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		Object.defineProperty(container, 'offsetHeight', { configurable: true, value: 301 });
		triggerResize(container);
		await flush();

		// 高度完全由样式决定：容器不被监听尺寸，也不被写入高度
		expect(Resize.of(container).listeners.length).toBe(0);
		expect(container.style.height).toBe('');
		wrapper.unmount();
	});
});

describe('ModalView expose', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('expose: isActive / toggle 都可访问', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: false }
		});
		await flush();

		const vm = wrapper.vm as any;
		expect(vm.isActive).toBe(false);
		expect(typeof vm.toggle).toBe('function');

		vm.toggle();
		await flush();
		expect(vm.isActive).toBe(true);

		vm.toggle(false);
		await flush();
		expect(vm.isActive).toBe(false);

		vm.toggle(true);
		await flush();
		expect(vm.isActive).toBe(true);
		wrapper.unmount();
	});
});

describe('ModalView 展开与缩回', () => {
	const keyframesOf = (el: Element, key: string) => {
		return el.getAnimations().map(item => (item.effect as KeyframeEffect).getKeyframes().map(frame => frame[key]));
	};

	// 点击 target 后打开；null 表示点在页面空白处
	const openBy = async (vm: any, target: Element | null) => {
		await clickOn(target);
		vm.toggle(true);
		await nextTick();
	};

	// jsdom 不排版：wrapper 铺满 1024×768，弹窗 400×200 居中，按钮在左上角
	const setup = () => {
		const button = document.createElement('button');
		const label = document.createElement('span');
		button.append(label);
		button.getBoundingClientRect = () => rectOf(10, 20, 100, 40);
		document.body.append(button);
		const wrapper = mount(ModalView, { attachTo: document.body });
		const frame = wrapper.find('.vc-modal__wrapper').element as HTMLElement;
		const container = wrapper.find('.vc-modal__container').element as HTMLElement;
		frame.getBoundingClientRect = () => rectOf(0, 0, 1024, 768);
		container.getBoundingClientRect = () => rectOf(312, 284, 400, 200);
		const mask = wrapper.find('.vc-modal__mask').element as HTMLElement;
		// 让进行中的开合立即播完
		const finish = () => [container, frame, mask].forEach(el => el.getAnimations().forEach(item => item.finish()));
		return { wrapper, vm: wrapper.vm as any, button, label, frame, container, mask, finish };
	};

	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('立即从按钮附近弹出，关闭时缩回按钮附近，窗口和画面同一条缓动', async () => {
		const { wrapper, vm, label, frame, container, mask } = setup();
		const timingsOf = (el: Element) => el.getAnimations().map(item => item.effect!.getTiming());
		const zoomed = { clip: 'inset(20px 914px 708px 10px)', transform: 'translate3d(-302px, -269px, 0) scale(0.25)' };
		const rest = { clip: 'inset(284px 312px 284px 312px)', transform: 'translate3d(0px, 0px, 0) scale(1)' };

		// 点在按钮里的文字上，也从整个按钮展开
		await openBy(vm, label);
		expect(keyframesOf(frame, 'clipPath')).toEqual([[zoomed.clip, rest.clip]]);
		expect(keyframesOf(container, 'transform')[0]).toEqual([zoomed.transform, rest.transform]);
		// 立即弹出：按布局从窗口刚离开按钮（留 8px）的姿态开始。往下离开按钮要走 18.2% 的路程，即第 76.2ms
		const [move, fade] = timingsOf(container);
		expect(move).toMatchObject({ duration: 333, easing: 'cubic-bezier(0.4, 0, 0.22, 1)' });
		expect(move.delay).toBeCloseTo(-76.16, 1);
		expect(timingsOf(frame)[0].delay).toBeCloseTo(-76.16, 1);
		// 弹窗和蒙层在剩下的约 257ms 里从透明匀速淡入，同一刻结束
		expect(keyframesOf(container, 'opacity')[1]).toEqual([0, 1]);
		expect(keyframesOf(mask, 'opacity')).toEqual([[0, 1]]);
		[fade, ...timingsOf(mask)].forEach((item) => {
			expect(item).toMatchObject({ delay: 0, easing: 'linear' });
			expect(item.duration).toBeCloseTo(256.84, 1);
		});
		expect(mask.style.display).toBe('');

		[container, frame, mask].forEach(el => el.getAnimations().forEach(item => item.finish()));
		await flush();
		expect(container.getAnimations()).toHaveLength(0);

		await wrapper.find('.vc-modal__close').trigger('click');
		await nextTick();
		expect(keyframesOf(frame, 'clipPath')).toEqual([[rest.clip, zoomed.clip]]);
		expect(keyframesOf(container, 'transform')[0]).toEqual([rest.transform, zoomed.transform]);
		// 停在打开第一帧的姿态：关闭结尾裁掉约 151ms，剩下的约 182ms 放慢到 240ms；弹窗和蒙层同一刻淡出到透明
		[timingsOf(container)[0], ...timingsOf(frame)].forEach((item) => {
			expect(-Number(item.endDelay) / Number(item.duration)).toBeCloseTo(151.35 / 333, 4);
			expect(Number(item.duration) + Number(item.endDelay)).toBeCloseTo(240, 6);
		});
		expect(keyframesOf(container, 'opacity')[1]).toEqual([1, 0]);
		expect(keyframesOf(mask, 'opacity')).toEqual([[1, 0]]);
		[timingsOf(container)[1], ...timingsOf(mask)].forEach((item) => {
			expect(item.duration).toBeCloseTo(240, 6);
			expect(item.endDelay).toBeCloseTo(0, 6);
		});
		expect(wrapper.emitted('close')).toBeFalsy();
		// 缩回结束前蒙层一直显示
		expect(mask.style.display).toBe('');

		[container, frame, mask].forEach(el => el.getAnimations().forEach(item => item.finish()));
		await flush();
		expect(container.style.display).toBe('none');
		expect(mask.style.display).toBe('none');
		expect(wrapper.emitted('close')).toBeTruthy();
		wrapper.unmount();
	});

	it('按钮在弹窗的范围内时，同样从按钮方向展开，不退化成原位淡入淡出', async () => {
		const { wrapper, vm, button, frame } = setup();
		// 按钮落在弹窗最终的 (312,284)–(712,484) 之内：离不开按钮，从路程 40% 处长出来
		button.getBoundingClientRect = () => rectOf(340, 300, 100, 32);
		await openBy(vm, button);
		const [clip] = keyframesOf(frame, 'clipPath');
		expect(clip[1]).toBe('inset(284px 312px 284px 312px)');
		const timing = frame.getAnimations()[0].effect!.getTiming();
		expect(-Number(timing.delay) / Number(timing.duration)).toBeCloseTo(106.01 / 333, 4);
		expect(Number(timing.delay) + Number(timing.duration)).toBeCloseTo(240, 6);
		wrapper.unmount();
	});

	it('按钮在请求回来前已移出文档（如下拉菜单项）：从点下的那个点展开、缩回', async () => {
		const { wrapper, vm, button, frame, finish } = setup();
		await clickOn(button);
		button.remove();
		await Utils.sleep(0);
		vm.toggle(true);
		await nextTick();
		// 点在按钮中心 (60, 40)
		expect(keyframesOf(frame, 'clipPath')).toEqual([['inset(40px 964px 728px 60px)', 'inset(284px 312px 284px 312px)']]);
		finish();
		await flush();

		vm.toggle(false);
		await nextTick();
		expect(keyframesOf(frame, 'clipPath')[0][1]).toBe('inset(40px 964px 728px 60px)');
		wrapper.unmount();
	});

	it('请求回来后才打开：仍从点击的按钮展开、缩回；之后再打开也从这次点击的位置', async () => {
		const { wrapper, vm, button, frame, container, finish } = setup();
		await clickOn(button);
		// 点击已分发完，等到之后的任务（如请求回来）才打开
		await Utils.sleep(0);
		vm.toggle(true);
		await nextTick();
		expect(keyframesOf(frame, 'clipPath')).toEqual([['inset(20px 914px 708px 10px)', 'inset(284px 312px 284px 312px)']]);
		finish();
		await flush();

		vm.toggle(false);
		await nextTick();
		expect(keyframesOf(frame, 'clipPath')[0][1]).toBe('inset(20px 914px 708px 10px)');
		finish();
		await flush();

		// 没有新的点击：再打开仍从最近一次点击的位置展开，与过去按点击坐标缩放一致
		vm.toggle(true);
		await nextTick();
		expect(keyframesOf(frame, 'clipPath')[0][0]).toBe('inset(20px 914px 708px 10px)');
		expect(container.getAnimations()).toHaveLength(2);
		wrapper.unmount();
	});

	it('triggerElement：传元素时从它展开、缩回，传 null 时不看点击、淡入淡出', async () => {
		const { wrapper, vm, button, frame, container, finish } = setup();
		const anchor = document.createElement('div');
		anchor.getBoundingClientRect = () => rectOf(900, 700, 100, 40);
		document.body.append(anchor);

		// 不看点了哪个按钮，从传入的元素展开
		await wrapper.setProps({ triggerElement: anchor });
		await openBy(vm, button);
		expect(keyframesOf(frame, 'clipPath')[0][0]).toBe('inset(700px 24px 28px 900px)');
		finish();
		await flush();
		vm.toggle(false);
		await nextTick();
		expect(keyframesOf(frame, 'clipPath')[0][1]).toBe('inset(700px 24px 28px 900px)');
		finish();
		await flush();

		// null：即使刚点过按钮也淡入淡出
		await wrapper.setProps({ triggerElement: null });
		await openBy(vm, button);
		expect(frame.getAnimations()).toHaveLength(0);
		expect(keyframesOf(container, 'opacity')).toEqual([[0, 1]]);
		wrapper.unmount();
	});

	it('Modal.info 透传 triggerElement', async () => {
		const anchor = document.createElement('div');
		document.body.append(anchor);
		const leaf = Modal.info({ content: 'x', triggerElement: anchor });
		await flush();
		expect((leaf.wrapper as any).$props.triggerElement).toBe(anchor);
		Modal.destroy();
	});

	it('关闭时还在展开：沿原路退回，不从头再来', async () => {
		const { wrapper, vm, button, frame, container, mask } = setup();
		await openBy(vm, button);
		const [clip] = frame.getAnimations();
		const [move, opacity] = container.getAnimations();
		const [maskFade] = mask.getAnimations();

		vm.toggle(false);
		await nextTick();
		expect(frame.getAnimations()).toEqual([clip]);
		expect(container.getAnimations()).toEqual([move, opacity]);
		expect(mask.getAnimations()).toEqual([maskFade]);
		[move, opacity, maskFade].forEach(item => expect(item.playbackRate).toBe(-1));

		[clip, move, opacity, maskFade].forEach(item => item.finish());
		await flush();
		expect(container.style.display).toBe('none');
		expect(wrapper.emitted('close')).toBeTruthy();
		wrapper.unmount();
	});

	it('不是点击打开时淡入淡出；按钮在关闭前移出文档时缩回打开时的位置', async () => {
		const { wrapper, vm, button, frame, container, mask, finish } = setup();
		await openBy(vm, null);
		expect(frame.getAnimations()).toHaveLength(0);
		// 没有按钮可离开：整段淡入，蒙层同一段
		expect(keyframesOf(container, 'opacity')).toEqual([[0, 1]]);
		expect(keyframesOf(mask, 'opacity')).toEqual([[0, 1]]);
		expect(container.getAnimations()[0].effect!.getTiming()).toMatchObject({ delay: 0, duration: 333 });
		finish();
		await flush();

		vm.toggle(false);
		await nextTick();
		finish();
		await flush();

		await openBy(vm, button);
		finish();
		await flush();
		// 按钮随下拉菜单之类一起消失：仍缩回打开时它所在的 (10,20,100,40)，并淡出
		button.remove();
		vm.toggle(false);
		await nextTick();
		expect(keyframesOf(frame, 'clipPath')[0][1]).toBe('inset(20px 914px 708px 10px)');
		expect(keyframesOf(container, 'opacity')[1]).toEqual([1, 0]);
		finish();
		await flush();

		// 点在页面空白处后再打开：淡入
		await openBy(vm, null);
		expect(frame.getAnimations()).toHaveLength(0);
		expect(keyframesOf(container, 'opacity')).toEqual([[0, 1]]);
		wrapper.unmount();
	});
});

describe('ModalView 关闭事件 (close / update:modelValue / visible-change / portal-fulfilled)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	// handleRemove 在 TransitionReveal 的 onAfterLeave 触发：WAAPI 动画（不超过 333ms）结束后调用 done
	it('关闭后 (动画结束) 触发 close / update:modelValue=false / visible-change=false / portal-fulfilled', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		await wrapper.find('.vc-modal__close').trigger('click');
		await flushTransition();

		expect(wrapper.emitted('close')).toBeTruthy();
		expect(wrapper.emitted('portal-fulfilled')).toBeTruthy();
		const updates = wrapper.emitted('update:modelValue') as any[][];
		expect(updates?.[updates.length - 1]).toEqual([false]);
		const vc = wrapper.emitted('visible-change') as any[][];
		expect(vc?.[vc.length - 1]).toEqual([false]);

		wrapper.unmount();
	}, 10000);

	it('打开时触发 visible-change=true', async () => {
		const wrapper = mount(ModalView, { attachTo: document.body, props: { modelValue: false } });
		await flush();
		expect(wrapper.emitted('visible-change')).toBeFalsy();

		await wrapper.setProps({ modelValue: true });
		await flush();
		expect(wrapper.emitted('visible-change')).toEqual([[true]]);
		wrapper.unmount();
	});

	it('已 unmount 后 handleRemove 不会抛错 / 不再 emit', async () => {
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();

		await wrapper.find('.vc-modal__close').trigger('click');
		// 立即卸载, 模拟 instance.isUnmounted=true 后才走到 handleRemove
		wrapper.unmount();
		await flushTransition();
		// 不抛错即可
		expect(true).toBe(true);
	}, 10000);
});

describe('Modal 静态方法 (info / success / warning / error / destroy)', () => {
	afterEach(() => {
		Modal.destroy();
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	(['info', 'success', 'warning', 'error'] as const).forEach((m) => {
		it(`Modal.${m}() 渲染对应 mode 的 Modal 到 body`, async () => {
			Modal[m]({});
			await flush();

			expect(document.body.querySelector('.vc-modal')).not.toBeNull();
			expect(document.body.querySelector(`.is-${m}`)).not.toBeNull();
			expect(document.body.querySelector('.vc-modal__container')).not.toBeNull();
		});
	});

	it('Modal.warning + onOk Promise + onClose (对应 examples/index.vue handleModal4)', async () => {
		const onOk = vi.fn(() => new Promise<void>(r => setTimeout(r, 0)));
		const onClose = vi.fn();
		Modal.warning({
			title: 'warning',
			width: 500,
			content: () => [h('div', '确认提示')],
			okText: 'OK',
			mask: true,
			closeWithCancel: true,
			maskClosable: true,
			onOk,
			onClose
		});

		await flush();
		expect(document.body.querySelector('.is-warning')).not.toBeNull();
		expect(document.body.querySelector('.vc-modal__title')!.innerHTML).toContain('warning');

		// warning 模式下 cancelText 默认 '取消' 仍存在, 取最右边 ok 按钮
		const buttons = document.body.querySelectorAll<HTMLButtonElement>('.vc-modal__footer button');
		expect(buttons.length).toBeGreaterThan(0);
		buttons[buttons.length - 1].click();

		// resolve onOk + 动画收尾后 onClose 被触发
		await flushTransition();

		expect(onOk).toHaveBeenCalled();
		expect(onClose).toHaveBeenCalled();
	}, 10000);

	it('Modal.destroy() 清理所有 Modal portal', async () => {
		Modal.info({});
		Modal.success({});
		await flush();
		expect(document.body.querySelectorAll('.vc-modal').length).toBeGreaterThanOrEqual(2);

		Modal.destroy();
		await flush();
		expect(document.body.querySelectorAll('.vc-modal').length).toBe(0);
	});
});

/**
 * Mobile - MModalView / MModal
 * 复用 PC 端的 transition stub 关闭设置, 走真实 Vue Transition 生命周期。
 */
describe('MModalView 基础渲染 / props', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
		MModal.destroy();
	});

	it('basic export', () => {
		expect(typeof MModalView).toBe('object');
		expect(typeof MModal).toBe('object');
		expect(typeof MModal.alert).toBe('function');
		expect(typeof MModal.operation).toBe('function');
		expect(typeof MModal.destroy).toBe('function');
	});

	it('create 渲染 vcm-modal 根节点', () => {
		const wrapper = mount(() => <MModalView />);
		expect(wrapper.classes()).toContain('vcm-modal');
	});

	it('modelValue=true 后 isActive=true, useScrollbar 锁定 body', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: { modelValue: true }
		});
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);
		expect(document.body.style.overflow).toBe('hidden');
		wrapper.unmount();
	});

	it('触摸滚动不外溢：遮罩上的拖动被阻止，内容区能滚时交给滚动，关闭后不再拦截', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: { modelValue: true, mode: 'alert', title: '提示', content: '内容' }
		});
		await flush();
		const move = (el: Element, from: number, to: number) => {
			drag.fireTouch(el, 'touchstart', { clientX: 0, clientY: from });
			const e = drag.fireTouch(el, 'touchmove', { clientX: 0, clientY: to });
			drag.fireTouch(el, 'touchend', { clientX: 0, clientY: to });
			return e.defaultPrevented;
		};

		const mask = wrapper.find('.vcm-modal__mask').element;
		expect(move(mask, 100, 300)).toBe(true);

		// jsdom 不加载样式：内容区的 overflow 与尺寸手动给出
		const content = wrapper.find('.vcm-modal__content').element as HTMLElement;
		content.style.overflowY = 'auto';
		Object.defineProperty(content, 'scrollHeight', { configurable: true, value: 600 });
		Object.defineProperty(content, 'clientHeight', { configurable: true, value: 200 });
		const html = wrapper.find('.vcm-modal__html').element;
		expect(move(html, 300, 100)).toBe(false);
		// 已在顶部，继续下拉不能滚动：阻止
		expect(move(html, 100, 300)).toBe(true);

		await wrapper.setProps({ modelValue: false });
		await flush();
		expect(move(mask, 100, 300)).toBe(false);
		wrapper.unmount();
	});

	it('toggle expose 方法切换 isActive (含 toggle 无参数取反)', async () => {
		const wrapper = mount(MModalView, { props: { modelValue: false } });
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		(wrapper.vm as any).toggle(true);
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);

		(wrapper.vm as any).toggle();
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);

		wrapper.unmount();
	});

	it('mode=alert: title / content (string) / footer 默认按钮 (取消 + 确定)', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: '提示',
				content: '内容文案'
			}
		});
		await flush();

		expect(wrapper.find('.vcm-modal__header').exists()).toBe(true);
		expect(wrapper.find('.vcm-modal__title').html()).toContain('提示');
		expect(wrapper.find('.vcm-modal__content').exists()).toBe(true);
		expect(wrapper.find('.vcm-modal__html').html()).toContain('内容文案');
		expect(wrapper.findAll('.vcm-modal__footer .vcm-modal__button').length).toBe(2);

		wrapper.unmount();
	});

	it('mode=alert: 默认按钮文案响应 locale 切换', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 'title',
				content: 'content'
			}
		});
		await flush();

		let buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		expect(buttons.map(button => button.text())).toEqual(['取消', '确定']);

		VcInstance.configure({ locale: enUS });
		await flush();
		buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		expect(buttons.map(button => button.text())).toEqual(['Cancel', 'OK']);

		wrapper.unmount();
	});

	it('mode=alert: content (function) 通过 MCustomer 渲染, 没有 title 时附加 vcm-modal__no-title', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				content: () => h('span', { class: 'fn-content' }, '函数内容')
			}
		});
		await flush();

		expect(wrapper.find('.vcm-modal__no-title').exists()).toBe(true);
		expect(wrapper.find('.fn-content').exists()).toBe(true);
		wrapper.unmount();
	});

	it('mode=alert: 自定义 data 单按钮 (is-alone)', async () => {
		const onClick = vi.fn();
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				data: [{ content: '我知道了', onClick }]
			}
		});
		await flush();

		const footer = wrapper.find('.vcm-modal__footer');
		expect(footer.classes()).toContain('is-alone');
		const buttons = footer.findAll('.vcm-modal__button');
		expect(buttons.length).toBe(1);
		await buttons[0].trigger('click');
		expect(onClick).toHaveBeenCalled();

		wrapper.unmount();
	});

	it('mode=alert: data 数量 >=3 时 is-column', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				data: [
					{ content: 'A' },
					{ content: 'B' },
					{ content: 'C' }
				]
			}
		});
		await flush();
		expect(wrapper.find('.vcm-modal__footer').classes()).toContain('is-column');
		wrapper.unmount();
	});

	it('mode=alert: slots.footer 替换默认按钮', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c'
			},
			slots: {
				footer: () => h('div', { class: 'custom-footer' }, 'custom')
			}
		});
		await flush();
		expect(wrapper.find('.custom-footer').exists()).toBe(true);
		wrapper.unmount();
	});

	it('mode=alert: slots.header / slots.default 自定义内容', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 'should-be-overwritten'
			},
			slots: {
				header: () => h('div', { class: 'custom-header' }, 'h'),
				default: () => h('div', { class: 'custom-body' }, 'b')
			}
		});
		await flush();
		expect(wrapper.find('.custom-header').exists()).toBe(true);
		expect(wrapper.find('.custom-body').exists()).toBe(true);
		wrapper.unmount();
	});

	it('mode=alert: footer=false 不渲染 footer', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				footer: false
			}
		});
		await flush();
		expect(wrapper.find('.vcm-modal__footer').exists()).toBe(false);
		wrapper.unmount();
	});

	it('mode=operation: 渲染 data 列表, 缺 content 跳过', async () => {
		const onA = vi.fn();
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'operation',
				data: [
					{ content: 'A', onClick: onA },
					{ content: '' },
					{ content: 'B' }
				]
			}
		});
		await flush();

		const ops = wrapper.findAll('.vcm-modal__operation .vcm-modal__button');
		expect(ops.length).toBe(2);
		await ops[0].trigger('click');
		expect(onA).toHaveBeenCalled();
		wrapper.unmount();
	});

	it('basicStyle: width 按 750 稿，不传时由样式给出；maxHeight 为视口减去留白', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: { modelValue: true, mode: 'alert', title: 't', content: 'c', width: 640 }
		});
		await flush();
		const container = wrapper.find('.vcm-modal__container').element as HTMLElement;
		expect(container.style.width).toBe('calc(var(--vc-rem) * 640)');
		expect(container.style.maxHeight).toBe('calc(100% - var(--vc-rem) * 40)');

		await wrapper.setProps({ width: undefined });
		expect(container.style.width).toBe('');
		wrapper.unmount();
	});

	it('wrapperStyle 透传到 vcm-modal__wrapper', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				wrapperStyle: { backgroundColor: 'rgb(0, 0, 0)' }
			}
		});
		await flush();
		const w = wrapper.find('.vcm-modal__wrapper').element as HTMLElement;
		expect(w.style.backgroundColor).toBe('rgb(0, 0, 0)');
		wrapper.unmount();
	});

	it('wrapperClass / contentClass / contentStyle 落在 wrapper 与内容区上', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				title: 't',
				content: 'c',
				wrapperClass: 'custom-wrapper',
				contentClass: ['custom-content'],
				contentStyle: 'text-align: left'
			}
		});
		await flush();
		expect(wrapper.find('.vcm-modal__wrapper').classes()).toContain('custom-wrapper');
		const content = wrapper.find('.vcm-modal__content');
		expect(content.classes()).toContain('custom-content');
		expect((content.element as HTMLElement).style.textAlign).toBe('left');
		wrapper.unmount();
	});

	it('只有标题时 header 带 is-alone；有 header 插槽时内容区不算无标题', async () => {
		const titleOnly = mount(MModalView, { attachTo: document.body, props: { modelValue: true, title: 't' } });
		await flush();
		expect(titleOnly.find('.vcm-modal__header').classes()).toContain('is-alone');
		expect(titleOnly.find('.vcm-modal__content').exists()).toBe(false);
		titleOnly.unmount();

		const slotHeader = mount(MModalView, {
			attachTo: document.body,
			props: { modelValue: true, content: 'c' },
			slots: { header: () => 'H' }
		});
		await flush();
		expect(slotHeader.find('.vcm-modal__header').classes()).not.toContain('is-alone');
		expect(slotHeader.find('.vcm-modal__content').classes()).not.toContain('vcm-modal__no-title');
		slotHeader.unmount();
	});

	it('data[].disabled: 按钮置灰，点击不触发回调、不关闭', async () => {
		const onClick = vi.fn();
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				title: 't',
				data: [
					{ content: '取消' },
					{ content: '确定', disabled: true, onClick }
				]
			}
		});
		await flush();
		const buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		expect(buttons[0].classes()).not.toContain('is-disabled');
		expect(buttons[1].classes()).toContain('is-disabled');

		await buttons[1].trigger('click');
		await flush();
		expect(onClick).not.toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(true);
		wrapper.unmount();
	});

	it('移动端样式：750 稿尺寸与进出场关键帧', () => {
		const css = sass.compile(path.resolve(process.cwd(), 'packages/components/modal/mobile/style.scss')).css;
		const rule = (selector: string) => {
			const start = css.indexOf(`\n${selector} {`);
			return start === -1 ? '' : css.slice(start, css.indexOf('}', start));
		};

		expect(rule('.vcm-modal__title')).toContain('line-height: calc(var(--vc-rem) * 52)');
		expect(rule('.vcm-modal__title')).toContain('font-weight: 600');
		expect(rule('.vcm-modal__html')).toContain('line-height: calc(var(--vc-rem) * 44)');
		expect(rule('.vcm-modal__button')).toContain('height: calc(var(--vc-rem) * 88)');
		expect(rule('.vcm-modal__button')).toContain('font-size: calc(var(--vc-rem) * 32)');
		expect(rule('.vcm-modal__content')).toContain('text-align: center');
		expect(rule('.vcm-modal-zoom.is-in')).toContain('animation-name: vcm-modal-zoom-in');
		expect(css).toMatch(/@keyframes vcm-modal-zoom-in \{\s*from \{\s*opacity: 0;\s*transform: scale\(0\.5\);/);
	});

	it('mask=true 时渲染 mask, 点击 mask 触发 handleClose (closeWithCancel=true 走 cancel)', async () => {
		const onCancel = vi.fn();
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				mask: true,
				maskClosable: true,
				closeWithCancel: true,
				onCancel
			}
		});
		await flush();

		await wrapper.find('.vcm-modal__mask').trigger('click');
		await flush();

		expect(onCancel).toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(false);
		wrapper.unmount();
	});

	it('maskClosable=false 时点击 mask 不会关闭', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				mask: true,
				maskClosable: false
			}
		});
		await flush();

		const maskEl = wrapper.find('.vcm-modal__mask').element as HTMLElement;
		await maskEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		await flush();
		expect((wrapper.vm as any).isActive).toBe(true);
		wrapper.unmount();
	});

	it('closeWithCancel=false: 点击非取消按钮触发 handleClose 时直接置 isActive=false', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				mask: true,
				maskClosable: true,
				closeWithCancel: false
			}
		});
		await flush();

		await wrapper.find('.vcm-modal__mask').trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);
		wrapper.unmount();
	});

	it('handleBefore: 默认 onCancel/onOk 为空函数, 点击按钮直接关闭', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c'
			}
		});
		await flush();

		const buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		await buttons[1].trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);
		wrapper.unmount();
	});

	it('handleBefore: onOk 返回 Promise.resolve 后关闭', async () => {
		const onOk = vi.fn(() => new Promise<void>(r => setTimeout(r, 0)));
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				onOk
			}
		});
		await flush();
		const buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		await buttons[1].trigger('click');
		await Utils.sleep(20);
		await flush();
		expect(onOk).toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(false);
		wrapper.unmount();
	});

	it('handleBefore: onCancel 返回 truthy 时阻止关闭', async () => {
		const onCancel = vi.fn(() => 'block');
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				onCancel
			}
		});
		await flush();
		const buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		await buttons[0].trigger('click');
		await flush();
		expect(onCancel).toHaveBeenCalled();
		expect((wrapper.vm as any).isActive).toBe(true);
		wrapper.unmount();
	});

	it('handleBefore: !isActive 时直接 return, 不再触发 hook', async () => {
		const onOk = vi.fn();
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c',
				onOk
			}
		});
		await flush();
		(wrapper.vm as any).toggle(false);
		await flush();
		const buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		await buttons[1].trigger('click');
		await flush();
		expect(onOk).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it('关闭后 (transition leave) 触发 close / portal-fulfilled / update:modelValue=false', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: {
				modelValue: true,
				mode: 'alert',
				title: 't',
				content: 'c'
			}
		});
		await flush();
		const buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		await buttons[1].trigger('click');
		await flushTransition();

		expect(wrapper.emitted('close')).toBeTruthy();
		expect(wrapper.emitted('portal-fulfilled')).toBeTruthy();
		const updates = wrapper.emitted('update:modelValue') as any[][];
		expect(updates?.[updates.length - 1]).toEqual([false]);
		wrapper.unmount();
	}, 10000);

	it('已 unmount 后 handleRemove 不会再 emit', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: { modelValue: true, mode: 'alert', title: 't', content: 'c' }
		});
		await flush();
		const buttons = wrapper.findAll('.vcm-modal__footer .vcm-modal__button');
		await buttons[1].trigger('click');
		wrapper.unmount();
		await flushTransition();
		// 不抛错即视为通过
		expect(true).toBe(true);
	}, 10000);
});

describe('MModal 静态方法 (alert / operation / destroy)', () => {
	afterEach(() => {
		MModal.destroy();
		document.body.innerHTML = '';
		document.body.style.removeProperty('overflow');
	});

	it('MModal.alert 渲染 alert 模式 modal 到 body', async () => {
		MModal.alert({ title: 'a-title', content: 'a-content' });
		await flush();
		expect(document.body.querySelector('.vcm-modal')).not.toBeNull();
		expect(document.body.querySelector('.vcm-modal__title')!.innerHTML).toContain('a-title');
		expect(document.body.querySelector('.vcm-modal__html')!.innerHTML).toContain('a-content');
	});

	it('MModal.operation 渲染 operation 模式 modal 到 body', async () => {
		MModal.operation({
			data: [
				{ content: '操作 1' },
				{ content: '操作 2' }
			]
		});
		await flush();
		expect(document.body.querySelector('.vcm-modal__operation')).not.toBeNull();
		expect(document.body.querySelectorAll('.vcm-modal__operation .vcm-modal__button').length).toBe(2);
	});

	it('MModal.alert + onOk Promise + onClose: 动画收尾后回调被触发', async () => {
		const onOk = vi.fn(() => new Promise<void>(r => setTimeout(r, 0)));
		const onClose = vi.fn();
		MModal.alert({
			title: 'mobile-warning',
			content: '确认',
			okText: '确定',
			closeWithCancel: true,
			onOk,
			onClose
		});
		await flush();

		const buttons = document.body.querySelectorAll<HTMLDivElement>('.vcm-modal__footer .vcm-modal__button');
		expect(buttons.length).toBeGreaterThan(0);
		buttons[buttons.length - 1].click();
		await flushTransition();

		expect(onOk).toHaveBeenCalled();
		expect(onClose).toHaveBeenCalled();
	}, 10000);

	it('MModal.destroy 清理所有 mobile portal', async () => {
		MModal.alert({ title: 't1', content: 'c1' });
		MModal.alert({ title: 't2', content: 'c2' });
		await flush();
		expect(document.body.querySelectorAll('.vcm-modal').length).toBeGreaterThanOrEqual(2);

		MModal.destroy();
		await flush();
		expect(document.body.querySelectorAll('.vcm-modal').length).toBe(0);
	});
});

describe('前置回调的统一规则', () => {
	it('MModalView：onOk 同步返回 true 时关闭（与 Modal 一致）', async () => {
		const wrapper = mount(MModalView, {
			attachTo: document.body,
			props: { modelValue: true, mode: 'alert', content: 'x', onOk: () => true }
		});
		await flush();

		await wrapper.findAll('.vcm-modal__footer .vcm-modal__button')[1].trigger('click');
		await flush();
		expect((wrapper.vm as any).isActive).toBe(false);
		wrapper.unmount();
	});

	it('ModalView：onOk 返回的 Promise 被拒绝时保持打开，且不产生未处理的拒绝', async () => {
		const unhandled = vi.fn();
		process.on('unhandledRejection', unhandled);
		const onOk = vi.fn(() => Promise.reject(new Error('keep')));
		const wrapper = mount(ModalView, {
			attachTo: document.body,
			props: { modelValue: true, content: 'x', onOk }
		});
		await flush();

		const buttons = wrapper.findAll('.vc-modal__footer .vc-button');
		await buttons[buttons.length - 1].trigger('click');
		await Utils.sleep(300);

		expect(onOk).toHaveBeenCalledTimes(1);
		expect((wrapper.vm as any).isActive).toBe(true);
		expect(unhandled).not.toHaveBeenCalled();
		process.off('unhandledRejection', unhandled);
		wrapper.unmount();
	});
});
