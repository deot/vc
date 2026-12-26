// @vitest-environment jsdom

import { nextTick, ref, shallowRef, toRaw } from 'vue';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { Table, TableColumn } from '@deot/vc-components';

const flush = async () => {
	await nextTick();
	await new Promise<void>(r => setTimeout(r, 0));
	await nextTick();
};

enableAutoUnmount(afterEach);

type Row = { id: number; group: string; wide?: boolean; removed?: boolean };

const buildRow = (id: number, group: string, options: Partial<Row> = {}): Row => ({ id, group, ...options });

/**
 * 按数据合并：第 1 列相邻同组的行纵向合并；wide 的行第 2、3 列横向合并；removed 的行剔除第 4 列
 * @param getRows 当前的行
 * @returns getSpan
 */
const createSpan = (getRows: () => Row[]) => ({ row, rowIndex, columnIndex }: any) => {
	const rows = getRows();
	if (columnIndex === 0) {
		if (rows[rowIndex - 1]?.group === row.group) return [0, 0];
		let count = 1;
		while (rows[rowIndex + count]?.group === row.group) count++;
		return [count, 1];
	}
	if (row.wide && columnIndex === 1) return { rowspan: 1, colspan: 2 };
	if (row.removed && columnIndex === 3) return [0, 0];
};

const PROPS = ['group', 'id', 'id', 'id'];

const mountTable = async (rows: Row[], options: Record<string, any> = {}) => {
	const { deep, ...rest } = options;
	const data = (deep ? ref(rows) : shallowRef(rows)) as { value: Row[] };
	const props = ref<any>({ getSpan: createSpan(() => data.value), ...rest });
	const columns = ref(PROPS.map((_, index) => index));
	const formatter = ({ row }: any) => `${row.group}-${row.id}`;
	const table = ref<any>();
	const wrapper = mount(() => (
		<Table ref={table} data={data.value} primaryKey="id" {...props.value}>
			{columns.value.map(index => <TableColumn key={index} label={`列 ${index}`} prop={PROPS[index]} formatter={formatter} />)}
		</Table>
	), { attachTo: document.body });
	await flush();

	const store = table.value.store;
	const blocks = () => toRaw(toRaw(store.states).list).slice() as any[];
	return { wrapper, data, props, columns, store, blocks, table };
};

/**
 * 表格的合并结果：渲染出来的格子、查询合并的方法与导出
 * @param context mountTable 的返回值
 * @returns 可比较的结果
 */
const getResult = (context: Awaited<ReturnType<typeof mountTable>>) => {
	const { wrapper, data, columns, store, table } = context;
	const attrs = ['data-row', 'data-column', 'aria-rowspan', 'aria-colspan'];
	const positions = data.value.flatMap((_, rowIndex) => columns.value.map((__, columnIndex) => [rowIndex, columnIndex]));
	return {
		grids: wrapper.findAll('.vc-table__body-wrapper .vc-table__grid').map(el => [el.attributes('data-row-start'), el.attributes('role')]),
		cells: wrapper.findAll('.vc-table__body-wrapper .vc-table__td').map((el) => {
			const { gridRow, gridColumn } = (el.element as HTMLElement).style;
			return [...attrs.map(name => el.attributes(name)), gridRow, gridColumn, el.text()];
		}),
		merges: positions.map(([rowIndex, columnIndex]) => store.block.getMergeAt(rowIndex, columnIndex)),
		rowMerges: data.value.map((_, rowIndex) => store.block.getMergesByRowIndex(rowIndex)),
		sheet: table.value.getSheet()
	};
};

const buildRows = () => [
	buildRow(1, 'a'),
	buildRow(2, 'a', { wide: true }),
	buildRow(3, 'b'),
	buildRow(4, 'c', { removed: true }),
	buildRow(5, 'c'),
	buildRow(6, 'c', { wide: true, removed: true }),
	buildRow(7, 'd', { wide: true })
];

describe('table merge blocks', () => {
	it.each([
		['plain', {}],
		['virtualized', { height: 2000, rowHeight: 40 }]
	])('matches a newly mounted table after each change: %s', async (_, options) => {
		const context = await mountTable(buildRows(), options);
		const { data, columns, props } = context;
		const expectSame = async (label: string) => {
			await flush();
			const fresh = await mountTable(data.value, options);
			fresh.columns.value = columns.value;
			fresh.props.value = { ...options, getSpan: props.value.getSpan };
			await flush();
			expect(getResult(context), label).toEqual(getResult(fresh));
			fresh.wrapper.unmount();
		};
		await expectSame('initial');

		const changes: Record<string, () => void> = {
			'append to the last group': () => (data.value = [...data.value, buildRow(8, 'd'), buildRow(9, 'e')]),
			'remove rows above': () => (data.value = data.value.slice(1)),
			'remove a row inside a group': () => (data.value = data.value.filter(row => row.id !== 5)),
			'insert on top': () => (data.value = [buildRow(10, 'b'), ...data.value]),
			'reverse': () => (data.value = [...data.value].reverse()),
			'change the group of a row': () => {
				data.value[1].group = data.value[0].group;
				data.value = [...data.value];
			},
			'change the spans of a kept row': () => {
				data.value[2].wide = !data.value[2].wide;
				data.value[3].removed = !data.value[3].removed;
				data.value = [...data.value];
			},
			'hide a column': () => (columns.value = [0, 1, 3]),
			'reorder columns': () => (columns.value = [0, 3, 2, 1]),
			'one group': () => {
				data.value.forEach(row => (row.group = 'x'));
				data.value = [...data.value];
			},
			'other rules': () => {
				const getSpan = ({ rowIndex, columnIndex }: any) => (columnIndex === 1 && rowIndex % 2 === 0 ? [2, 2] : [1, 1]);
				props.value = { ...options, getSpan };
				data.value = [...data.value];
			},
			'empty': () => (data.value = []),
			'back': () => (data.value = buildRows())
		};
		for (const label of Object.keys(changes)) {
			changes[label]();
			await expectSame(label);
		}
	});

	it('follows the rows when the array is sorted in place', async () => {
		const context = await mountTable([buildRow(3, 'b'), buildRow(1, 'a'), buildRow(2, 'a')], { deep: true });
		const { data } = context;
		const getSpans = () => getResult(context).cells.filter(([, column]) => column === '0').map(([row, , rowspan]) => [row, rowspan]);
		expect(getSpans()).toEqual([['0', undefined], ['1', '2']]);

		data.value.sort((a, b) => a.id - b.id);
		await flush();
		expect(getSpans()).toEqual([['0', '2'], ['2', undefined]]);
	});

	it('the same rows twice do not share a block', async () => {
		const context = await mountTable(buildRows(), { primaryKey: void 0 });
		const { data, blocks } = context;
		data.value = [...data.value, ...data.value.slice(0, 2)];
		await flush();
		expect(blocks().map(block => block.rowStart)).toEqual([0, 2, 3, 6, 7]);
		expect(new Set(blocks()).size).toBe(5);
		expect(getResult(context)).toEqual(getResult(await mountTable(data.value, { primaryKey: void 0 })));
	});

	it('merged blocks are kept while their rows stay together', async () => {
		const { data, blocks } = await mountTable(buildRows());
		const [a, b, c, d] = blocks();
		expect(blocks().map(block => block.rows.length)).toEqual([2, 1, 3, 1]);

		data.value = [...data.value, buildRow(8, 'e'), buildRow(9, 'e')];
		await flush();
		[a, b, c, d].forEach((block, i) => expect(blocks()[i]).toBe(block));

		// 移动：同一个块，行号跟着变
		data.value = data.value.slice(2);
		await flush();
		expect(blocks()[1]).toBe(c);
		expect(c.rowStart).toBe(1);

		// 行数变了：换成新的块，虚拟列表才会重新取尺寸
		const last = blocks()[3];
		data.value = [...data.value, buildRow(10, 'e')];
		await flush();
		expect(blocks()[3]).not.toBe(last);
		expect(blocks()[3].rows).toHaveLength(3);
	});
});
