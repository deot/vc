// @vitest-environment jsdom

import { Table, TableColumn } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { vi } from 'vitest';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));

const flush = async () => {
	await nextTick();
	await sleep(0);
	await nextTick();
};

// jsdom 没有排版：表格与表体的宽度统一为 400
const VIEW = 400;
// 左固定 1 列 + 30 个普通列 + 右固定 1 列，每列 100
const COUNT = 30;
const WIDTH = 100;

const buildData = (count = 3) => Array.from({ length: count }, (_, i) => {
	const row: Record<string, unknown> = { id: i + 1 };
	for (let c = 0; c < COUNT; c++) row[`c${c}`] = `${i}-${c}`;
	return row;
});

const renderColumns = () => [
	<TableColumn key="fixed-left" label="L" prop="id" fixed="left" width={WIDTH} />,
	...Array.from({ length: COUNT }, (_, c) => (
		<TableColumn key={`c${c}`} label={`C${c}`} prop={`c${c}`} width={WIDTH} />
	)),
	<TableColumn key="fixed-right" label="R" prop="id" fixed="right" width={WIDTH} />
];

// 首行渲染出的格子的列号
const getRowColumns = (wrapper: any) => {
	const grid = wrapper.find('.vc-table__tbody .vc-table__grid').element as HTMLElement;
	return Array.from(grid.children).map(el => Number((el as HTMLElement).dataset.column));
};

// 叶子表头格（不含分组表头）对应的列，按 grid-column 起点取列号
const getHeaderColumns = (wrapper: any) => {
	return Array.from(wrapper.findAll('.vc-table__thead .vc-table__th')).map((th: any) => {
		return parseInt((th.element as HTMLElement).style.gridColumn, 10) - 1;
	});
};

const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i);

describe('table/virtualized-columns', () => {
	let spy: ReturnType<typeof vi.spyOn>;
	beforeEach(() => {
		spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => VIEW);
	});
	afterEach(() => {
		spy.mockRestore();
	});

	const mountTable = (props: Record<string, any> = {}, slots?: () => any) => {
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<Table ref={tableRef} data={buildData()} primaryKey="id" fit={false} {...props}>
				{ slots ? slots() : renderColumns() }
			</Table>
		), { attachTo: document.body });
		return { wrapper, tableRef };
	};

	/**
	 * 设置表体的横向滚动位置，走表体 scroll 事件的处理（与 Scroller 派发的 scroll 相同）
	 * @param wrapper ~
	 * @param tableRef ~
	 * @param scrollLeft ~
	 */
	const scrollTo = async (wrapper: any, tableRef: any, scrollLeft: number) => {
		const body = tableRef.value.bodyXWrapper as HTMLElement;
		Object.defineProperty(body, 'scrollLeft', { configurable: true, writable: true, value: scrollLeft });
		wrapper.findComponent({ name: 'vc-table-body' }).vm.$emit('scroll', { target: body });
		await flush();
	};

	it('virtualized 第二项开启时只渲染视区附近的列，固定列始终渲染', async () => {
		const { wrapper, tableRef } = mountTable({ virtualized: [false, true], showSummary: true });
		await flush();

		// 非固定视区 [100, 300]，左右各多渲染半个视区宽（200）：[-100, 500] → 普通列 1..4
		const expected = [0, ...range(1, 4), COUNT + 1];
		expect(tableRef.value.store.layout.states.columnRange).toEqual({ start: 1, end: 4 });
		expect(getRowColumns(wrapper)).toEqual(expected);
		expect(getHeaderColumns(wrapper)).toEqual(expected);
		const footer = wrapper.find('.vc-table__footer .vc-table__grid').element as HTMLElement;
		expect(Array.from(footer.children).map(el => Number((el as HTMLElement).dataset.column))).toEqual(expected);

		// 格子保持原有的列坐标：grid 轨道不变，不需要占位
		const cell = wrapper.find('.vc-table__tbody .vc-table__td[data-column="4"]').element as HTMLElement;
		expect(cell.style.gridColumn).toBe('5 / span 1');

		// 无障碍：总列数与列号
		expect(wrapper.find('.vc-table').attributes('aria-colcount')).toBe(String(COUNT + 2));
		expect(cell.getAttribute('aria-colindex')).toBe('5');
		wrapper.unmount();
	});

	it('合计行的横向合并：锚点在窗口外、横跨进窗口时仍渲染', async () => {
		const { wrapper, tableRef } = mountTable({
			virtualized: [false, true],
			showSummary: true,
			getSummarySpan: ({ columnIndex }: any) => (columnIndex === 1 ? [1, 10] : undefined)
		});
		await flush();
		await scrollTo(wrapper, tableRef, 800);
		const { start } = tableRef.value.store.layout.states.columnRange;
		expect(start).toBeGreaterThan(1);
		expect(start).toBeLessThan(11);
		const cell = wrapper.find('.vc-table__footer .vc-table__td[data-column="1"]').element as HTMLElement;
		expect(cell.style.gridColumn).toBe('2 / span 10');
		// 被覆盖的列不渲染
		expect(wrapper.find('.vc-table__footer .vc-table__td[data-column="10"]').exists()).toBe(false);
		wrapper.unmount();
	});

	it('视区仍在已渲染范围内时不换窗口，越过后重算', async () => {
		const { wrapper, tableRef } = mountTable({ virtualized: [false, true] });
		await flush();
		const { layout } = tableRef.value.store;
		const first = layout.states.columnRange;

		// 视区右缘 450 仍在已渲染的 500 以内
		await scrollTo(wrapper, tableRef, 150);
		expect(layout.states.columnRange).toBe(first);

		// 视区 [1100, 1300] → [900, 1500]：普通列 9..14
		await scrollTo(wrapper, tableRef, 1000);
		expect(layout.states.columnRange).toEqual({ start: 9, end: 14 });
		expect(getRowColumns(wrapper)).toEqual([0, ...range(9, 14), COUNT + 1]);
		expect(getHeaderColumns(wrapper)).toEqual([0, ...range(9, 14), COUNT + 1]);

		// 滚到最右：窗口到最后一个普通列
		await scrollTo(wrapper, tableRef, (COUNT + 2) * WIDTH - VIEW);
		expect(layout.states.columnRange.end).toBe(COUNT);
		wrapper.unmount();
	});

	it('getSpan：起点在窗口之前、跨入窗口的合并格照常渲染', async () => {
		// 第 0 行从列 3 起横向合并 4 列（3..6）
		const getSpan = ({ rowIndex, columnIndex }: any) => {
			if (rowIndex !== 0) return;
			if (columnIndex === 3) return [1, 4];
			if (columnIndex > 3 && columnIndex <= 6) return [0, 0];
		};
		const { wrapper, tableRef } = mountTable({ virtualized: [false, true], getSpan });
		await flush();

		// 视区 [600, 800] → [400, 1000]：普通列 4..9，合并格 3..6 与之相交
		await scrollTo(wrapper, tableRef, 500);
		expect(tableRef.value.store.layout.states.columnRange).toEqual({ start: 4, end: 9 });
		const columns = getRowColumns(wrapper);
		expect(columns).toEqual([0, 3, 7, 8, 9, COUNT + 1]);
		const anchor = wrapper.find('.vc-table__tbody .vc-table__td[data-column="3"]').element as HTMLElement;
		expect(anchor.style.gridColumn).toBe('4 / span 4');

		// 滚远后合并格不再相交
		await scrollTo(wrapper, tableRef, 1500);
		expect(getRowColumns(wrapper)).not.toContain(3);
		wrapper.unmount();
	});

	it('分组表头与窗口相交时整格渲染', async () => {
		const { wrapper, tableRef } = mountTable({ virtualized: [false, true] }, () => [
			<TableColumn key="fixed-left" label="L" prop="id" fixed="left" width={WIDTH} />,
			<TableColumn key="group" label="Group">
				{
					Array.from({ length: 10 }, (_, c) => (
						<TableColumn key={`g${c}`} label={`G${c}`} prop={`c${c}`} width={WIDTH} />
					))
				}
			</TableColumn>,
			...Array.from({ length: 20 }, (_, c) => (
				<TableColumn key={`c${c + 10}`} label={`C${c + 10}`} prop={`c${c + 10}`} width={WIDTH} />
			))
		]);
		await flush();

		const findGroup = () => wrapper.findAll('.vc-table__thead .vc-table__th').find(th => th.text() === 'Group');
		expect(findGroup()?.attributes('aria-colspan')).toBe('10');

		// 视区 [2100, 2500]，分组（列 1..10）已不相交
		await scrollTo(wrapper, tableRef, 2000);
		expect(findGroup()).toBeUndefined();
		wrapper.unmount();
	});

	it('列宽变化后按新的偏移重算窗口', async () => {
		const width = ref(WIDTH);
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<Table ref={tableRef} data={buildData()} primaryKey="id" fit={false} virtualized={[false, true]}>
				<TableColumn label="L" prop="id" fixed="left" width={WIDTH} />
				{
					Array.from({ length: COUNT }, (_, c) => (
						<TableColumn key={`c${c}`} label={`C${c}`} prop={`c${c}`} width={width.value} />
					))
				}
			</Table>
		), { attachTo: document.body });
		await flush();
		// 没有右固定列：非固定视区 [100, 400] → [-100, 600]，普通列 1..5
		expect(tableRef.value.store.layout.states.columnRange).toEqual({ start: 1, end: 5 });

		// 列宽减半：[-100, 600] 覆盖普通列 1..10（左缘 100 + 50 * i < 600）
		width.value = WIDTH / 2;
		await flush();
		tableRef.value.refreshLayout();
		await flush();
		expect(tableRef.value.store.layout.states.columnRange).toEqual({ start: 1, end: 10 });
		wrapper.unmount();
	});

	it('virtualized 为 boolean 时只作用于行：渲染全部列，不带列号', async () => {
		const { wrapper, tableRef } = mountTable({ virtualized: true });
		await flush();
		expect(tableRef.value.store.layout.states.columnRange).toBeNull();
		expect(getRowColumns(wrapper)).toEqual(range(0, COUNT + 1));
		expect(wrapper.find('.vc-table').attributes('aria-colcount')).toBeUndefined();
		expect(wrapper.find('.vc-table__tbody .vc-table__td').attributes('aria-colindex')).toBeUndefined();
		// 行项照旧：无高度时走外部视口的虚拟列表
		expect(wrapper.find('.vc-recycle-list').exists()).toBe(true);
		wrapper.unmount();
	});

	it('运行时关闭 / 开启列虚拟化', async () => {
		const virtualized = ref<any>([false, true]);
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<Table ref={tableRef} data={buildData()} primaryKey="id" fit={false} virtualized={virtualized.value}>
				{ renderColumns() }
			</Table>
		), { attachTo: document.body });
		await flush();
		expect(getRowColumns(wrapper)).toHaveLength(6);

		virtualized.value = false;
		await flush();
		expect(getRowColumns(wrapper)).toEqual(range(0, COUNT + 1));

		virtualized.value = [true, true];
		await flush();
		expect(getRowColumns(wrapper)).toHaveLength(6);
		wrapper.unmount();
	});

	it('pinColumns：钉住的列不受窗口影响', async () => {
		const { wrapper, tableRef } = mountTable({ virtualized: [false, true] });
		await flush();
		const { layout } = tableRef.value.store;
		layout.pinColumns({ start: 20, end: 21 });
		await flush();
		expect(getRowColumns(wrapper)).toEqual([0, ...range(1, 4), 20, 21, COUNT + 1]);
		layout.pinColumns(null);
		await flush();
		expect(getRowColumns(wrapper)).toEqual([0, ...range(1, 4), COUNT + 1]);
		wrapper.unmount();
	});

	describe('拖拽', () => {
		// jsdom 没有排版：表头单元格按叶子列下标 × WIDTH 减去表体的 scrollLeft 定位，表体为 (0, 0, VIEW, 200)
		let rectSpy: ReturnType<typeof vi.spyOn>;
		let current: any = null;
		const toRect = (left: number, top: number, width: number, height: number) => ({
			left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({})
		}) as DOMRect;
		beforeEach(() => {
			rectSpy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
				const el = this as HTMLElement;
				const vm = current;
				if (!vm) return toRect(0, 0, 0, 0);
				const body = vm.bodyXWrapper as HTMLElement;
				if (el === body) return toRect(0, 40, VIEW, 200);
				if (el.classList.contains('vc-table__th')) {
					const index = vm.store.states.columns.findIndex((column: any) => el.classList.contains(column.states.id));
					return index < 0 ? toRect(0, 0, 0, 0) : toRect(index * WIDTH - (body.scrollLeft || 0), 0, WIDTH, 40);
				}
				return toRect(0, 0, 0, 0);
			});
		});
		afterEach(() => {
			rectSpy.mockRestore();
			current = null;
		});

		const press = (el: Element, clientX: number) => {
			el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX, clientY: 10 }));
		};
		const moveTo = async (clientX: number) => {
			window.dispatchEvent(new MouseEvent('mousemove', { cancelable: true, buttons: 1, clientX, clientY: 10 }));
			await sleep(30);
		};
		const thOf = (wrapper: any, label: string) => wrapper.findAll('.vc-table__thead .vc-table__th')
			.find((th: any) => th.text() === label)?.element as HTMLElement | undefined;

		it('列拖拽：被拖列滚出列窗口后仍渲染，横向滚动后新渲染的列可作为落点', async () => {
			const onDrop = vi.fn();
			const { wrapper, tableRef } = mountTable({ virtualized: [false, true], draggable: [false, true], onColumnDrop: onDrop }, () => (
				Array.from({ length: COUNT }, (_, c) => (
					<TableColumn key={`c${c}`} label={`C${c}`} prop={`c${c}`} width={WIDTH} />
				))
			));
			await flush();
			current = tableRef.value;
			const { layout } = current.store;
			const body = current.bodyXWrapper as HTMLElement;
			Object.defineProperty(body, 'scrollLeft', { configurable: true, writable: true, value: 0 });
			expect(thOf(wrapper, 'C12')).toBeUndefined();

			// 按住 C1（中心 150）拖动
			press(thOf(wrapper, 'C1')!, 150);
			await moveTo(160);
			await moveTo(200);
			expect(layout.states.pinnedColumns).toEqual({ start: 1, end: 1 });

			// 横向滚动到 1000：窗口换到 C8 起，C1 仍渲染（钉住），C12 新渲染
			body.scrollLeft = 1000;
			wrapper.findComponent({ name: 'vc-table-body' }).vm.$emit('scroll', { target: body });
			await flush();
			expect(layout.states.columnRange.start).toBeGreaterThan(1);
			expect(thOf(wrapper, 'C1')).toBeDefined();
			expect(thOf(wrapper, 'C12')).toBeDefined();

			// 指针移到 C12 的右半边（1275 - 1000）：插入线落在 C12 右缘
			await moveTo(275);
			const indicator = wrapper.element.querySelector('.vc-table__drop-indicator') as HTMLElement;
			expect(indicator.style.left).toBe('300px');

			window.dispatchEvent(new MouseEvent('mouseup', {}));
			await flush();
			expect(onDrop).toHaveBeenCalledWith(expect.objectContaining({ position: 'after' }));
			expect(onDrop.mock.calls[0][0].targetColumn.label).toBe('C12');
			expect(current.store.states.columns[12].states.label).toBe('C1');
			expect(layout.states.pinnedColumns).toBeNull();
			wrapper.unmount();
		});

		it('树形表格的行拖拽：拖动期间钉住树形列', async () => {
			const data = [
				{ id: 1, c0: 'a', children: [{ id: 11, c0: 'a-1' }] },
				{ id: 2, c0: 'b' }
			];
			const tableRef = ref<any>();
			const wrapper = mount(() => (
				<Table ref={tableRef} data={data} primaryKey="id" fit={false} defaultExpandAll draggable virtualized={[false, true]}>
					{
						Array.from({ length: COUNT }, (_, c) => (
							<TableColumn key={`c${c}`} label={`C${c}`} prop={`c${c}`} width={WIDTH} />
						))
					}
				</Table>
			), { attachTo: document.body });
			await flush();
			current = tableRef.value;
			const { layout } = current.store;
			expect(current.store.states.treeColumnIndex).toBe(0);

			const cell = wrapper.find('.vc-table__tbody .vc-table__td[data-row="2"]').element;
			cell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: 50, clientY: 100 }));
			window.dispatchEvent(new MouseEvent('mousemove', { cancelable: true, buttons: 1, clientX: 50, clientY: 120 }));
			await sleep(30);
			window.dispatchEvent(new MouseEvent('mousemove', { cancelable: true, buttons: 1, clientX: 50, clientY: 60 }));
			await sleep(30);
			expect(current.store.states.dragging).toBe(true);
			expect(layout.states.pinnedColumns).toEqual({ start: 0, end: 0 });

			window.dispatchEvent(new MouseEvent('mouseup', {}));
			await flush();
			expect(layout.states.pinnedColumns).toBeNull();
			wrapper.unmount();
		});
	});
});
