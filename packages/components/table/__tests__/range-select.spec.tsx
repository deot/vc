// @vitest-environment jsdom

import { Table, TableColumn } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { h, nextTick, ref } from 'vue';
import { toHTML, toText } from '../store/modules/range';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));

const flush = async () => {
	await nextTick();
	await sleep(0);
	await nextTick();
};

const buildData = (count = 5) => Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `条目 ${i + 1}`, value: i, info: { code: `c${i}` } }));

const at = (rowIndex: number, columnIndex: number) => ({ rowIndex, columnIndex });
const range = (start: [number, number], end: [number, number]) => ({ start: at(...start), end: at(...end) });

/**
 * 三列：名称 / 数值 / 编码（嵌套 prop）
 * @param props Table props
 * @param columns 自定义列
 * @returns wrapper、Table 实例的 ref、事件记录
 */
const mountTable = (props: Record<string, any> = {}, columns?: () => any) => {
	const tableRef = ref<any>();
	const changes: any[] = [];
	const updates: any[] = [];
	const wrapper = mount(() => (
		<Table
			ref={tableRef}
			data={buildData()}
			primaryKey="id"
			rangeSelectable
			onRangeChange={(e: any) => changes.push(e)}
			{...{ 'onUpdate:ranges': (v: any) => updates.push(v) }}
			{...props}
		>
			{
				columns
					? columns()
					: [
							<TableColumn label="名称" prop="name" />,
							<TableColumn label="数值" prop="value" />,
							<TableColumn label="编码" prop="info.code" />
						]
			}
		</Table>
	), { attachTo: document.body });
	const getRange = () => tableRef.value.store.range;
	return { wrapper, tableRef, getRange, changes, updates };
};

describe('table range select: model', () => {
	it('select / extend keep the direction, commit emits once', async () => {
		const { getRange, changes, updates, wrapper } = mountTable();
		await flush();
		const model = getRange();

		model.select(at(2, 1));
		model.extend(at(0, 0));
		expect(model.ranges).toEqual([range([2, 1], [0, 0])]);
		// 拖动中不发事件
		expect(changes).toHaveLength(0);

		model.commit();
		model.commit();
		expect(changes).toEqual([{ ranges: [range([2, 1], [0, 0])] }]);
		expect(updates).toEqual([[range([2, 1], [0, 0])]]);

		// Ctrl/Cmd：追加一个区域；Shift 扩展作用于最后一个
		model.select(at(4, 2), true);
		model.extend(at(3, 2));
		expect(model.ranges).toEqual([range([2, 1], [0, 0]), range([4, 2], [3, 2])]);
		wrapper.unmount();
	});

	it('clamps to the bounds', async () => {
		const { getRange, wrapper } = mountTable();
		await flush();
		const model = getRange();
		model.select(at(1, 1));
		model.extend(at(99, 99));
		expect(model.ranges).toEqual([range([1, 1], [4, 2])]);
		wrapper.unmount();
	});

	it('expands over merged cells until stable', async () => {
		// (1, 0) 纵向合并 3 行；(3, 1) 横向合并 2 列
		const getSpan = ({ rowIndex, columnIndex }: any) => {
			if (columnIndex === 0 && rowIndex === 1) return [3, 1];
			if (columnIndex === 1 && rowIndex === 3) return [1, 2];
		};
		const { getRange, tableRef, wrapper } = mountTable({ getSpan });
		await flush();
		const model = getRange();
		const { block } = tableRef.value.store;

		expect(block.getMergeAt(2, 0)).toEqual({ rowIndex: 1, columnIndex: 0, rowspan: 3, colspan: 1 });
		expect(block.getMergeAt(1, 0)).toEqual({ rowIndex: 1, columnIndex: 0, rowspan: 3, colspan: 1 });
		expect(block.getMergeAt(3, 2)).toEqual({ rowIndex: 3, columnIndex: 1, rowspan: 1, colspan: 2 });
		expect(block.getMergeAt(0, 0)).toBe(null);

		// 碰到 (1..3, 0) -> 扩到第 3 行，又碰到 (3, 1..2) -> 扩到第 2 列
		model.select(at(0, 1));
		model.extend(at(1, 0));
		expect(model.ranges).toEqual([range([0, 2], [3, 0])]);

		// 按下合并格：整块选中
		model.select(at(2, 0));
		expect(model.ranges).toEqual([range([1, 0], [3, 0])]);
		wrapper.unmount();
	});

	it('selects columns / rows / all', async () => {
		const { getRange, wrapper } = mountTable();
		await flush();
		const model = getRange();

		model.selectColumns(2, 1);
		expect(model.ranges).toEqual([range([0, 2], [4, 1])]);
		model.selectRows(1, 3, 'append');
		expect(model.ranges).toEqual([range([0, 2], [4, 1]), range([1, 0], [3, 2])]);
		model.selectAll();
		expect(model.ranges).toEqual([range([0, 0], [4, 2])]);
		model.clear();
		expect(model.ranges).toEqual([]);
		wrapper.unmount();
	});

	it('moves the active cell, extends and jumps', async () => {
		const getSpan = ({ rowIndex, columnIndex }: any) => {
			if (columnIndex === 1 && rowIndex === 1) return [2, 1];
		};
		const { getRange, wrapper } = mountTable({ getSpan });
		await flush();
		const model = getRange();

		model.select(at(0, 1));
		model.move(1, 0);
		// 进入合并格：整块
		expect(model.ranges).toEqual([range([1, 1], [2, 1])]);
		expect(model.anchor).toEqual(at(1, 1));
		// 从合并格向下：越过整块
		model.move(1, 0);
		expect(model.ranges).toEqual([range([3, 1], [3, 1])]);

		model.move(0, 1, { extend: true });
		expect(model.ranges).toEqual([range([3, 1], [3, 2])]);
		model.move(1, 0, { extend: true, jump: true });
		expect(model.ranges).toEqual([range([3, 1], [4, 2])]);

		model.move(0, -1, { jump: true });
		expect(model.ranges).toEqual([range([3, 0], [3, 0])]);
		// 边缘：不动
		model.move(0, -1);
		expect(model.ranges).toEqual([range([3, 0], [3, 0])]);
		wrapper.unmount();
	});

	it('marks cells: inside, edges, active', async () => {
		const { getRange, wrapper } = mountTable();
		await flush();
		const model = getRange();

		expect(model.getCellClass(0, 0)).toEqual([]);
		model.select(at(1, 0));
		model.extend(at(3, 1));
		expect([...model.getCellClass(1, 0)].sort()).toEqual(['is-range', 'is-range-active', 'is-range-left', 'is-range-top']);
		expect([...model.getCellClass(2, 1)].sort()).toEqual(['is-range', 'is-range-right']);
		expect([...model.getCellClass(2, 0)].sort()).toEqual(['is-range', 'is-range-left']);
		expect([...model.getCellClass(3, 1)].sort()).toEqual(['is-range', 'is-range-bottom', 'is-range-right']);
		expect(model.getCellClass(0, 0)).toEqual([]);
		expect(model.getCellClass(2, 2)).toEqual([]);
		// 合并格横跨区域的边：按格子覆盖的范围算
		expect([...model.getCellClass(0, 0, 4, 2)].sort()).toEqual(
			['is-range', 'is-range-active', 'is-range-bottom', 'is-range-left', 'is-range-right']
		);
		// 下边贴着最后一行：外框不盖边线
		model.extend(at(4, 1));
		expect([...model.getCellClass(4, 1)].sort()).toEqual(['is-range', 'is-range-bottom', 'is-range-last-row', 'is-range-right']);
		expect([...model.getCellClass(3, 1)].sort()).toEqual(['is-range', 'is-range-right']);
		wrapper.unmount();
	});

	it('moves the last-row marker when rows are appended without changing the ranges', async () => {
		// 原地追加（替换整个 data 会清空区域）
		const data = ref(buildData());
		const { getRange, changes, wrapper } = mountTable({ data: data.value });
		await flush();
		getRange().select(at(4, 1));
		getRange().commit();
		const cell = () => wrapper.find('.vc-table__td[data-row="4"][data-column="1"]').classes();
		expect(cell()).toContain('is-range-last-row');

		data.value.push(buildData(6)[5]);
		await flush();
		expect(getRange().rowCount).toBe(6);
		expect(cell()).toContain('is-range-bottom');
		expect(cell()).not.toContain('is-range-last-row');
		// 区域没变：不再发事件
		expect(changes).toHaveLength(1);
		wrapper.unmount();
	});

	it('marks the left edge next to the left fixed columns, also beside a merged fixed cell', async () => {
		const { getRange, wrapper } = mountTable(
			{ getSpan: ({ rowIndex, columnIndex }: any) => (columnIndex === 0 && rowIndex < 2 ? (rowIndex ? [0, 0] : [2, 1]) : undefined) },
			() => [
				<TableColumn label="名称" prop="name" fixed="left" width={100} />,
				<TableColumn label="数值" prop="value" width={100} />,
				<TableColumn label="编码" prop="info.code" width={100} />
			]
		);
		await flush();
		const classes = (row: number, column: number) => wrapper.find(`.vc-table__td[data-row="${row}"][data-column="${column}"]`).classes();

		getRange().select(at(0, 1));
		getRange().extend(at(1, 2));
		expect(classes(0, 1)).toContain('is-range-after-fixed');
		expect(classes(1, 1)).toContain('is-range-after-fixed');
		expect(classes(1, 2)).not.toContain('is-range-after-fixed');

		// 左边不在固定列旁；从固定列开始的区域跨过交界处时也没有左边
		getRange().select(at(3, 2));
		expect(classes(0, 1)).not.toContain('is-range-after-fixed');
		expect(classes(3, 2)).not.toContain('is-range-after-fixed');
		getRange().select(at(3, 0));
		getRange().extend(at(3, 1));
		expect(classes(3, 1)).toContain('is-range');
		expect(classes(3, 1)).not.toContain('is-range-after-fixed');
		wrapper.unmount();
	});

	it('is off without rangeSelectable', async () => {
		const { getRange, wrapper } = mountTable({ rangeSelectable: false });
		await flush();
		const model = getRange();
		model.select(at(0, 0));
		expect(model.getCellClass(0, 0)).toEqual([]);
		wrapper.unmount();
	});

	it('reads the data for copying', async () => {
		const formatter = ({ row }: any) => `#${row.value}`;
		const vnodeFormatter = ({ row }: any) => h('b', row.name);
		const { getRange, wrapper } = mountTable({}, () => [
			<TableColumn type="selection" />,
			<TableColumn type="index" />,
			<TableColumn label="名称" prop="name" formatter={vnodeFormatter} />,
			<TableColumn label="数值" prop="value" formatter={formatter} />,
			<TableColumn label="编码" prop="info.code" />,
			<TableColumn label="信息" prop="info" />,
			<TableColumn label="空" prop="missing" />
		]);
		await flush();
		const model = getRange();

		model.select(at(0, 0));
		model.extend(at(1, 6));
		// 选择、序号列不复制；VNode 的 formatter 退回原值；对象转 JSON；缺失为空
		expect(model.getData()).toEqual([
			['条目 1', '#0', 'c0', '{"code":"c0"}', ''],
			['条目 2', '#1', 'c1', '{"code":"c1"}', '']
		]);

		// 多区域同行：列取并集
		model.select(at(2, 2));
		model.extend(at(3, 2));
		model.select(at(2, 4), true);
		model.extend(at(3, 4));
		expect(model.getData()).toEqual([['条目 3', 'c2'], ['条目 4', 'c3']]);

		// 同列：行取并集
		model.select(at(0, 3));
		model.select(at(4, 3), true);
		expect(model.getData()).toEqual([['#0'], ['#4']]);

		// 行列都不对齐：只取最后一个区域
		model.select(at(0, 2));
		model.select(at(3, 4), true);
		expect(model.getData()).toEqual([['c3']]);
		wrapper.unmount();
	});

	it('copies merged cells once', async () => {
		const getSpan = ({ rowIndex, columnIndex }: any) => {
			if (columnIndex === 0 && rowIndex === 0) return [2, 2];
		};
		const { getRange, wrapper } = mountTable({ getSpan });
		await flush();
		const model = getRange();
		model.select(at(0, 0));
		model.extend(at(1, 2));
		expect(model.getData()).toEqual([['条目 1', '', 'c0'], ['', '', 'c1']]);
		wrapper.unmount();
	});

	it('serializes as TSV and HTML', () => {
		const data = [['a', 'b\tc'], ['"q"', 'x\ny'], ['<i>&', '']];
		expect(toText(data)).toBe('a\t"b\tc"\n"""q"""\t"x\ny"\n<i>&\t');
		expect(toHTML(data)).toBe(
			'<table><tbody>'
			+ '<tr><td>a</td><td>b\tc</td></tr>'
			+ '<tr><td>&quot;q&quot;</td><td>x<br>y</td></tr>'
			+ '<tr><td>&lt;i&gt;&amp;</td><td></td></tr>'
			+ '</tbody></table>'
		);
	});
});

describe('table range select: sync', () => {
	it('emits nothing while the table unmounts (columns leave one by one)', async () => {
		const show = ref(true);
		const tableRef = ref<any>();
		const changes: any[] = [];
		const columnUpdates: any[] = [];
		const wrapper = mount(() => (show.value && (
			<Table
				ref={tableRef}
				data={buildData()}
				primaryKey="id"
				rangeSelectable
				onRangeChange={(e: any) => changes.push(e)}
				{...{ 'onUpdate:columnLayout': (v: any) => columnUpdates.push(v) }}
			>
				<TableColumn label="名称" prop="name" />
				<TableColumn label="数值" prop="value" />
				<TableColumn label="编码" prop="info.code" />
			</Table>
		)), { attachTo: document.body });
		await flush();
		const model = tableRef.value.store.range;
		model.select(at(1, 1));
		model.extend(at(2, 2));
		model.commit();
		changes.length = 0;
		columnUpdates.length = 0;

		show.value = false;
		await flush();
		expect(changes).toEqual([]);
		expect(columnUpdates).toEqual([]);
		wrapper.unmount();
	});

	it('clamps when rows shrink, drops ranges out of bounds, clears when data is replaced', async () => {
		const data = ref(buildData());
		const tableRef = ref<any>();
		const changes: any[] = [];
		const wrapper = mount(() => (
			<Table ref={tableRef} data={data.value} primaryKey="id" rangeSelectable onRangeChange={(e: any) => changes.push(e)}>
				<TableColumn label="名称" prop="name" />
				<TableColumn label="数值" prop="value" />
			</Table>
		), { attachTo: document.body });
		await flush();
		const model = tableRef.value.store.range;

		model.select(at(1, 0));
		model.extend(at(3, 1));
		model.select(at(4, 0), true);
		model.commit();
		changes.length = 0;

		// 原地删除：钳到边界，整块越界的区域丢弃
		data.value.splice(3, 2);
		await flush();
		expect(model.ranges).toEqual([range([1, 0], [2, 1])]);
		expect(changes).toEqual([{ ranges: [range([1, 0], [2, 1])] }]);

		// 换了数组实例：清空
		data.value = buildData(3);
		await flush();
		expect(model.ranges).toEqual([]);
		expect(changes.at(-1)).toEqual({ ranges: [] });
		wrapper.unmount();
	});

	it('keeps ranges when columns shrink inside the bounds', async () => {
		const visible = ref(true);
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<Table ref={tableRef} data={buildData()} primaryKey="id" rangeSelectable>
				<TableColumn label="名称" prop="name" />
				<TableColumn label="数值" prop="value" />
				{ visible.value && <TableColumn label="编码" prop="info.code" /> }
			</Table>
		), { attachTo: document.body });
		await flush();
		const model = tableRef.value.store.range;
		model.select(at(0, 1));
		model.extend(at(1, 2));
		visible.value = false;
		await flush();
		expect(model.ranges).toEqual([range([0, 1], [1, 1])]);
		wrapper.unmount();
	});

	it('v-model:ranges: initial value survives the column collection, echo emits nothing', async () => {
		const ranges = ref<any[]>([range([3, 2], [1, 1])]);
		// 数据放在渲染函数外：回写 ranges 会让父组件重渲染，内联的 buildData() 会换数据实例而清空区域
		const data = buildData();
		const tableRef = ref<any>();
		const changes: any[] = [];
		const wrapper = mount(() => (
			<Table
				ref={tableRef}
				data={data}
				primaryKey="id"
				rangeSelectable
				ranges={ranges.value}
				onRangeChange={(e: any) => changes.push(e)}
				{...{ 'onUpdate:ranges': (v: any) => (ranges.value = v) }}
			>
				<TableColumn label="名称" prop="name" />
				<TableColumn label="数值" prop="value" />
				<TableColumn label="编码" prop="info.code" />
			</Table>
		), { attachTo: document.body });
		await flush();
		const model = tableRef.value.store.range;
		expect(model.ranges).toEqual([range([3, 2], [1, 1])]);
		expect(model.anchor).toEqual(at(3, 2));
		expect(changes).toHaveLength(0);

		model.select(at(0, 0));
		model.commit();
		await flush();
		expect(ranges.value).toEqual([range([0, 0], [0, 0])]);
		expect(changes).toHaveLength(1);

		// 外部写入
		ranges.value = [range([4, 0], [4, 2])];
		await flush();
		expect(model.ranges).toEqual([range([4, 0], [4, 2])]);
		expect(changes).toHaveLength(1);
		wrapper.unmount();
	});
});

// ---------------------------------------------------------------------
// 指针交互：jsdom 没有排版，按每行 40px、每列 100px 摆放；表体可见范围为 (0, 0) - (300, 200)
// ---------------------------------------------------------------------
const ROW = 40;
const COLUMN = 100;
const BODY = { top: 0, left: 0, right: 300, bottom: 200, width: 300, height: 200 };

const point = (rowIndex: number, columnIndex: number) => ({
	clientX: columnIndex * COLUMN + COLUMN / 2,
	clientY: rowIndex * ROW + ROW / 2
});

const mockLayout = () => {
	const rect = HTMLElement.prototype.getBoundingClientRect;
	const clientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
	const elementsFromPoint = (document as any).elementsFromPoint;
	HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
		// 表头不吸顶，在表体之上；dock 为空
		if (this.classList.contains('vc-table__header-wrapper')) return { ...BODY, top: -40, bottom: 0, height: 40 } as DOMRect;
		if (this.classList.contains('vc-table__bottom')) return { ...BODY, top: 200, bottom: 200, height: 0 } as DOMRect;
		return { ...BODY } as DOMRect;
	};
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => BODY.width });
	(document as any).elementsFromPoint = (x: number, y: number) => {
		const cell = document.querySelector(
			`.vc-table__tbody .vc-table__td[data-row="${Math.floor(y / ROW)}"][data-column="${Math.floor(x / COLUMN)}"]`
		);
		return cell ? [cell, document.body] : [document.body];
	};
	return () => {
		HTMLElement.prototype.getBoundingClientRect = rect;
		clientWidth ? Object.defineProperty(HTMLElement.prototype, 'clientWidth', clientWidth) : delete (HTMLElement.prototype as any).clientWidth;
		(document as any).elementsFromPoint = elementsFromPoint;
	};
};

const cellOf = (wrapper: any, rowIndex: number, columnIndex: number) => {
	return wrapper.find(`.vc-table__tbody .vc-table__td[data-row="${rowIndex}"][data-column="${columnIndex}"]`).element as HTMLElement;
};

const press = (el: Element, rowIndex: number, columnIndex: number, init: MouseEventInit = {}) => {
	const options = { bubbles: true, cancelable: true, button: 0, buttons: 1, ...point(rowIndex, columnIndex), ...init };
	el.dispatchEvent(new MouseEvent('mousedown', options));
};

const moveTo = async (clientX: number, clientY: number) => {
	window.dispatchEvent(new MouseEvent('mousemove', { cancelable: true, buttons: 1, clientX, clientY }));
	await sleep(30);
};

const release = async () => {
	window.dispatchEvent(new MouseEvent('mouseup', {}));
	await flush();
};

const rangeClasses = (el: HTMLElement) => Array.from(el.classList).filter(name => name.startsWith('is-range')).sort();

describe('table range select: pointer', () => {
	let restore: () => void;
	beforeEach(() => {
		restore = mockLayout();
	});
	afterEach(() => {
		restore();
	});

	it('press selects and commits, drag extends frame by frame, release commits once more', async () => {
		const clicks: any[] = [];
		const { wrapper, getRange, changes } = mountTable({ onCellClick: (e: any) => clicks.push(e) });
		await flush();

		const start = cellOf(wrapper, 0, 0);
		press(start, 0, 0);
		expect(getRange().ranges).toEqual([range([0, 0], [0, 0])]);
		expect(changes).toHaveLength(1);
		// 局部刷新：不等重渲染
		expect(rangeClasses(start)).toEqual([
			'is-range', 'is-range-active', 'is-range-bottom', 'is-range-first-row', 'is-range-left', 'is-range-right', 'is-range-top'
		]);
		expect(start.getAttribute('aria-selected')).toBe('true');

		const target = point(2, 1);
		await moveTo(target.clientX - 30, target.clientY);
		await moveTo(target.clientX, target.clientY);
		expect(getRange().ranges).toEqual([range([0, 0], [2, 1])]);
		expect(document.body.style.getPropertyValue('--vc-dragging-cursor')).toBe('cell');
		// 拖动中不发事件
		expect(changes).toHaveLength(1);
		expect(rangeClasses(cellOf(wrapper, 1, 1))).toEqual(['is-range', 'is-range-right']);
		expect(rangeClasses(cellOf(wrapper, 2, 1))).toEqual(['is-range', 'is-range-bottom', 'is-range-right']);
		expect(rangeClasses(start)).toEqual(['is-range', 'is-range-active', 'is-range-first-row', 'is-range-left', 'is-range-top']);

		// 往回拖：离开区域的格子去掉类名
		await moveTo(point(1, 0).clientX, point(1, 0).clientY);
		expect(rangeClasses(cellOf(wrapper, 2, 1))).toEqual([]);
		expect(cellOf(wrapper, 2, 1).hasAttribute('aria-selected')).toBe(false);

		// 拖动之后紧随的 click 被吞掉
		window.dispatchEvent(new MouseEvent('mouseup', {}));
		cellOf(wrapper, 1, 0).click();
		expect(clicks).toHaveLength(0);
		await flush();
		expect(changes).toEqual([{ ranges: [range([0, 0], [0, 0])] }, { ranges: [range([0, 0], [1, 0])] }]);
		expect(document.body.style.getPropertyValue('--vc-dragging-cursor')).toBe('');
		wrapper.unmount();
	});

	it('release in the same frame as the last move still reaches the pointer', async () => {
		const { wrapper, getRange, changes } = mountTable();
		await flush();
		press(cellOf(wrapper, 0, 0), 0, 0);
		await moveTo(point(1, 1).clientX, point(1, 1).clientY);
		expect(getRange().ranges).toEqual([range([0, 0], [1, 1])]);
		// 最后一段移动与松开之间没有动画帧
		const target = point(3, 2);
		window.dispatchEvent(new MouseEvent('mousemove', { cancelable: true, buttons: 1, ...target }));
		window.dispatchEvent(new MouseEvent('mouseup', {}));
		expect(getRange().ranges).toEqual([range([0, 0], [3, 2])]);
		await flush();
		expect(changes.at(-1)).toEqual({ ranges: [range([0, 0], [3, 2])] });
		wrapper.unmount();
	});

	it('clamps the pointer into the visible body: dragging past the edges reaches the last row / column', async () => {
		const { wrapper, getRange } = mountTable();
		await flush();
		press(cellOf(wrapper, 1, 1), 1, 1);
		await moveTo(5000, 5000);
		expect(getRange().ranges).toEqual([range([1, 1], [4, 2])]);
		await moveTo(-5000, -5000);
		expect(getRange().ranges).toEqual([range([1, 1], [0, 0])]);
		await release();
		wrapper.unmount();
	});

	it('shift extends from the anchor, ctrl / cmd appends a range', async () => {
		const { wrapper, getRange } = mountTable();
		await flush();
		press(cellOf(wrapper, 1, 1), 1, 1);
		await release();
		press(cellOf(wrapper, 3, 2), 3, 2, { shiftKey: true });
		await release();
		expect(getRange().ranges).toEqual([range([1, 1], [3, 2])]);
		press(cellOf(wrapper, 0, 0), 0, 0, { metaKey: true });
		await release();
		expect(getRange().ranges).toEqual([range([1, 1], [3, 2]), range([0, 0], [0, 0])]);
		press(cellOf(wrapper, 4, 0), 4, 0, { ctrlKey: true });
		await release();
		expect(getRange().ranges).toHaveLength(3);
		wrapper.unmount();
	});

	it('ctrl + press (macOS right click) appends without the context menu, later right clicks stay normal', async () => {
		const menus: any[] = [];
		const { wrapper, getRange } = mountTable({ onCellContextmenu: (e: any) => menus.push(e) });
		await flush();
		press(cellOf(wrapper, 0, 0), 0, 0);
		await release();

		const cell = cellOf(wrapper, 2, 1);
		press(cell, 2, 1, { ctrlKey: true });
		const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, ctrlKey: true, ...point(2, 1) });
		cell.dispatchEvent(menu);
		await release();
		expect(menu.defaultPrevented).toBe(true);
		expect(menus).toHaveLength(0);
		expect(getRange().ranges).toEqual([range([0, 0], [0, 0]), range([2, 1], [2, 1])]);

		const next = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, ...point(2, 1) });
		cell.dispatchEvent(next);
		expect(next.defaultPrevented).toBe(false);
		expect(menus).toHaveLength(1);
		wrapper.unmount();
	});

	it('ignores interactive elements, non-default columns and a disabled table', async () => {
		const { wrapper, getRange } = mountTable({}, () => [
			<TableColumn type="selection" />,
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="链接" formatter={() => <a href="#x" class="link">x</a>} />
		]);
		await flush();
		press(cellOf(wrapper, 0, 0), 0, 0);
		await release();
		press(wrapper.find('.vc-table__tbody .link').element, 0, 2);
		await release();
		expect(getRange().ranges).toEqual([]);
		wrapper.unmount();

		const other = mountTable({ rangeSelectable: false });
		await flush();
		press(cellOf(other.wrapper, 0, 0), 0, 0);
		await release();
		expect(other.getRange().ranges).toEqual([]);
		other.wrapper.unmount();
	});

	it('with whole-row dragging, cells go to range selection and rows drag only from the handle', async () => {
		const drops: any[] = [];
		const { wrapper, getRange } = mountTable({ draggable: true, onBlockDragstart: (e: any) => drops.push(e) }, () => [
			<TableColumn type="drag" />,
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="数值" prop="value" />
		]);
		await flush();
		expect(wrapper.find('.vc-table__tbody .is-draggable').exists()).toBe(false);

		press(cellOf(wrapper, 0, 1), 0, 1);
		await moveTo(point(1, 2).clientX, point(1, 2).clientY);
		await moveTo(point(2, 2).clientX, point(2, 2).clientY);
		await release();
		expect(getRange().ranges).toEqual([range([0, 1], [2, 2])]);
		expect(drops).toHaveLength(0);

		// 把手：整行拖拽
		const handle = wrapper.find('.vc-table__tbody .vc-table__drag-handle').element;
		press(handle, 0, 0);
		await moveTo(point(0, 0).clientX, point(0, 0).clientY + 30);
		await moveTo(point(0, 0).clientX, point(0, 0).clientY + 60);
		await release();
		expect(drops).toHaveLength(1);
		expect(getRange().ranges).toEqual([range([0, 1], [2, 2])]);
		wrapper.unmount();
	});

	it('paints external changes and renders the classes on re-render', async () => {
		const ranges = ref<any[]>([]);
		const data = buildData();
		const tableRef = ref<any>();
		const stripe = ref(false);
		const wrapper = mount(() => (
			<Table ref={tableRef} data={data} primaryKey="id" rangeSelectable ranges={ranges.value} stripe={stripe.value}>
				<TableColumn label="名称" prop="name" />
				<TableColumn label="数值" prop="value" />
			</Table>
		), { attachTo: document.body });
		await flush();
		ranges.value = [range([1, 0], [2, 1])];
		await flush();
		expect(rangeClasses(cellOf(wrapper, 1, 0))).toEqual(['is-range', 'is-range-active', 'is-range-left', 'is-range-top']);

		// 块重渲染：类名由渲染给出，与刷新的一致
		stripe.value = true;
		await flush();
		expect(rangeClasses(cellOf(wrapper, 1, 0))).toEqual(['is-range', 'is-range-active', 'is-range-left', 'is-range-top']);
		expect(rangeClasses(cellOf(wrapper, 2, 1))).toEqual(['is-range', 'is-range-bottom', 'is-range-right']);
		expect(cellOf(wrapper, 2, 1).classList.contains('is-striped')).toBe(false);
		expect(cellOf(wrapper, 1, 1).classList.contains('is-striped')).toBe(true);
		expect(wrapper.find('.vc-table').attributes('role')).toBe('grid');
		expect(cellOf(wrapper, 0, 0).getAttribute('role')).toBe('gridcell');
		wrapper.unmount();
	});
});

const headerOf = (wrapper: any, columnIndex: number) => {
	return wrapper.find(`.vc-table__header-wrapper .vc-table__th[data-column="${columnIndex}"]`).element as HTMLElement;
};

const mousedown = (el: Element, init: MouseEventInit = {}) => {
	el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, ...init }));
};

describe('table range select: header and index column', () => {
	let restore: () => void;
	beforeEach(() => {
		restore = mockLayout();
	});
	afterEach(() => {
		restore();
	});

	const withIndex = () => [
		<TableColumn type="index" label="#" />,
		<TableColumn label="名称" prop="name" />,
		<TableColumn label="数值" prop="value" />,
		<TableColumn label="编码" prop="info.code" />
	];

	it('header press selects the column, shift extends, ctrl / cmd appends; header and index cells highlight', async () => {
		const { wrapper, getRange, changes } = mountTable({}, withIndex);
		await flush();
		mousedown(headerOf(wrapper, 2));
		await release();
		expect(getRange().ranges).toEqual([range([0, 2], [4, 2])]);
		expect(changes).toHaveLength(1);
		expect(headerOf(wrapper, 2).classList.contains('is-range-column')).toBe(true);
		expect(headerOf(wrapper, 1).classList.contains('is-range-column')).toBe(false);
		// 序号格：所在行与区域相交时高亮，但不算选中
		expect(rangeClasses(cellOf(wrapper, 3, 0))).toEqual(['is-range-row']);
		expect(cellOf(wrapper, 3, 0).hasAttribute('aria-selected')).toBe(false);

		mousedown(headerOf(wrapper, 3), { shiftKey: true });
		await release();
		expect(getRange().ranges).toEqual([range([0, 2], [4, 3])]);
		mousedown(headerOf(wrapper, 1), { metaKey: true });
		await release();
		expect(getRange().ranges).toEqual([range([0, 2], [4, 3]), range([0, 1], [4, 1])]);
		expect(headerOf(wrapper, 1).classList.contains('is-range-column')).toBe(true);

		// 回到单格：表头与序号格的高亮跟着收起
		press(cellOf(wrapper, 1, 1), 1, 1);
		await release();
		expect(headerOf(wrapper, 2).classList.contains('is-range-column')).toBe(false);
		expect(headerOf(wrapper, 1).classList.contains('is-range-column')).toBe(true);
		expect(rangeClasses(cellOf(wrapper, 3, 0))).toEqual([]);
		expect(rangeClasses(cellOf(wrapper, 1, 0))).toEqual(['is-range-row']);
		wrapper.unmount();
	});

	it('header drag extends columns by the pointer x', async () => {
		const { wrapper, getRange, tableRef } = mountTable({}, withIndex);
		await flush();
		const offsets = tableRef.value.store.layout.columnOffsets.value;
		mousedown(headerOf(wrapper, 1), { clientX: offsets[1] + 5, clientY: -20 });
		await moveTo(offsets[1] + 20, -20);
		await moveTo(offsets[3] + 5, -20);
		expect(getRange().ranges).toEqual([range([0, 1], [4, 3])]);
		await moveTo(offsets[0] + 5, -20);
		expect(getRange().ranges).toEqual([range([0, 1], [4, 0])]);
		await release();
		wrapper.unmount();
	});

	it('group header selects all its leaves', async () => {
		const { wrapper, getRange } = mountTable({}, () => [
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="分组">
				<TableColumn label="数值" prop="value" />
				<TableColumn label="编码" prop="info.code" />
			</TableColumn>
		]);
		await flush();
		const group = wrapper.findAll('.vc-table__header-wrapper .vc-table__th')
			.find(th => th.text().includes('分组'))!.element as HTMLElement;
		mousedown(group);
		await release();
		expect(getRange().ranges).toEqual([range([0, 1], [4, 2])]);
		wrapper.unmount();
	});

	it('index cells select rows (drag extends), the index header selects all', async () => {
		const { wrapper, getRange } = mountTable({}, withIndex);
		await flush();
		press(cellOf(wrapper, 1, 0), 1, 0);
		expect(getRange().ranges).toEqual([range([1, 0], [1, 3])]);
		await moveTo(point(3, 2).clientX, point(3, 2).clientY - 30);
		await moveTo(point(3, 2).clientX, point(3, 2).clientY);
		expect(getRange().ranges).toEqual([range([1, 0], [3, 3])]);
		await release();

		press(cellOf(wrapper, 4, 0), 4, 0, { shiftKey: true });
		await release();
		expect(getRange().ranges).toEqual([range([1, 0], [4, 3])]);

		mousedown(headerOf(wrapper, 0));
		await release();
		expect(getRange().ranges).toEqual([range([0, 0], [4, 3])]);
		wrapper.unmount();
	});

	it('sortable-by-drag headers: a plain press goes to column drag and the click selects; a modified press selects', async () => {
		const { wrapper, getRange } = mountTable({ draggable: [false, true] });
		await flush();
		mousedown(headerOf(wrapper, 1));
		expect(getRange().ranges).toEqual([]);
		window.dispatchEvent(new MouseEvent('mouseup', {}));
		headerOf(wrapper, 1).click();
		expect(getRange().ranges).toEqual([range([0, 1], [4, 1])]);

		mousedown(headerOf(wrapper, 2), { shiftKey: true });
		await release();
		expect(getRange().ranges).toEqual([range([0, 1], [4, 2])]);
		wrapper.unmount();
	});
});

const keydown = (key: string, init: KeyboardEventInit = {}, target: Element = document.body) => {
	const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
	target.dispatchEvent(e);
	return e;
};

const copyEvent = () => {
	const written: Record<string, string> = {};
	const e = new Event('copy', { bubbles: true, cancelable: true });
	Object.defineProperty(e, 'clipboardData', { value: { setData: (type: string, value: string) => (written[type] = value) } });
	return { e, written };
};

describe('table range select: keyboard and copy', () => {
	let restore: () => void;
	beforeEach(() => {
		restore = mockLayout();
	});
	afterEach(() => {
		restore();
	});

	it('arrows move, shift extends, ctrl / cmd jumps, tab wraps, mod + a selects all, esc clears', async () => {
		const { wrapper, getRange, changes } = mountTable();
		await flush();
		press(cellOf(wrapper, 1, 1), 1, 1);
		await release();
		changes.length = 0;

		expect(keydown('ArrowDown').defaultPrevented).toBe(true);
		expect(getRange().ranges).toEqual([range([2, 1], [2, 1])]);
		expect(changes).toHaveLength(1);
		keydown('ArrowRight', { shiftKey: true });
		keydown('ArrowDown', { shiftKey: true });
		expect(getRange().ranges).toEqual([range([2, 1], [3, 2])]);
		keydown('ArrowUp', { metaKey: true });
		expect(getRange().ranges).toEqual([range([0, 1], [0, 1])]);
		keydown('ArrowLeft', { ctrlKey: true, shiftKey: true });
		expect(getRange().ranges).toEqual([range([0, 1], [0, 0])]);

		keydown('ArrowRight');
		keydown('ArrowRight');
		keydown('Tab');
		expect(getRange().ranges).toEqual([range([1, 0], [1, 0])]);
		keydown('Tab', { shiftKey: true });
		expect(getRange().ranges).toEqual([range([0, 2], [0, 2])]);

		keydown('a', { metaKey: true });
		expect(getRange().ranges).toEqual([range([0, 0], [4, 2])]);
		expect(keydown('Escape').defaultPrevented).toBe(true);
		expect(getRange().ranges).toEqual([]);
		// 没有区域时方向键交还页面
		expect(keydown('ArrowDown').defaultPrevented).toBe(false);
		wrapper.unmount();
	});

	it('tab on the last cell lets the focus move on', async () => {
		const { wrapper, getRange } = mountTable();
		await flush();
		press(cellOf(wrapper, 4, 2), 4, 2);
		await release();
		expect(keydown('Tab').defaultPrevented).toBe(false);
		expect(getRange().ranges).toEqual([range([4, 2], [4, 2])]);
		wrapper.unmount();
	});

	it('inactive after pressing elsewhere; editable targets keep their keys', async () => {
		const input = document.createElement('input');
		document.body.appendChild(input);
		const { wrapper, getRange } = mountTable();
		await flush();
		press(cellOf(wrapper, 1, 1), 1, 1);
		await release();

		expect(keydown('ArrowDown', {}, input).defaultPrevented).toBe(false);
		expect(getRange().ranges).toEqual([range([1, 1], [1, 1])]);

		mousedown(document.body);
		// 键盘订阅在 mousedown 之后的微任务里撤掉（浏览器里下一个 keydown 总在其后）
		await nextTick();
		expect(keydown('ArrowDown').defaultPrevented).toBe(false);
		expect(keydown('a', { metaKey: true }).defaultPrevented).toBe(false);
		expect(getRange().ranges).toEqual([range([1, 1], [1, 1])]);
		input.remove();
		wrapper.unmount();
	});

	it('copy writes TSV + HTML and emits range-copy; listeners may override', async () => {
		const copies: any[] = [];
		const { wrapper } = mountTable({
			onRangeCopy: (payload: any) => {
				copies.push(payload);
				payload.event.clipboardData.setData('text/plain', 'custom');
			}
		});
		await flush();
		press(cellOf(wrapper, 0, 0), 0, 0);
		await release();
		press(cellOf(wrapper, 1, 1), 1, 1, { shiftKey: true });
		await release();

		const { e, written } = copyEvent();
		document.dispatchEvent(e);
		expect(e.defaultPrevented).toBe(true);
		expect(copies).toHaveLength(1);
		expect(copies[0].data).toEqual([['条目 1', '0'], ['条目 2', '1']]);
		expect(copies[0].ranges).toEqual([range([0, 0], [1, 1])]);
		expect(written['text/html']).toBe(toHTML([['条目 1', '0'], ['条目 2', '1']]));
		expect(written['text/plain']).toBe('custom');

		// 按在别处后不接管复制
		mousedown(document.body);
		const other = copyEvent();
		document.dispatchEvent(other.e);
		expect(other.e.defaultPrevented).toBe(false);
		expect(copies).toHaveLength(1);
		wrapper.unmount();
	});

	it('mod + c triggers the copy event through execCommand', async () => {
		const copies: any[] = [];
		const execCommand = (document as any).execCommand;
		let written: Record<string, string> = {};
		(document as any).execCommand = (command: string) => {
			if (command !== 'copy') return false;
			const copy = copyEvent();
			written = copy.written;
			document.dispatchEvent(copy.e);
			return true;
		};
		const { wrapper } = mountTable({ onRangeCopy: (payload: any) => copies.push(payload) });
		await flush();
		press(cellOf(wrapper, 2, 1), 2, 1);
		await release();
		expect(keydown('c', { metaKey: true }).defaultPrevented).toBe(true);
		expect(copies).toHaveLength(1);
		expect(written['text/plain']).toBe('2');
		(document as any).execCommand = execCommand;
		wrapper.unmount();
	});
});
