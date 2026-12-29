// @vitest-environment jsdom

import { Table, TableColumn, VcInstance } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { Utils } from '@deot/dev-test';
import { mockAnimate } from '../../transition/__tests__/fixtures/motion';

const WIDTH = 100;
const VIEWPORT = 500;

/**
 * jsdom 没有布局：表头单元格按 DOM 顺序逐个排开，每列宽 100；行按 DOM 顺序排开，每行高 40
 * @returns 模拟对象
 */
const mockLayout = () => vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
	const toRect = (left: number, top: number, width: number, height: number) => (
		{ left, top, width, height, right: left + width, bottom: top + height } as DOMRect
	);
	if (this.matches('.vc-table__th')) {
		return toRect([...this.parentElement!.children].filter(el => el.matches('.vc-table__th')).indexOf(this) * WIDTH, 0, WIDTH, 40);
	}
	if (this.matches('[data-row-start]')) return toRect(0, 40 + Number((this as HTMLElement).dataset.rowStart) * 40, VIEWPORT, 40);
	return toRect(0, 40, VIEWPORT, 200);
});

describe('Table column motion', () => {
	let wrapper: any;
	let layout: ReturnType<typeof mockLayout>;
	let motion: ReturnType<typeof mockAnimate>;
	const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!;

	beforeEach(() => {
		layout = mockLayout();
		motion = mockAnimate();
		Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => VIEWPORT });
	});
	afterEach(() => {
		wrapper.unmount();
		layout.mockRestore();
		motion.restore();
		VcInstance.configure({ Table: {} });
		Object.defineProperty(Element.prototype, 'clientWidth', clientWidth);
	});

	const setup = async (options: { props?: Record<string, any>; keys?: string[]; rows?: number; expand?: () => any } = {}) => {
		const keys = ref(options.keys || ['a', 'b', 'c', 'd']);
		const columnLayout = ref<any[]>([]);
		const props = ref(options.props || {});
		const data = Array.from({ length: options.rows || 2 }, (_, id) => ({ id }));
		wrapper = mount(() => (
			<Table
				data={data}
				primaryKey="id"
				animated
				columnLayout={columnLayout.value}
				onUpdate:columnLayout={(v: any) => (columnLayout.value = v)}
				{...props.value}
			>
				{ keys.value.map(key => <TableColumn key={key} prop={key} label={key} width={WIDTH} />) }
				{ options.expand && <TableColumn type="expand">{{ default: options.expand }}</TableColumn> }
			</Table>
		), { attachTo: document.body });
		await Utils.sleep(60);

		return {
			keys,
			props,
			columnLayout,
			/**
			 * 某一列的动画：表头与看得见的行里这一列的单元格都一样
			 * @param key 列的 prop
			 * @returns 关键帧；没有动画时为 undefined
			 */
			getKeyframes: (key: string) => {
				const index = wrapper.findAll('.vc-table__th').findIndex((th: any) => th.text() === key);
				const cells = [wrapper.findAll('.vc-table__th')[index], ...wrapper.findAll(`.vc-table__td[data-column="${index}"]`)];
				const frames = cells.map(({ element }) => motion.calls.findLast(call => call.el === element)?.keyframes);
				frames.forEach(item => expect(item).toEqual(frames[0]));
				return frames[0];
			},
			// 从其他列上面经过、需要不透明底色的列
			getCovering: () => wrapper.findAll('.vc-table__th[data-column-covering]').map((th: any) => th.text()),
			finish: async () => {
				motion.calls.forEach(call => call.finish());
				await Utils.sleep(0);
			},
			order: async (value: string[]) => {
				columnLayout.value = value.map(key => ({ ...columnLayout.value.find(item => item.key === key) }));
				await Utils.sleep(0);
			}
		};
	};

	const toFrames = (...offsets: number[]) => offsets.map(x => ({ transform: `translateX(${x}px)` }));

	it('moves whole columns from where they were', async () => {
		const { order, getKeyframes, getCovering, finish } = await setup();
		await order(['b', 'c', 'a', 'd']);
		expect(getKeyframes('a')).toEqual(toFrames(-200, 0));
		expect(getKeyframes('b')).toEqual(toFrames(100, 0));
		// 位置没变的不动
		expect(getKeyframes('d')).toBeUndefined();
		// 表头与两行里各三个单元格
		expect(motion.calls.length).toBe(9);
		// 移动得最远的盖在让位的两列上面
		expect(getCovering()).toEqual(['a']);
		expect(wrapper.findAll('[data-column-covering]').length).toBe(3);

		await finish();
		expect(wrapper.find('[data-column-covering]').exists()).toBe(false);
	});

	it('changing again while playing replaces the running motion', async () => {
		const { order, getKeyframes, finish } = await setup();
		await order(['b', 'a', 'c', 'd']);
		const running = [...motion.calls];
		await order(['a', 'b', 'c', 'd']);
		running.forEach(call => expect(call.cancel).toHaveBeenCalledTimes(1));
		expect(getKeyframes('a')).toEqual(toFrames(100, 0));
		// 被取消的动画不清理后来的
		expect(wrapper.findAll('[data-column-covering]').length).toBe(3);

		await finish();
		expect(wrapper.find('[data-column-covering]').exists()).toBe(false);
	});

	it('shown columns fade in, the others make room', async () => {
		const { keys, getKeyframes, getCovering } = await setup();
		keys.value = ['a', 'x', 'b', 'c', 'd'];
		await Utils.sleep(0);
		expect(getKeyframes('x')).toEqual([{ opacity: 0 }, {}]);
		expect(getKeyframes('b')).toEqual(toFrames(-100, 0));
		expect(getKeyframes('a')).toBeUndefined();
		// 紧跟着的一列从新出现的列上面移开
		expect(getCovering()).toEqual(['b']);
	});

	it('hidden columns leave at once: the others follow without crossing', async () => {
		const { keys, getKeyframes, getCovering } = await setup();
		keys.value = ['a', 'c', 'd'];
		await Utils.sleep(0);
		expect(getKeyframes('c')).toEqual(toFrames(100, 0));
		expect(getKeyframes('d')).toEqual(toFrames(100, 0));
		expect(getCovering()).toEqual([]);
	});

	it('columns outside the viewport start and end at its edge', async () => {
		const names = Array.from({ length: 12 }, (_, i) => `k${i}`);
		const { order, getKeyframes } = await setup({ keys: names });
		await order([names[11], ...names.slice(1, 11), names[0]]);
		// 最后一列 1100 → 0：从右边缘 500 开始
		expect(getKeyframes('k11')).toEqual(toFrames(500, 0));
		// 第一列 0 → 1100：停在右边缘
		expect(getKeyframes('k0')).toEqual(toFrames(-1100, -600));
	});

	it('only animates visible rows', async () => {
		const { order } = await setup({ rows: 50 });
		await order(['b', 'a', 'c', 'd']);
		expect(wrapper.findAll('[data-row-start]').length).toBe(50);
		// 看得见 5 行，加上表头，各两列
		expect(motion.calls.length).toBe(12);
	});

	it('leaves nested tables alone', async () => {
		const { order } = await setup({
			rows: 1,
			props: { expandedValues: [0] },
			expand: () => <Table data={[{ id: 1 }]} primaryKey="id" class="inner"><TableColumn prop="id" label="id" /></Table>
		});
		expect(wrapper.findAll('.inner [data-row-start]').length).toBe(1);
		await order(['b', 'a', 'c', 'd']);
		// 表头与外层那一行里各两个单元格
		expect(motion.calls.length).toBe(4);
		expect(motion.calls.some(call => call.el.closest('.inner'))).toBe(false);
	});

	it('skips replaced column sets, unchanged positions and animated=false', async () => {
		const { keys, props, order } = await setup();
		await order(['a', 'b', 'c', 'd']);
		expect(motion.calls.length).toBe(0);

		keys.value = ['x', 'y'];
		await Utils.sleep(0);
		expect(motion.calls.length).toBe(0);

		props.value = { animated: false };
		await nextTick();
		await order(['y', 'x']);
		expect(motion.calls.length).toBe(0);
	});

	it('off by default, on by the global option', async () => {
		const { order } = await setup({ props: { animated: undefined } });
		await order(['b', 'a', 'c', 'd']);
		expect(motion.calls.length).toBe(0);

		VcInstance.configure({ Table: { animated: true } });
		await order(['a', 'b', 'c', 'd']);
		expect(motion.calls.length).toBeGreaterThan(0);
	});

	it('unmount cancels the running motion', async () => {
		const { order } = await setup();
		await order(['b', 'a', 'c', 'd']);
		expect(motion.calls.length).toBeGreaterThan(0);
		wrapper.unmount();
		motion.calls.forEach(call => expect(call.cancel).toHaveBeenCalledTimes(1));
		wrapper = { unmount: () => {} };
	});
});
