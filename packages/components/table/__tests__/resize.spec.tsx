// @vitest-environment jsdom

import { MTable, MTableColumn, Table, TableColumn } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { vi } from 'vitest';
import * as drag from '../../../hooks/__tests__/fixtures/drag';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));

const flush = async () => {
	await nextTick();
	await sleep(0);
	await nextTick();
};

const buildData = (count = 4) => Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `条目 ${i + 1}`, value: i }));

const mountTable = (props: Record<string, any> = {}) => {
	const tableRef = ref<any>();
	const wrapper = mount(() => (
		<Table ref={tableRef} data={buildData()} primaryKey="id" {...props}>
			<TableColumn label="名称" prop="name" />
			<TableColumn label="数值" prop="value" />
		</Table>
	), { attachTo: document.body });
	return { wrapper, tableRef };
};

const getGrids = (wrapper: any) => wrapper.findAll('.vc-table__tbody .vc-table__grid').map((item: any) => item.element as HTMLElement);
const getCell = (wrapper: any, row: number, column = 0) => {
	return wrapper.find(`.vc-table__tbody .vc-table__td[data-row="${row}"][data-column="${column}"]`).element as HTMLElement;
};

/**
 * jsdom 没有排版：单元格按行号排成每行 40px，表格根节点在 (0, 0)。
 * jsdom 的计算样式只反映内联样式：没有逐行给出行轨道的块，按每行 40px 写入内联 grid-template-rows（浏览器里计算样式给出实际行轨道）
 * @param wrapper ~
 */
const mockRects = (wrapper: any) => {
	getGrids(wrapper).forEach((grid: HTMLElement) => {
		if (grid.style.gridTemplateRows) return;
		const cells = Array.from(grid.querySelectorAll<HTMLElement>(':scope > .vc-table__td'));
		const end = Math.max(...cells.map(el => Number(el.dataset.row) + (Number(el.getAttribute('aria-rowspan')) || 1)));
		grid.style.gridTemplateRows = Array.from({ length: end - Number(grid.dataset.rowStart) }, () => '40px').join(' ');
	});
	wrapper.findAll('.vc-table__tbody .vc-table__td').forEach((item: any) => {
		const el = item.element as HTMLElement;
		const row = Number(el.dataset.row);
		const rowspan = Number(el.getAttribute('aria-rowspan')) || 1;
		const rect = { top: row * 40, bottom: (row + rowspan) * 40, height: rowspan * 40, left: 0, right: 100, width: 100 };
		el.getBoundingClientRect = () => rect as DOMRect;
	});
	(wrapper.find('.vc-table').element as HTMLElement).getBoundingClientRect = () => ({ top: 0, left: 0 } as DOMRect);
};

/**
 * jsdom 没有排版：表头单元格按出现顺序排成每列 100px、高 30px，表格根节点在 (0, 0)
 * @param wrapper ~
 */
const mockHeaderRects = (wrapper: any) => {
	wrapper.findAll('.vc-table__th').forEach((item: any, index: number) => {
		const rect = { top: 0, bottom: 30, height: 30, left: index * 100, right: (index + 1) * 100, width: 100 };
		(item.element as HTMLElement).getBoundingClientRect = () => rect as DOMRect;
	});
	(wrapper.find('.vc-table').element as HTMLElement).getBoundingClientRect = () => ({ top: 0, left: 0 } as DOMRect);
};

/**
 * 数值提示：没显示时为 null
 * @param wrapper ~
 * @returns 文字与坐标
 */
const getLabel = (wrapper: any) => {
	const el = wrapper.find('.vc-table__resize-label').element as HTMLElement;
	if (el.style.display === 'none') return null;
	return {
		text: el.textContent,
		x: el.style.getPropertyValue('--vc-table-resize-x'),
		y: el.style.getPropertyValue('--vc-table-resize-y')
	};
};

const getHeaderCell = (wrapper: any, index = 0) => wrapper.findAll('.vc-table__th')[index].element as HTMLElement;

/**
 * 横向的鼠标事件（列宽）：按下、移动时按着主键，可覆盖 button / buttons
 * @param el 派发到的目标
 * @param type 事件名
 * @param clientX 横坐标
 * @param init 其它事件选项
 */
const mouseX = (el: EventTarget, type: string, clientX: number, init: MouseEventInit = {}) => {
	drag.fireMouse(el, type, { clientX, clientY: 15, ...init });
};

const mouse = (el: EventTarget, type: string, clientY: number) => {
	el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: 10, clientY }));
};

/**
 * 从某行单元格的下缘拖动
 * @param wrapper ~
 * @param cell 单元格
 * @param fromY 按下的位置
 * @param toY 松开的位置
 */
const dragEdge = async (wrapper: any, cell: HTMLElement, fromY: number, toY: number) => {
	mockRects(wrapper);
	mouse(cell, 'mousemove', fromY);
	mouse(cell, 'mousedown', fromY);
	mouse(document, 'mousemove', toY);
	mouse(document, 'mouseup', toY);
	await flush();
};

describe('table/resize', () => {
	describe('resizable', () => {
		it('缺省时带 border 也不能拖动列宽或行高', async () => {
			const { wrapper, tableRef } = mountTable({ border: true });
			await flush();
			expect(tableRef.value.store.layout.resizable.value).toEqual([false, false]);
			expect(wrapper.find('.vc-table__th').classes()).not.toContain('has-drag-line');
			wrapper.unmount();
		});

		it('boolean 只作用于列宽，数组为 [行高, 列宽]', async () => {
			const resizable = ref<any>(true);
			const tableRef = ref<any>();
			const wrapper = mount(() => (
				<Table ref={tableRef} data={buildData()} resizable={resizable.value}>
					<TableColumn label="名称" prop="name" />
				</Table>
			), { attachTo: document.body });
			await flush();
			const { layout } = tableRef.value.store;
			const read = () => layout.resizable.value;

			expect(read()).toEqual([false, true]);
			// 没有纵向边框时，表头用拖拽提示线标出可拖动的右缘
			expect(wrapper.find('.vc-table__th').classes()).toContain('has-drag-line');

			resizable.value = [true, false];
			await flush();
			expect(read()).toEqual([true, false]);
			expect(wrapper.find('.vc-table__th').classes()).not.toContain('has-drag-line');

			resizable.value = [true, true];
			await flush();
			expect(read()).toEqual([true, true]);
			wrapper.unmount();
		});

		it('移动端不支持', async () => {
			const tableRef = ref<any>();
			const wrapper = mount(() => (
				<MTable ref={tableRef} data={buildData()} resizable={[true, true]}>
					<MTableColumn label="名称" prop="name" />
				</MTable>
			), { attachTo: document.body });
			await flush();
			expect(tableRef.value.store.layout.resizable.value).toEqual([false, false]);
			wrapper.unmount();
		});
	});

	describe('行高', () => {
		it('没有调整过的行时走单值行高；之后 setRowHeight 只改所在的块，其它块不重渲染', async () => {
			const rendered: number[] = [];
			const { wrapper, tableRef } = mountTable({
				resizable: [true, false],
				rowHeight: 40,
				cellClass: ({ rowIndex }: any) => (rendered.push(rowIndex), '')
			});
			await flush();
			const { store } = tableRef.value;
			expect(store.layout.rowHeightVaries.value).toBe(false);
			expect(getGrids(wrapper)[1].style.gridAutoRows).toBe('40px');

			// 第一次调整：从单值切到逐行，所有块重渲染一次
			store.layout.setRowHeight(store.states.data[3], 50);
			await flush();
			expect(store.layout.rowHeightVaries.value).toBe(true);

			rendered.length = 0;
			store.layout.setRowHeight(store.states.data[1], 72);
			await flush();
			expect(getGrids(wrapper)[1].style.gridTemplateRows).toBe('72px');
			expect(getGrids(wrapper)[0].style.gridTemplateRows).toBe('40px');
			expect(new Set(rendered)).toEqual(new Set([1]));
			wrapper.unmount();
		});

		it('虚拟列表的预估尺寸计入拖动调整过的行高', async () => {
			const { wrapper, tableRef } = mountTable({ resizable: [true, false], rowHeight: 40, height: 200 });
			await flush();
			const { store } = tableRef.value;
			store.layout.setRowHeight(store.states.data[2], 90);
			await flush();
			const estimateSize = wrapper.findComponent({ name: 'vc-recycle-list' }).props('estimateSize') as any;
			expect(estimateSize({ row: store.states.list[2] })).toBe(90);
			expect(estimateSize({ row: store.states.list[1] })).toBe(40);
			wrapper.unmount();
		});

		it('预估尺寸不订阅调整过的行高：调整行高不会让行高函数对其它行重新求值', async () => {
			const rowHeight = vi.fn(() => 40);
			const { wrapper, tableRef } = mountTable({ data: buildData(50), resizable: [true, false], rowHeight, height: 200 });
			await flush();
			const { store } = tableRef.value;
			expect(rowHeight).toHaveBeenCalled();
			rowHeight.mockClear();

			// 一行渲染着、一行还没渲染：只有前者所在的块重新渲染，它的行高已调整过，不再问行高函数；
			// 预估尺寸在构建时调用，没有任何 effect 因它订阅行高，后者不会引起重估
			store.layout.setRowHeight(store.states.data[1], 60);
			store.layout.setRowHeight(store.states.data[40], 80);
			await flush();
			expect(rowHeight).not.toHaveBeenCalled();
			expect(getGrids(wrapper)[1].style.gridTemplateRows).toBe('60px');
			wrapper.unmount();
		});

		it('有主键时数据换成新对象后保留，已删除的行随之清理；关闭行高拖拽后清空', async () => {
			const data = ref(buildData());
			const resizable = ref<any>([true, false]);
			const tableRef = ref<any>();
			const wrapper = mount(() => (
				<Table ref={tableRef} data={data.value} primaryKey="id" resizable={resizable.value}>
					<TableColumn label="名称" prop="name" />
				</Table>
			), { attachTo: document.body });
			await flush();
			const { store } = tableRef.value;
			store.layout.setRowHeight(store.states.data[0], 66);
			store.layout.setRowHeight(store.states.data[3], 80);
			await flush();

			data.value = buildData(3);
			await flush();
			expect(getGrids(wrapper)[0].style.gridTemplateRows).toBe('66px');
			expect([...store.layout.rowHeights.keys()]).toEqual(['1']);

			resizable.value = [false, false];
			await flush();
			expect(store.layout.rowHeights.size).toBe(0);
			expect(getGrids(wrapper)[0].style.gridTemplateRows).toBe('');
			wrapper.unmount();
		});
	});

	describe('交互', () => {
		it('下缘为拖拽区：辅助线跟随，松开后写入行高并发出 row-resize', async () => {
			const onRowResize = vi.fn();
			const { wrapper, tableRef } = mountTable({ resizable: [true, false], rowHeight: 40, onRowResize });
			await flush();
			mockRects(wrapper);
			const cell = getCell(wrapper, 1);
			const proxy = wrapper.find('.vc-table__row-resize-proxy').element as HTMLElement;

			// 离下缘 10px：不是拖拽区
			mouse(cell, 'mousemove', 70);
			expect(cell.classList.contains('is-resize-zone')).toBe(false);
			mouse(cell, 'mousemove', 77);
			expect(cell.classList.contains('is-resize-zone')).toBe(true);

			mouse(cell, 'mousedown', 77);
			await flush();
			expect(proxy.style.display).not.toBe('none');
			expect(proxy.style.top).toBe('80px');
			expect(document.body.style.cursor).toBe('row-resize');

			mouse(document, 'mousemove', 107);
			expect(proxy.style.top).toBe('110px');
			mouse(document, 'mouseup', 107);
			await flush();

			expect(proxy.style.display).toBe('none');
			expect(document.body.style.cursor).toBe('');
			expect(getGrids(wrapper)[1].style.gridTemplateRows).toBe('70px');
			expect(onRowResize).toHaveBeenCalledTimes(1);
			expect(onRowResize).toHaveBeenCalledWith({ row: tableRef.value.store.states.data[1], rowIndex: 1, height: 70, oldHeight: 40 });
			wrapper.unmount();
		});

		it('数值提示：按下显示当前行高，拖动中跟随指针与辅助线，松开后隐藏', async () => {
			const { wrapper } = mountTable({ resizable: [true, false], rowHeight: 40 });
			await flush();
			mockRects(wrapper);
			expect(getLabel(wrapper)).toBe(null);

			mouse(getCell(wrapper, 1), 'mousedown', 77);
			await flush();
			expect(getLabel(wrapper)).toEqual({ text: '40px', x: '10px', y: '80px' });

			drag.fireMouse(document, 'mousemove', { clientX: 60, clientY: 107 });
			expect(getLabel(wrapper)).toEqual({ text: '70px', x: '60px', y: '110px' });
			// 不低于下限
			mouse(document, 'mousemove', 0);
			expect(getLabel(wrapper)).toMatchObject({ text: '24px', y: '64px' });

			mouse(document, 'mouseup', 0);
			await flush();
			expect(getLabel(wrapper)).toBe(null);
			expect(getGrids(wrapper)[1].style.gridTemplateRows).toBe('24px');
			wrapper.unmount();
		});

		it('最小 24px；行高没变时不发事件', async () => {
			const onRowResize = vi.fn();
			const { wrapper } = mountTable({ resizable: [true, false], rowHeight: 40, onRowResize });
			await flush();

			await dragEdge(wrapper, getCell(wrapper, 0), 38, 0);
			expect(getGrids(wrapper)[0].style.gridTemplateRows).toBe('24px');
			expect(onRowResize).toHaveBeenLastCalledWith(expect.objectContaining({ height: 24, oldHeight: 40 }));

			onRowResize.mockClear();
			await dragEdge(wrapper, getCell(wrapper, 2), 118, 118);
			expect(onRowResize).not.toHaveBeenCalled();
			wrapper.unmount();
		});

		it('合并格的下缘对应它跨过的最后一行', async () => {
			const onRowResize = vi.fn();
			const getSpan = ({ rowIndex, columnIndex }: any) => {
				if (columnIndex !== 0) return;
				if (rowIndex === 0) return [2, 1];
				if (rowIndex === 1) return [0, 0];
			};
			const { wrapper } = mountTable({ resizable: [true, false], rowHeight: 40, getSpan, onRowResize });
			await flush();
			const anchor = getCell(wrapper, 0);
			expect(anchor.getAttribute('aria-rowspan')).toBe('2');

			// 数值提示与事件一致：最后一行的行高，不是合并格的总高
			mockRects(wrapper);
			mouse(anchor, 'mousedown', 78);
			await flush();
			expect(getLabel(wrapper)).toMatchObject({ text: '40px', y: '80px' });
			mouse(document, 'mouseup', 78);

			await dragEdge(wrapper, anchor, 78, 98);
			expect(onRowResize).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 1, height: 60, oldHeight: 40 }));
			expect(getGrids(wrapper)[0].style.gridTemplateRows).toBe('40px 60px');
			wrapper.unmount();
		});

		it('开启整行拖拽排序时，在拖拽区按下只调整行高，随后的 click 被吞掉', async () => {
			const onStart = vi.fn();
			const onRowClick = vi.fn();
			const { wrapper } = mountTable({
				resizable: [true, false],
				rowHeight: 40,
				draggable: true,
				onBlockDragstart: onStart,
				onRowClick
			});
			await flush();
			const cell = getCell(wrapper, 1);
			mockRects(wrapper);
			mouse(cell, 'mousemove', 78);
			mouse(cell, 'mousedown', 78);
			mouse(document, 'mousemove', 120);
			mouse(document, 'mouseup', 120);
			// 浏览器在 mouseup 之后同一任务内派发 click
			cell.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			await flush();
			expect(onStart).not.toHaveBeenCalled();
			expect(onRowClick).not.toHaveBeenCalled();
			expect(getGrids(wrapper)[1].style.gridTemplateRows).toBe('82px');

			// 吞 click 只针对拖动之后的那一次
			await sleep(10);
			cell.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			expect(onRowClick).toHaveBeenCalledTimes(1);
			wrapper.unmount();
		});

		it('没开启行高拖拽时下缘不是拖拽区', async () => {
			const { wrapper } = mountTable({ resizable: true, rowHeight: 40 });
			await flush();
			mockRects(wrapper);
			const cell = getCell(wrapper, 0);
			mouse(cell, 'mousemove', 38);
			expect(cell.classList.contains('is-resize-zone')).toBe(false);
			wrapper.unmount();
		});
	});

	describe('列宽', () => {
		const mountColumns = async (props: Record<string, any> = {}) => {
			const onColumnResize = vi.fn();
			const { wrapper, tableRef } = mountTable({ resizable: true, border: true, onColumnResize, ...props });
			await flush();
			mockHeaderRects(wrapper);
			return {
				wrapper,
				tableRef,
				onColumnResize,
				th: getHeaderCell(wrapper),
				columns: () => tableRef.value.store.states.columns.map((column: any) => column.states),
				// 辅助线是否显示及其位置
				proxy: () => {
					const el = wrapper.find('.vc-table__column-resize-proxy').element as HTMLElement;
					return el.style.display === 'none' ? null : el.style.left;
				}
			};
		};

		it('右缘为拖拽区：辅助线跟随，松开后写入列宽并发出 update:columnLayout、column-resize', async () => {
			const events: string[] = [];
			const onUpdate = vi.fn(() => events.push('update'));
			const { wrapper, tableRef, th, onColumnResize, columns, proxy } = await mountColumns({
				'onUpdate:columnLayout': onUpdate
			});
			onColumnResize.mockImplementation(() => events.push('resize'));
			// 挂载时的首次发出不计
			onUpdate.mockClear();
			events.length = 0;

			// 离右缘 20px：不是拖拽区
			mouseX(th, 'mousemove', 80);
			expect(th.classList.contains('is-resize-zone')).toBe(false);
			mouseX(th, 'mousemove', 95);
			expect(th.classList.contains('is-resize-zone')).toBe(true);
			// 悬停只靠类名改光标，不改 body
			expect(document.body.style.cursor).toBe('');

			mouseX(th, 'mousedown', 95);
			await flush();
			expect(proxy()).toBe('100px');
			expect(document.body.style.cursor).toBe('col-resize');
			expect(tableRef.value.store.states.dragging).toBe(true);

			// 指针移出表头单元格，光标仍是 col-resize：body 带拖拽的公用类，其余元素一律继承 body 上的光标
			mouseX(document, 'mousemove', 150);
			expect(proxy()).toBe('155px');
			expect(document.body.style.getPropertyValue('cursor')).toBe('col-resize');
			expect(document.body.style.getPropertyPriority('cursor')).toBe('important');
			expect(document.body.classList.contains('vc-dragging')).toBe(true);
			mouseX(document, 'mouseup', 150);
			await flush();

			expect(proxy()).toBe(null);
			expect(document.body.style.cursor).toBe('');
			expect(document.body.classList.contains('vc-dragging')).toBe(false);
			expect(tableRef.value.store.states.dragging).toBe(false);
			expect(th.classList.contains('is-resize-zone')).toBe(false);
			expect(onColumnResize).toHaveBeenCalledTimes(1);
			expect(onColumnResize).toHaveBeenCalledWith({ column: expect.objectContaining({ prop: 'name' }), width: 155, oldWidth: 100 });
			expect(columns()[0]).toMatchObject({ width: 155, realWidth: 155, resized: true });
			// 新列宽先经 update:columnLayout 发出，再发出 column-resize
			expect(events).toEqual(['update', 'resize']);
			expect((onUpdate.mock.calls[0] as any[])[0][0]).toMatchObject({ key: 'name', width: 155 });
			// 拖过的列不再吸收剩余宽度，其它列照旧
			expect(columns()[1].resized).toBeFalsy();
			wrapper.unmount();
		});

		it('数值提示：固定在表头单元格的中线上，数值与 column-resize 一致', async () => {
			const { wrapper, th, onColumnResize } = await mountColumns();

			mouseX(th, 'mousedown', 95);
			await flush();
			expect(getLabel(wrapper)).toEqual({ text: '100px', x: '100px', y: '15px' });

			mouseX(document, 'mousemove', -100);
			expect(getLabel(wrapper)).toMatchObject({ text: '30px', x: '30px' });
			// 指针移出表头，提示仍在表头里
			mouseX(document, 'mousemove', 150, { clientY: 300 });
			expect(getLabel(wrapper)).toMatchObject({ text: '155px', x: '155px', y: '15px' });

			mouseX(document, 'mouseup', 150);
			await flush();
			expect(getLabel(wrapper)).toBe(null);
			expect(onColumnResize).toHaveBeenCalledWith(expect.objectContaining({ width: 155 }));
			wrapper.unmount();
		});

		it('松开后其余列在同一次渲染里分到剩余宽度，不等防抖的布局', async () => {
			const { wrapper, tableRef, th, columns } = await mountColumns();
			const root = wrapper.find('.vc-table').element as HTMLElement;
			Object.defineProperty(root, 'clientWidth', { value: 500, configurable: true });
			const update = vi.spyOn(tableRef.value.store.layout, 'updateColumnsWidth');

			mouseX(th, 'mousedown', 95);
			mouseX(document, 'mousemove', 150);
			mouseX(document, 'mouseup', 150);
			await nextTick();
			expect(columns().map((states: any) => states.realWidth)).toEqual([155, 345]);
			expect(root.style.getPropertyValue('--vc-table-columns')).toContain('155px');

			// 同一轮里多次改动只重算一次
			update.mockClear();
			tableRef.value.store.scheduleLayout();
			tableRef.value.store.scheduleLayout();
			await nextTick();
			expect(update).toHaveBeenCalledTimes(1);
			wrapper.unmount();
		});

		it('最小 30px；原地按下松开不发事件，也不标记为调整过', async () => {
			const { wrapper, th, onColumnResize, columns } = await mountColumns();

			mouseX(th, 'mousedown', 95);
			mouseX(document, 'mousemove', -100);
			mouseX(document, 'mouseup', -100);
			await flush();
			expect(onColumnResize).toHaveBeenLastCalledWith(expect.objectContaining({ width: 30, oldWidth: 100 }));

			onColumnResize.mockClear();
			mockHeaderRects(wrapper);
			const second = getHeaderCell(wrapper, 1);
			mouseX(second, 'mousedown', 195);
			mouseX(document, 'mouseup', 195);
			await flush();
			expect(onColumnResize).not.toHaveBeenCalled();
			expect(columns()[1].resized).toBeFalsy();
			wrapper.unmount();
		});

		it('只有可调整的叶子列：分组表头、resizable 为 false 的列不是拖拽区', async () => {
			const wrapper = mount(() => (
				<Table data={buildData()} resizable border>
					<TableColumn label="分组">
						<TableColumn label="名称" prop="name" />
						<TableColumn label="数值" prop="value" resizable={false} />
					</TableColumn>
				</Table>
			), { attachTo: document.body });
			await flush();
			const find = (label: string) => wrapper.findAll('.vc-table__th').find(item => item.text() === label)!.element as HTMLElement;
			const isZone = (el: HTMLElement) => {
				el.getBoundingClientRect = () => ({ top: 0, bottom: 30, height: 30, left: 0, right: 100, width: 100 }) as DOMRect;
				mouseX(el, 'mousemove', 95);
				return el.classList.contains('is-resize-zone');
			};
			expect(isZone(find('分组'))).toBe(false);
			expect(isZone(find('数值'))).toBe(false);
			expect(isZone(find('名称'))).toBe(true);
			wrapper.unmount();
		});

		it('悬停时只高亮被调整的表头格的右缘；按下后由辅助线接手，移开后清除', async () => {
			const { wrapper, th, proxy } = await mountColumns();
			const isEdge = () => th.classList.contains('is-resize-edge');

			mouseX(th, 'mousemove', 80);
			expect(isEdge()).toBe(false);
			mouseX(th, 'mousemove', 95);
			expect(isEdge()).toBe(true);
			mouseX(th, 'mousemove', 80);
			expect(isEdge()).toBe(false);

			mouseX(th, 'mousemove', 95);
			mouseX(th, 'mousedown', 95);
			await flush();
			expect(proxy()).toBe('100px');
			expect(isEdge()).toBe(false);
			mouseX(document, 'mouseup', 95);
			await flush();
			expect(isEdge()).toBe(false);

			mouseX(th, 'mousemove', 95);
			expect(isEdge()).toBe(true);
			await wrapper.find('.vc-table').trigger('mouseleave');
			expect(isEdge()).toBe(false);
			wrapper.unmount();
		});

		describe('越过边线', () => {
			// jsdom 没有 elementFromPoint
			const mockElementFromPoint = (el: Element | null) => {
				const fn = vi.fn(() => el);
				(document as any).elementFromPoint = fn;
				return fn;
			};

			afterEach(() => {
				delete (document as any).elementFromPoint;
			});

			it('边线右侧 4px 内仍调整左边的列：光标在指针所在的格子上，高亮在左边的格子上', async () => {
				const { wrapper, th, onColumnResize, proxy } = await mountColumns();
				const second = getHeaderCell(wrapper, 1);
				const query = mockElementFromPoint(th);

				// 离左缘较远：不查询
				mouseX(second, 'mousemove', 110);
				expect(query).not.toHaveBeenCalled();
				expect(second.classList.contains('is-resize-zone')).toBe(false);

				mouseX(second, 'mousemove', 103);
				expect(query).toHaveBeenCalledWith(99, 15);
				expect(second.classList.contains('is-resize-zone')).toBe(true);
				expect(second.classList.contains('is-resize-edge')).toBe(false);
				expect(th.classList.contains('is-resize-zone')).toBe(false);
				expect(th.classList.contains('is-resize-edge')).toBe(true);

				mouseX(second, 'mousedown', 103);
				await flush();
				expect(proxy()).toBe('100px');
				mouseX(document, 'mousemove', 153);
				mouseX(document, 'mouseup', 153);
				await flush();
				expect(onColumnResize).toHaveBeenCalledWith(expect.objectContaining({
					column: expect.objectContaining({ prop: 'name' }),
					width: 150,
					oldWidth: 100
				}));
				expect(second.classList.contains('is-resize-zone')).toBe(false);
				wrapper.unmount();
			});

			it('左边的格子只是被固定列盖住、右缘不在指针旁时不是拖拽区', async () => {
				const { wrapper, th } = await mountColumns();
				const second = getHeaderCell(wrapper, 1);
				mockElementFromPoint(th);
				th.getBoundingClientRect = () => ({ top: 0, bottom: 30, height: 30, left: 40, right: 140, width: 100 }) as DOMRect;

				mouseX(second, 'mousemove', 102);
				expect(second.classList.contains('is-resize-zone')).toBe(false);
				expect(th.classList.contains('is-resize-edge')).toBe(false);
				wrapper.unmount();
			});
		});

		it('在拖拽区原地按下松开不当作点击表头：不触发 header-click、不排序', async () => {
			const onHeaderClick = vi.fn();
			const { wrapper, th } = await mountColumns({ onHeaderClick });
			mouseX(th, 'mousedown', 95);
			mouseX(document, 'mouseup', 95);
			mouseX(th, 'click', 95);
			expect(onHeaderClick).not.toHaveBeenCalled();

			await sleep(10);
			mouseX(th, 'click', 95);
			expect(onHeaderClick).toHaveBeenCalledTimes(1);
			wrapper.unmount();
		});

		it('没开启列宽拖拽时右缘不是拖拽区', async () => {
			const { wrapper, th } = await mountColumns({ resizable: [true, false] });
			mouseX(th, 'mousemove', 95);
			expect(th.classList.contains('is-resize-zone')).toBe(false);
			wrapper.unmount();
		});

		it('只认主键；主键已松开却没收到 mouseup 时放弃这次调整', async () => {
			const { wrapper, th, onColumnResize, columns, proxy } = await mountColumns();

			mouseX(th, 'mousedown', 95, { button: 2, buttons: 2 });
			mouseX(document, 'mousemove', 150, { buttons: 2 });
			await flush();
			expect(proxy()).toBe(null);
			mouseX(document, 'mouseup', 150, { button: 2 });

			mouseX(th, 'mousedown', 95);
			mouseX(document, 'mousemove', 150);
			await flush();
			expect(proxy()).toBe('155px');
			// 右键菜单、原生拖拽等吞掉了 mouseup：此时的指针位置不作数
			mouseX(document, 'mousemove', 180, { buttons: 0 });
			await flush();
			expect(proxy()).toBe(null);
			expect(getLabel(wrapper)).toBe(null);
			expect(document.body.style.cursor).toBe('');

			mouseX(document, 'mousemove', 190);
			mouseX(document, 'mouseup', 190);
			expect(onColumnResize).not.toHaveBeenCalled();
			expect(columns()[0].resized).toBeFalsy();
			wrapper.unmount();
		});

		it('调整中阻止选中文本，不占用 document.onselectstart；卸载后不再跟踪', async () => {
			const { wrapper, th, onColumnResize } = await mountColumns();
			const own = () => {};
			document.onselectstart = own;

			mouseX(th, 'mousedown', 95);
			expect(drag.blocked('selectstart')).toBe(true);
			expect(drag.blocked('dragstart')).toBe(true);
			expect(document.onselectstart).toBe(own);

			wrapper.unmount();
			expect(drag.blocked('selectstart')).toBe(false);
			mouseX(document, 'mousemove', 150);
			mouseX(document, 'mouseup', 150);
			expect(onColumnResize).not.toHaveBeenCalled();
			document.onselectstart = null;
			document.body.style.cursor = '';
		});

		it('开启列拖拽时，在拖拽区按下只调整列宽，随后的 header-click 被吞掉', async () => {
			const onStart = vi.fn();
			const onHeaderClick = vi.fn();
			const { wrapper, th, onColumnResize } = await mountColumns({
				draggable: [false, true],
				onColumnDragstart: onStart,
				onHeaderClick
			});

			mouseX(th, 'mousemove', 95);
			mouseX(th, 'mousedown', 95);
			mouseX(document, 'mousemove', 150);
			mouseX(document, 'mouseup', 150);
			th.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			await flush();
			expect(onStart).not.toHaveBeenCalled();
			expect(onHeaderClick).not.toHaveBeenCalled();
			expect(onColumnResize).toHaveBeenCalledTimes(1);

			await sleep(10);
			th.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			expect(onHeaderClick).toHaveBeenCalledTimes(1);
			wrapper.unmount();
		});
	});

	it('关闭某一项时清掉它残留的拖拽区', async () => {
		const resizable = ref<any>([true, true]);
		const wrapper = mount(() => (
			<Table data={buildData()} primaryKey="id" resizable={resizable.value} rowHeight={40} border>
				<TableColumn label="名称" prop="name" />
				<TableColumn label="数值" prop="value" />
			</Table>
		), { attachTo: document.body });
		await flush();
		mockRects(wrapper);
		mockHeaderRects(wrapper);
		const cell = getCell(wrapper, 1);
		const th = getHeaderCell(wrapper);

		mouse(cell, 'mousemove', 78);
		expect(cell.classList.contains('is-resize-zone')).toBe(true);
		resizable.value = [false, true];
		await flush();
		expect(cell.classList.contains('is-resize-zone')).toBe(false);

		mouseX(th, 'mousemove', 95);
		expect(th.classList.contains('is-resize-zone')).toBe(true);
		resizable.value = [true, false];
		await flush();
		expect(th.classList.contains('is-resize-zone')).toBe(false);
		wrapper.unmount();
	});
});
