// @vitest-environment jsdom

import { MTable, MTableColumn, Table, TableColumn } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import { vi } from 'vitest';
import { Utils } from '@deot/dev-test';

const WIDTH = 100;
const VIEW = 300;
const COUNT = 12;
const MAX = COUNT * WIDTH - VIEW;

/**
 * jsdom 没有排版：给元素一个可写、按上限收回的 scrollLeft
 * @param el ~
 * @param max 最大滚动位置
 */
const defineScroll = (el: HTMLElement, max: number) => {
	let current = 0;
	Object.defineProperty(el, 'scrollLeft', {
		configurable: true,
		get: () => current,
		set: (v: number) => (current = Math.max(0, Math.min(v, max)))
	});
};

describe('table/scroll-sync', () => {
	let wrapper: any;
	beforeEach(() => {
		vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => VIEW);
		vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => 40);
	});
	afterEach(() => {
		wrapper.unmount();
		vi.restoreAllMocks();
	});

	/**
	 * @param options ~
	 * @param options.props 传给表格的属性，可以再改
	 * @param options.max 表头、合计行的最大滚动位置
	 * @param options.mobile 是否为移动端表格
	 * @returns 表格各部分元素与派发滚动的方法
	 */
	const mountTable = async (options: { props?: Record<string, any>; max?: number; mobile?: boolean } = {}) => {
		const { max = MAX, mobile } = options;
		const [Target, Column] = (mobile ? [MTable, MTableColumn] : [Table, TableColumn]) as any[];
		const tableRef = ref<any>();
		const props = ref<Record<string, any>>(options.props || {});
		wrapper = mount(() => (
			<Target ref={tableRef} data={[{ id: 1, value: 1 }]} height={200} fit={false} showSummary {...props.value}>
				{ Array.from({ length: COUNT }, (_, i) => <Column key={i} label={`C${i}`} prop="value" width={WIDTH} />) }
			</Target>
		), { attachTo: document.body });
		await Utils.sleep(0);

		const vm = tableRef.value;
		const [header, body, footer] = [vm.headerWrapper, vm.bodyXWrapper, vm.footerWrapper] as HTMLElement[];
		defineScroll(header, max);
		defineScroll(footer, max);
		defineScroll(body, MAX);
		Object.defineProperty(body, 'scrollWidth', { configurable: true, value: COUNT * WIDTH });
		return {
			vm,
			props,
			header,
			body,
			footer,
			emit: (el: HTMLElement) => el.dispatchEvent(new Event('scroll')),
			// 表体的滚动经 Scroller 派发
			emitBody: () => wrapper.findComponent({ name: 'vc-table-body' }).vm.$emit('scroll', { target: body }),
			positions: () => [header, body, footer].map(el => el.scrollLeft)
		};
	};

	it.each([
		['表头', 'header', false],
		['合计行', 'footer', false],
		['MTable 的表头', 'header', true]
	] as const)('浏览器滚动了%s（聚焦、scrollIntoView）：其余各处跟随', async (_, part, mobile) => {
		const { [part]: el, emit, positions } = await mountTable({ mobile });
		[400, 0].forEach((left) => {
			el.scrollLeft = left;
			emit(el);
			expect(positions()).toEqual([left, left, left]);
		});
	});

	it('表体连续滚动：表头晚一帧的 scroll 不把表体拉回去', async () => {
		const { header, body, footer, emit, emitBody, positions } = await mountTable();
		body.scrollLeft = 100;
		emitBody();
		expect(positions()).toEqual([100, 100, 100]);

		// 下一帧：表体已经滚到 180，先收到的是上一帧同步引起的 scroll
		body.scrollLeft = 180;
		emit(header);
		emit(footer);
		expect(body.scrollLeft).toBe(180);
		emitBody();
		expect(positions()).toEqual([180, 180, 180]);
	});

	it('表头滚不到表体的终点（表体有占位的纵向滚动条）时，也不把表体拉回去', async () => {
		const { header, body, emit, emitBody } = await mountTable({ max: MAX - 15 });
		body.scrollLeft = MAX;
		emitBody();
		expect(header.scrollLeft).toBe(MAX - 15);
		emit(header);
		expect(body.scrollLeft).toBe(MAX);
	});

	it.each([
		['切换 showHeader / showSummary', [{}, { showHeader: false, showSummary: false }, {}]],
		// 定高时不吸附
		['关闭 affix，节点重建而高度不变', [{ height: void 0, affix: true }, { height: void 0, affix: false }]]
	])('表头、合计行重新出现时与表体对齐：%s', async (_, [initial, ...changes]) => {
		const { vm, props, header, body, emitBody } = await mountTable({ props: initial });
		body.scrollLeft = 400;
		emitBody();
		for (const change of changes) {
			props.value = change;
			await Utils.sleep(0);
		}
		expect(vm.headerWrapper).not.toBe(header);
		expect([vm.headerWrapper.scrollLeft, vm.footerWrapper.scrollLeft]).toEqual([400, 400]);
	});

	it('横向虚拟化：滚动表头时同步更新列窗口', async () => {
		const { vm, header, emit } = await mountTable({ props: { virtualized: [false, true] } });
		const { start } = vm.store.layout.states.columnRange;
		header.scrollLeft = MAX;
		emit(header);
		expect(vm.store.layout.states.columnRange.start).toBeGreaterThan(start);
	});
});
