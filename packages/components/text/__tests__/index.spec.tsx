// @vitest-environment jsdom

import { vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const mocks = vi.hoisted(() => ({
	getFitIndex: vi.fn(() => -1)
}));

vi.mock('../utils', () => mocks);
vi.mock('../utils.ts', () => mocks);
vi.mock('./utils', () => mocks);
vi.mock('./utils.ts', () => mocks);

import { Text, Popover, Portal } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { Resize } from '@deot/helper-resize';
import { Utils } from '@deot/dev-test';
import { defineComponent, nextTick, ref } from 'vue';
import { Measuring } from '../../measuring';

const textStyle = readFileSync(resolve('packages/components/text/style.scss'), 'utf8');

const mockedGetFitIndex = mocks.getFitIndex;

const flush = async () => {
	await nextTick();
	await Utils.sleep(0);
	await nextTick();
};

const triggerResize = (el: any) => {
	el && Resize.of(el).handleResize([{ target: el }] as any);
};

describe('index.ts', () => {
	beforeEach(() => {
		mockedGetFitIndex.mockReset();
		mockedGetFitIndex.mockReturnValue(-1);
	});

	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('basic', () => {
		expect(typeof Text).toBe('object');
	});

	it('create', async () => {
		const wrapper = mount(() => (<Text />));

		expect(wrapper.classes()).toContain('vc-text');
		expect(wrapper.element.tagName.toLowerCase()).toBe('div');
	});

	it('tag prop renders custom tag', async () => {
		const wrapper = mount(() => (<Text tag="span" value="hello" line={0} resize={true} />));
		expect(wrapper.element.tagName.toLowerCase()).toBe('span');
		expect(wrapper.classes()).toContain('vc-text');
	});

	it('使用 inline-block 以保留父级 text-align 的文本布局语义', () => {
		expect(textStyle).toMatch(/display:\s*inline-block/);
	});

	it('不在基础样式中强制禁止 flex 收缩', () => {
		expect(textStyle).not.toMatch(/flex-shrink/);
	});

	it.each([
		[void 0, ''],
		[true, '1'],
		[false, '0']
	])('shrink=%s 映射为 flex-shrink=%s', (shrink, expected) => {
		const wrapper = mount(() => (<Text shrink={shrink} />));

		expect((wrapper.element as HTMLElement).style.flexShrink).toBe(expected);
		wrapper.unmount();
	});
});

describe('Text 渲染分支 (line=0 / line>0)', () => {
	beforeEach(() => {
		mockedGetFitIndex.mockReset();
		mockedGetFitIndex.mockReturnValue(-1);
	});

	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it.each([
		'https://github.com?v=123123',
		' https://github.com?v=123123',
		'   https://github.com?v=123123',
		'short'
	])('首次测量前用隐藏全文参与布局: %s', async (value) => {
		const wrapper = mount(() => (
			<Text value={value} line={1} resize={true} ellipsis="..." />
		), { attachTo: document.body });

		expect(wrapper.element.textContent).toBe(value);
		expect(wrapper.attributes('style') || '').toContain('visibility: hidden');

		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.element.textContent).toBe(value);
		expect(wrapper.attributes('style') || '').not.toContain('visibility: hidden');

		wrapper.unmount();
	});

	it('前导空格首次测量完成后正常截断，且测量前不调用 renderRow', async () => {
		const value = ' https://github.com?v=123123';
		const renderRow = vi.fn((attrs: any) => attrs.value);
		mockedGetFitIndex.mockReturnValue(4);
		const wrapper = mount(() => (
			<Text value={value} line={1} resize={true} renderRow={renderRow as any} />
		), { attachTo: document.body });

		expect(wrapper.element.textContent).toBe(value);
		expect(wrapper.attributes('style') || '').toContain('visibility: hidden');
		expect(renderRow).not.toHaveBeenCalled();

		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.element.textContent).toBe(`${value.slice(0, 4)}…`);
		expect(wrapper.attributes('style') || '').not.toContain('visibility: hidden');
		expect(renderRow).toHaveBeenCalledTimes(1);

		wrapper.unmount();
	});

	it('line=0: 渲染完整 value, cursor=unset, clip 事件参数为 -1', async () => {
		const onClip = vi.fn();
		const wrapper = mount(() => (
			<Text value="hello world" line={0} resize={true} onClip={onClip} />
		), { attachTo: document.body });

		// MockResizeObserver 不会自动 fire，需要手动触发首次回调
		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.text()).toBe('hello world');
		expect(wrapper.attributes('style') || '').toContain('cursor: unset');
		expect(onClip).toHaveBeenCalledWith(-1);
		expect(mockedGetFitIndex).not.toHaveBeenCalled();

		wrapper.unmount();
	});

	it('line>0 且需要截断: 输出 value.slice(0, N)+ellipsis, cursor=pointer, clip=N', async () => {
		mockedGetFitIndex.mockReturnValue(3);
		const onClip = vi.fn();

		const wrapper = mount(() => (
			<Text value="abcdefghij" line={2} resize={true} onClip={onClip} />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.text()).toBe('abc…');
		expect(wrapper.attributes('style') || '').toContain('cursor: pointer');
		expect(onClip).toHaveBeenCalledWith(3);

		wrapper.unmount();
	});

	it('line>0 但内容未超出: getFitIndex 返回 -1, 渲染完整 value, cursor=unset', async () => {
		mockedGetFitIndex.mockReturnValue(-1);
		const wrapper = mount(() => (
			<Text value="short" line={3} resize={true} ellipsis="..." />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.text()).toBe('short');
		expect(wrapper.attributes('style') || '').toContain('cursor: unset');

		wrapper.unmount();
	});

	it('自定义 ellipsis 生效 (README 第二个 demo 的用法)', async () => {
		mockedGetFitIndex.mockReturnValue(2);
		const wrapper = mount(() => (
			<Text value="abcdefghij" line={2} resize={true} ellipsis="我是自定义结尾" />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.text()).toBe('ab我是自定义结尾');

		wrapper.unmount();
	});

	it('renderRow 自定义渲染 (接收 value/index 等 attrs)', async () => {
		mockedGetFitIndex.mockReturnValue(3);
		const renderRow = vi.fn((attrs: any) => (
			<span class="rr">{`[${attrs.index}]${attrs.value}`}</span>
		));

		const wrapper = mount(() => (
			<Text value="hello" line={1} resize={true} renderRow={renderRow as any} />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		const rr = wrapper.find('.rr');
		expect(rr.exists()).toBe(true);
		expect(rr.text()).toBe('[3]hel…');
		expect(renderRow).toHaveBeenCalled();
		// 参数只有 value / index，不会作为属性落到根节点上
		expect(Object.keys(renderRow.mock.calls[0][0]).sort()).toEqual(['index', 'value']);
		expect(rr.attributes()).toEqual({ class: 'rr' });

		// 移入只改变光标样式：内容不变时 renderRow 不重新执行
		const count = renderRow.mock.calls.length;
		vi.spyOn(Popover, 'open').mockReturnValue({ destroy: vi.fn() } as any);
		await wrapper.trigger('mouseenter');
		await flush();
		expect(renderRow).toHaveBeenCalledTimes(count);

		wrapper.unmount();
	});

	it('indent / line / value / ellipsis / slice / el 透传给 getFitIndex', async () => {
		mockedGetFitIndex.mockReturnValue(-1);
		const wrapper = mount(() => (
			<Text value="abc" line={2} indent={42} ellipsis="…" slice={-3} resize={true} />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		expect(mockedGetFitIndex).toHaveBeenCalled();
		const calls = mockedGetFitIndex.mock.calls as any[];
		const arg = calls[calls.length - 1][0];
		expect(arg.indent).toBe(42);
		expect(arg.line).toBe(2);
		expect(arg.value).toBe('abc');
		expect(arg.ellipsis).toBe('…');
		expect(arg.slice).toBe(-3);
		expect(arg.el).toBe(wrapper.element);

		wrapper.unmount();
	});

	it('slice=-5 渲染串: prefix + ellipsis + value.slice(-5)', async () => {
		mockedGetFitIndex.mockReturnValue(3);
		const wrapper = mount(() => (
			<Text value="abcdefghijklmnop" line={2} resize={true} slice={-5} />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		// 'abc' + '…' + 'lmnop'
		expect(wrapper.text()).toBe('abc…lmnop');
		expect(wrapper.attributes('style') || '').toContain('cursor: pointer');

		wrapper.unmount();
	});

	it('slice=0 + endIndex=0 (边界保护): 渲染 ellipsis + 整串', async () => {
		mockedGetFitIndex.mockReturnValue(0);
		const wrapper = mount(() => (
			<Text value="abcdefghij" line={2} resize={true} slice={0} />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		// '' + '…' + 'abcdefghij'
		expect(wrapper.text()).toBe('…abcdefghij');
		// hasSlice + endIndex===0 也算 truncated, cursor=pointer
		expect(wrapper.attributes('style') || '').toContain('cursor: pointer');

		wrapper.unmount();
	});

	it('slice 未传 + endIndex=0: 不截断 (保持旧行为, 渲染完整 value)', async () => {
		mockedGetFitIndex.mockReturnValue(0);
		const wrapper = mount(() => (
			<Text value="abcdefghij" line={2} resize={true} ellipsis="..." />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.text()).toBe('abcdefghij');
		expect(wrapper.attributes('style') || '').toContain('cursor: unset');

		wrapper.unmount();
	});
});

describe('Text 响应式 watch', () => {
	beforeEach(() => {
		mockedGetFitIndex.mockReset();
		mockedGetFitIndex.mockReturnValue(-1);
	});

	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('value/line/indent/slice/ellipsis 变化均会重新计算 (走 watch)', async () => {
		mockedGetFitIndex.mockReturnValue(2);

		const value = ref('hello');
		const line = ref(2);
		const indent = ref(0);
		const slice = ref<number | undefined>(undefined);
		const ellipsis = ref('...');
		const onClip = vi.fn();

		const wrapper = mount(defineComponent({
			setup() {
				return () => (
					<Text
						value={value.value}
						line={line.value}
						indent={indent.value}
						slice={slice.value}
						ellipsis={ellipsis.value}
						resize={true}
						onClip={onClip}
					/>
				);
			}
		}), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		const before = mockedGetFitIndex.mock.calls.length;

		value.value = 'world!';
		await flush();
		expect(mockedGetFitIndex.mock.calls.length).toBeGreaterThan(before);

		const before2 = mockedGetFitIndex.mock.calls.length;
		line.value = 3;
		await flush();
		expect(mockedGetFitIndex.mock.calls.length).toBeGreaterThan(before2);

		const before3 = mockedGetFitIndex.mock.calls.length;
		indent.value = 5;
		await flush();
		expect(mockedGetFitIndex.mock.calls.length).toBeGreaterThan(before3);

		const before4 = mockedGetFitIndex.mock.calls.length;
		slice.value = -2;
		await flush();
		expect(mockedGetFitIndex.mock.calls.length).toBeGreaterThan(before4);

		const before5 = mockedGetFitIndex.mock.calls.length;
		ellipsis.value = '…';
		await flush();
		expect(mockedGetFitIndex.mock.calls.length).toBeGreaterThan(before5);

		// 切到 line=0 后, 后续渲染读取的是 props.value (走 line===0 分支)
		line.value = 0;
		value.value = 'xyz';
		await flush();
		expect(wrapper.text()).toBe('xyz');

		wrapper.unmount();
	});
});

describe('Text 弹层 (mouseenter)', () => {
	beforeEach(() => {
		mockedGetFitIndex.mockReset();
		mockedGetFitIndex.mockReturnValue(-1);
	});

	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('endIndex>0 时 mouseenter 调用 Popover.open, 透传 theme/placement/portalClass/portalStyle', async () => {
		const popoverOpen = vi.spyOn(Popover, 'open').mockReturnValue({ destroy: vi.fn() } as any);
		mockedGetFitIndex.mockReturnValue(2);

		const wrapper = mount(() => (
			<Text
				value="abcdefg"
				line={1}
				resize={true}
				placement="bottom"
				theme="light"
				portalClass="my-portal-class"
				portalStyle="color:red"
				ellipsis="..."
			/>
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		await wrapper.trigger('mouseenter');

		expect(popoverOpen).toHaveBeenCalledTimes(1);
		const arg = popoverOpen.mock.calls[0][0] as any;
		expect(arg.placement).toBe('bottom');
		expect(arg.theme).toBe('light');
		expect(arg.portalClass).toBe('my-portal-class');
		expect(arg.content).toBe('abcdefg');
		expect(arg.hover).toBe(true);
		expect(arg.name).toBe('vc-text-popover');
		// 不传 element：跟随 Portal 的默认挂载点（VcInstance.options.Portal.element，缺省 body）
		expect(arg.element).toBeUndefined();
		expect(arg.triggerElement).toBe(wrapper.element);

		wrapper.unmount();
	});

	it('endIndex<=0 时 mouseenter 不会调用 Popover.open', async () => {
		const popoverOpen = vi.spyOn(Popover, 'open').mockReturnValue({ destroy: vi.fn() } as any);

		const wrapper = mount(() => (<Text value="hi" line={0} resize={true} />), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		await wrapper.trigger('mouseenter');
		expect(popoverOpen).not.toHaveBeenCalled();

		wrapper.unmount();
	});

	it('未指定 portalStyle 时使用 trigger 宽度 + word-break 兜底', async () => {
		const popoverOpen = vi.spyOn(Popover, 'open').mockReturnValue({ destroy: vi.fn() } as any);
		mockedGetFitIndex.mockReturnValue(2);

		const wrapper = mount(() => (
			<Text value="abcdefg" line={1} resize={true} ellipsis="..." />
		), { attachTo: document.body });

		// 让 trigger 拥有可见宽度
		Object.defineProperty(wrapper.element, 'clientWidth', { configurable: true, value: 300 });

		triggerResize(wrapper.element);
		await flush();

		await wrapper.trigger('mouseenter');
		const arg = popoverOpen.mock.calls[0][0] as any;
		expect(Array.isArray(arg.portalStyle)).toBe(true);
		expect(arg.portalStyle[0]).toBe('width: 300px');
		expect(arg.portalStyle[1]).toBe('word-break: break-all');

		wrapper.unmount();
	});

	it('renderRow 返回元素时, 在子元素间移动不重复打开, triggerElement 与宽度取根节点', async () => {
		const popoverOpen = vi.spyOn(Popover, 'open').mockReturnValue({ destroy: vi.fn() } as any);
		mockedGetFitIndex.mockReturnValue(2);

		const wrapper = mount(() => (
			<Text
				value="abcdefg"
				line={1}
				resize={true}
				renderRow={(attrs: any) => [<b>{attrs.value}</b>, 'tail', <b>x</b>]}
			/>
		), { attachTo: document.body });
		Object.defineProperty(wrapper.element, 'clientWidth', { configurable: true, value: 300 });

		triggerResize(wrapper.element);
		await flush();

		// 真实移动：进入根节点一次，其后在子元素之间移动只有冒泡的 mouseover
		await wrapper.trigger('mouseenter');
		const [b1, b2] = wrapper.findAll('b');
		await b1.trigger('mouseover');
		await wrapper.trigger('mouseover');
		await b2.trigger('mouseover');

		expect(popoverOpen).toHaveBeenCalledTimes(1);
		const arg = popoverOpen.mock.calls[0][0] as any;
		expect(arg.triggerElement).toBe(wrapper.element);
		expect(arg.portalStyle[0]).toBe('width: 300px');

		wrapper.unmount();
	});

	it('提示内容与本体一致按文本渲染，标签不生成元素', async () => {
		mockedGetFitIndex.mockReturnValue(2);
		const value = '<b class="injected">text</b><img class="injected" src="x">';

		const wrapper = mount(() => (
			<Text value={value} line={1} resize={true} ellipsis="..." portalClass="text-popover-content" />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();
		// 本体：标签作为文字显示
		expect(wrapper.find('.injected').exists()).toBe(false);

		await wrapper.trigger('mouseenter');
		await flush();

		const content = document.body.querySelector('.text-popover-content .vc-popover-wrapper__content')!;
		expect(content).toBeTruthy();
		expect(content.querySelector('.injected')).toBe(null);
		expect(content.textContent).toContain(value);

		Portal.leafs.get('vc-text-popover')?.destroy();
		wrapper.unmount();
	});
});

describe('Text resize 选项', () => {
	beforeEach(() => {
		mockedGetFitIndex.mockReset();
		mockedGetFitIndex.mockReturnValue(-1);
	});

	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('resize=false: 不绑定 Resize 监听, calcPosition 不会被自动触发', async () => {
		const onClip = vi.fn();
		const wrapper = mount(() => (
			<Text value="hi" line={0} resize={false} onClip={onClip} />
		), { attachTo: document.body });

		await flush();

		expect(Resize.of(wrapper.element).listeners.length).toBe(0);
		expect(onClip).not.toHaveBeenCalled();
		expect(wrapper.text()).toBe('');

		wrapper.unmount();
	});

	it('resize=true: 立即调用 calcPosition (无 debounce)', async () => {
		const onClip = vi.fn();
		const wrapper = mount(() => (
			<Text value="hi" line={0} resize={true} onClip={onClip} />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		expect(onClip).toHaveBeenCalledTimes(1);
		expect(onClip).toHaveBeenCalledWith(-1);

		wrapper.unmount();
	});

	it('resize=0: 视为 true 一样无 debounce, 立即触发', async () => {
		const onClip = vi.fn();
		const wrapper = mount(() => (
			<Text value="hi" line={0} resize={0} onClip={onClip} />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		expect(onClip).toHaveBeenCalledTimes(1);

		wrapper.unmount();
	});

	it('resize=number: 走 debounce 路径, 首次立即触发且单次调用不补 trailing', async () => {
		const onClip = vi.fn();
		const wrapper = mount(() => (
			<Text value="hi" line={0} resize={50} onClip={onClip} />
		), { attachTo: document.body });

		triggerResize(wrapper.element);
		// leading=true: 第一次调用立即执行
		await nextTick();
		expect(onClip).toHaveBeenCalledTimes(1);

		// leading 和 trailing 同时开启时，单次调用不会额外执行 trailing
		await Utils.sleep(80);
		await flush();
		expect(onClip).toHaveBeenCalledTimes(1);

		wrapper.unmount();
	});

	it('resize 默认 100: 窗口内多次触发分别执行一次 leading 和 trailing', async () => {
		const onClip = vi.fn();
		const wrapper = mount(() => (
			<Text value="hi" line={0} onClip={onClip} />
		), { attachTo: document.body });

		// 连续多次触发
		triggerResize(wrapper.element);
		triggerResize(wrapper.element);
		triggerResize(wrapper.element);

		await Utils.sleep(140);
		await flush();

		// 第一次立即执行，窗口内其余调用合并为一次尾调用
		expect(onClip).toHaveBeenCalledTimes(2);

		wrapper.unmount();
	});
});

describe('Text 卸载清理', () => {
	beforeEach(() => {
		mockedGetFitIndex.mockReset();
		mockedGetFitIndex.mockReturnValue(-1);
	});

	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('已弹出 popover 时, 卸载会调用 popover.destroy', async () => {
		const destroy = vi.fn();
		const popoverOpen = vi.spyOn(Popover, 'open').mockReturnValue({ destroy } as any);
		mockedGetFitIndex.mockReturnValue(2);

		const wrapper = mount(() => (<Text value="abcdefg" line={1} resize={true} ellipsis="..." />), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		await wrapper.trigger('mouseenter');
		expect(popoverOpen).toHaveBeenCalled();

		wrapper.unmount();
		expect(destroy).toHaveBeenCalledTimes(1);
	});

	it('未弹出 popover 时, 卸载不抛错', async () => {
		const wrapper = mount(() => (<Text value="hi" line={0} resize={true} />), { attachTo: document.body });

		triggerResize(wrapper.element);
		await flush();

		expect(() => wrapper.unmount()).not.toThrow();
	});

	it('resize=false 卸载也不抛错 (跳过 Resize.off 路径)', async () => {
		const wrapper = mount(() => (
			<Text value="hi" line={0} resize={false} />
		), { attachTo: document.body });

		await flush();
		expect(() => wrapper.unmount()).not.toThrow();
	});
});

describe('Text CSS 截断 (默认省略符且无 slice / renderRow / indent / clip)', () => {
	beforeEach(() => {
		mockedGetFitIndex.mockReset();
		mockedGetFitIndex.mockReturnValue(-1);
	});

	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	// 给根节点一个被截断 / 未截断的尺寸
	const mockOverflow = (el: Element, size: Record<string, number>) => {
		Object.keys(size).forEach(key => Object.defineProperty(el, key, { configurable: true, value: size[key] }));
	};

	it('不测量、不监听尺寸，DOM 为原文，行数交给 CSS', async () => {
		const wrapper = mount(() => (<Text value="abcdefghij" line={2} />), { attachTo: document.body });
		await flush();

		expect(wrapper.classes()).toContain('is-clamp');
		expect(wrapper.attributes('style')).toContain('--vc-text-line: 2');
		expect(wrapper.attributes('style') || '').not.toContain('visibility');
		expect(wrapper.element.textContent).toBe('abcdefghij');
		expect(Resize.of(wrapper.element).listeners.length).toBe(0);
		expect(mockedGetFitIndex).not.toHaveBeenCalled();

		wrapper.unmount();
	});

	it('移入时才判断是否截断：截断才弹出全文，光标随之变化', async () => {
		const popoverOpen = vi.spyOn(Popover, 'open').mockReturnValue({ destroy: vi.fn() } as any);
		const wrapper = mount(() => (<Text value="abcdefg" line={1} />), { attachTo: document.body });

		mockOverflow(wrapper.element, { scrollHeight: 20, clientHeight: 20 });
		await wrapper.trigger('mouseenter');
		expect(popoverOpen).not.toHaveBeenCalled();
		expect(wrapper.attributes('style')).toContain('cursor: unset');

		mockOverflow(wrapper.element, { scrollHeight: 60, clientHeight: 20 });
		await wrapper.trigger('mouseenter');
		expect(popoverOpen).toHaveBeenCalledTimes(1);
		expect((popoverOpen.mock.calls[0][0] as any).content).toBe('abcdefg');
		expect(wrapper.attributes('style')).toContain('cursor: pointer');

		wrapper.unmount();
	});

	it.each([
		['slice', { slice: -3 }],
		['indent', { indent: 10 }],
		['自定义 ellipsis', { ellipsis: '...' }],
		['renderRow', { renderRow: (attrs: any) => attrs.value }],
		['clip 监听', { onClip: () => {} }],
		['line=0', { line: 0 }]
	])('传入 %s 时回到 JS 测量', async (_, extra) => {
		const wrapper = mount(() => (<Text value="abcdefg" line={1} resize={true} {...(extra as any)} />), { attachTo: document.body });
		expect(wrapper.classes()).not.toContain('is-clamp');
		expect(Resize.of(wrapper.element).listeners.length).toBe(1);
		wrapper.unmount();
	});

	it('属性切换时在两种方式间切换，并绑定 / 解绑尺寸监听', async () => {
		const slice = ref<number | undefined>(void 0);
		const wrapper = mount(() => (<Text value="abcdefg" line={1} resize={true} slice={slice.value} />), { attachTo: document.body });
		expect(wrapper.classes()).toContain('is-clamp');

		slice.value = -2;
		await flush();
		expect(wrapper.classes()).not.toContain('is-clamp');
		expect(Resize.of(wrapper.element).listeners.length).toBe(1);

		slice.value = void 0;
		await flush();
		expect(wrapper.classes()).toContain('is-clamp');
		expect(Resize.of(wrapper.element).listeners.length).toBe(0);

		wrapper.unmount();
	});

	it('滚动期间不弹出全文，滚动停止后鼠标仍在上面时再弹出', async () => {
		const popoverOpen = vi.spyOn(Popover, 'open').mockReturnValue({ destroy: vi.fn() } as any);
		const wrapper = mount(() => (
			<div class="scroller">
				<Text value="abcdefg" line={1} />
				<Text class="other" value="abcdefg" line={1} />
			</div>
		), { attachTo: document.body });
		const [text, other] = wrapper.findAll('.vc-text');
		mockOverflow(text.element, { scrollHeight: 40, clientHeight: 20 });
		mockOverflow(other.element, { scrollHeight: 40, clientHeight: 20 });

		// 所在容器滚动时，内容从静止的鼠标下经过也会触发移入
		wrapper.element.dispatchEvent(new Event('scroll'));
		await other.trigger('mouseenter');
		await text.trigger('mouseenter');
		expect(popoverOpen).not.toHaveBeenCalled();

		// 停下后只为鼠标仍停着的那个弹出
		mockOverflow(text.element, { matches: ((selector: string) => selector === ':hover') as any });
		await new Promise(r => setTimeout(r, 200));
		expect(popoverOpen).toHaveBeenCalledTimes(1);
		expect((popoverOpen.mock.calls[0][0] as any).triggerElement).toBe(text.element);
		wrapper.unmount();
	});

	it('虚拟列表的测量池里一律用 CSS 截断：不测量、不监听尺寸，高度与截断后的一致', async () => {
		const wrapper = mount(() => (
			<Measuring>
				<Text class="sliced" value="abcdefg" line={2} resize={true} slice={-3} />
				<Text class="unlimited" value="abcdefg" line={0} resize={true} />
			</Measuring>
		), { attachTo: document.body });
		await flush();

		const sliced = wrapper.find('.sliced');
		expect(sliced.classes()).toContain('is-clamp');
		expect(sliced.text()).toBe('abcdefg');
		expect(Resize.of(sliced.element).listeners.length).toBe(0);
		// 不限行数的本来就不截断，同样不监听
		expect(wrapper.find('.unlimited').classes()).not.toContain('is-clamp');
		expect(Resize.of(wrapper.find('.unlimited').element).listeners.length).toBe(0);
		wrapper.unmount();
	});
});

describe('Text 展开 / 收起 (expand 插槽)', () => {
	beforeEach(() => {
		mockedGetFitIndex.mockReset();
		mockedGetFitIndex.mockReturnValue(-1);
	});

	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	const expand = ({ expanded }: any) => (expanded ? '收起' : '展开');

	it('提供插槽即走 JS 测量，并给入口预留宽度', async () => {
		mockedGetFitIndex.mockReturnValue(3);
		const wrapper = mount(() => (
			<Text value="abcdefghij" line={2} resize={true} v-slots={{ expand }} />
		), { attachTo: document.body });
		expect(wrapper.classes()).not.toContain('is-clamp');

		vi.spyOn(wrapper.find('.vc-text__expand').element, 'getBoundingClientRect').mockReturnValue({ width: 27.2 } as any);
		triggerResize(wrapper.element);
		await flush();

		expect((mockedGetFitIndex.mock.calls[0] as any)[0].suffixWidth).toBe(28);
		expect(wrapper.text()).toBe('abc…展开');
		expect(wrapper.find('.vc-text__expand').classes()).not.toContain('is-hidden');
		wrapper.unmount();
	});

	it('未超出时入口隐藏但仍渲染', async () => {
		const wrapper = mount(() => (
			<Text value="short" line={2} resize={true} v-slots={{ expand }} />
		), { attachTo: document.body });
		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.find('.vc-text__expand').classes()).toContain('is-hidden');
		wrapper.unmount();
	});

	it('点击入口切换全文与截断，发出 update:expanded 与 expand-change', async () => {
		mockedGetFitIndex.mockReturnValue(3);
		const onUpdate = vi.fn();
		const onExpandChange = vi.fn();
		const wrapper = mount(() => (
			<Text
				value="abcdefghij"
				line={2}
				resize={true}
				v-slots={{ expand }}
				{...{ 'onUpdate:expanded': onUpdate }}
				onExpandChange={onExpandChange}
			/>
		), { attachTo: document.body });
		triggerResize(wrapper.element);
		await flush();

		await wrapper.find('.vc-text__expand').trigger('click');
		await flush();
		expect(wrapper.text()).toBe('abcdefghij收起');
		expect(onUpdate).toHaveBeenLastCalledWith(true);
		expect(onExpandChange).toHaveBeenLastCalledWith(true);
		// 入口文案变了，重新测量一次
		expect(mockedGetFitIndex).toHaveBeenCalledTimes(2);

		await wrapper.find('.vc-text__expand').trigger('click');
		await flush();
		expect(wrapper.text()).toBe('abc…展开');
		expect(onUpdate).toHaveBeenLastCalledWith(false);
		expect(onExpandChange).toHaveBeenLastCalledWith(false);
		wrapper.unmount();
	});

	it('v-model:expanded 外部赋值切换显示，不发 expand-change', async () => {
		mockedGetFitIndex.mockReturnValue(3);
		const expanded = ref(true);
		const onExpandChange = vi.fn();
		const wrapper = mount(() => (
			<Text
				value="abcdefghij"
				line={2}
				resize={true}
				expanded={expanded.value}
				v-slots={{ expand }}
				onExpandChange={onExpandChange}
			/>
		), { attachTo: document.body });
		triggerResize(wrapper.element);
		await flush();
		expect(wrapper.text()).toBe('abcdefghij收起');

		expanded.value = false;
		await flush();
		expect(wrapper.text()).toBe('abc…展开');
		expect(onExpandChange).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it('没有插槽时 expanded 不生效', async () => {
		mockedGetFitIndex.mockReturnValue(3);
		const wrapper = mount(() => (
			<Text value="abcdefghij" line={2} resize={true} ellipsis="..." expanded={true} />
		), { attachTo: document.body });
		triggerResize(wrapper.element);
		await flush();

		expect(wrapper.text()).toBe('abc...');
		expect(wrapper.find('.vc-text__expand').exists()).toBe(false);
		wrapper.unmount();
	});

	it('不弹出悬停全文，光标不变', async () => {
		const popoverOpen = vi.spyOn(Popover, 'open').mockReturnValue({ destroy: vi.fn() } as any);
		mockedGetFitIndex.mockReturnValue(3);
		const wrapper = mount(() => (
			<Text value="abcdefghij" line={2} resize={true} v-slots={{ expand }} />
		), { attachTo: document.body });
		triggerResize(wrapper.element);
		await flush();

		await wrapper.trigger('mouseenter');
		await Utils.sleep(200);
		expect(popoverOpen).not.toHaveBeenCalled();
		expect(wrapper.attributes('style')).toContain('cursor: unset');
		wrapper.unmount();
	});

	it('测量池里：收起用 CSS 截断，展开显示全文与入口', async () => {
		const wrapper = mount(() => (
			<Measuring>
				<Text class="collapsed" value="abcdefg" line={2} v-slots={{ expand }} />
				<Text class="expanded" value="abcdefg" line={2} expanded={true} v-slots={{ expand }} />
			</Measuring>
		), { attachTo: document.body });
		await flush();

		expect(wrapper.find('.collapsed').classes()).toContain('is-clamp');
		const expanded = wrapper.find('.expanded');
		expect(expanded.classes()).not.toContain('is-clamp');
		expect(expanded.text()).toBe('abcdefg收起');
		expect(expanded.find('.vc-text__expand').classes()).not.toContain('is-hidden');
		wrapper.unmount();
	});
});
