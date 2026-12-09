// @vitest-environment jsdom

import { MTable, MTableColumn, Table, TableColumn } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { vi } from 'vitest';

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

describe('table/row-resize', () => {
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
});
