// @vitest-environment jsdom

import { Table, TableColumn } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));

const flush = async () => {
	await nextTick();
	await sleep(0);
	await nextTick();
};

const buildData = (count = 4) => Array.from({ length: count }, (_, i) => ({
	id: i + 1,
	group: `分组 ${Math.floor(i / 2) + 1}`,
	name: `条目 ${i + 1}`,
	value: i * 10,
	info: { code: `c${i}` }
}));

/**
 * 挂载表格
 * @param props Table props
 * @param columns 列
 * @returns wrapper 与 getSheet
 */
const mountTable = async (props: Record<string, any>, columns: () => any) => {
	const tableRef = ref<any>();
	const wrapper = mount(() => (
		<Table ref={tableRef} data={buildData()} primaryKey="id" {...props}>
			{columns()}
		</Table>
	), { attachTo: document.body });
	await flush();
	return { wrapper, tableRef, getSheet: (options?: any) => tableRef.value.getSheet(options) };
};

describe('table getSheet', () => {
	it('exports default columns: header, body, column info; formatter text, raw values, slot-only columns are empty', async () => {
		const { wrapper, getSheet } = await mountTable({}, () => [
			<TableColumn type="selection" />,
			<TableColumn type="index" label="序号" />,
			<TableColumn label="名称" prop="name" width={120} align="center" />,
			<TableColumn label="数值" prop="value" formatter={({ row }: any) => `${row.value} 元`} />,
			<TableColumn label="编码" prop="info.code" />,
			<TableColumn label="操作">{{ default: () => <button>编辑</button> }}</TableColumn>
		]);
		const sheet = getSheet();
		expect(sheet.columns.map((column: any) => [column.prop, column.label, column.type])).toEqual([
			['name', '名称', 'default'],
			['value', '数值', 'default'],
			['info.code', '编码', 'default'],
			[undefined, '操作', 'default']
		]);
		expect(sheet.columns[0].align).toBe('center');
		expect(sheet.columns[0].width).toBe(120);
		expect(sheet.header).toEqual([['名称', '数值', '编码', '操作']]);
		expect(sheet.body).toEqual([
			['条目 1', '0 元', 'c0', ''],
			['条目 2', '10 元', 'c1', ''],
			['条目 3', '20 元', 'c2', ''],
			['条目 4', '30 元', 'c3', '']
		]);
		expect(sheet.footer).toEqual([]);
		expect(sheet.merges).toEqual([]);
		wrapper.unmount();
	});

	it('index: true adds the index column with its numbers', async () => {
		const { wrapper, getSheet } = await mountTable({}, () => [
			<TableColumn type="index" />,
			<TableColumn type="index" label="序号" index={10} />,
			<TableColumn label="名称" prop="name" />
		]);
		const sheet = getSheet({ index: true });
		expect(sheet.header).toEqual([['#', '序号', '名称']]);
		expect(sheet.body.map((row: string[]) => row.slice(0, 2))).toEqual([['1', '10'], ['2', '11'], ['3', '12'], ['4', '13']]);
		expect(sheet.columns.map((column: any) => column.type)).toEqual(['index', 'index', 'default']);
		wrapper.unmount();
	});

	it('multi-level headers become header merges', async () => {
		const { wrapper, getSheet } = await mountTable({}, () => [
			<TableColumn type="index" />,
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="详情">
				<TableColumn label="数值" prop="value" />
				<TableColumn label="编码" prop="info.code" />
			</TableColumn>
		]);
		const sheet = getSheet();
		expect(sheet.header).toEqual([['名称', '详情', ''], ['', '数值', '编码']]);
		expect(sheet.merges).toEqual([
			{ rowIndex: 0, columnIndex: 0, rowspan: 2, colspan: 1 },
			{ rowIndex: 0, columnIndex: 1, rowspan: 1, colspan: 2 }
		]);
		expect(sheet.body[0]).toEqual(['条目 1', '0', 'c0']);
		// 带上序号列：序号表头跨两行
		expect(getSheet({ index: true }).merges[0]).toEqual({ rowIndex: 0, columnIndex: 0, rowspan: 2, colspan: 1 });
		wrapper.unmount();
	});

	it('get-span merges: rows counted after the header, covered cells empty, zero spans empty', async () => {
		// 分组列两行合并；第 4 行的数值格归零剔除
		const getSpan = ({ rowIndex, columnIndex }: any) => {
			if (columnIndex === 0) return rowIndex % 2 === 0 ? [2, 1] : [0, 0];
			if (rowIndex === 3 && columnIndex === 2) return [0, 0];
		};
		const { wrapper, getSheet } = await mountTable({ getSpan }, () => [
			<TableColumn label="分组" prop="group" />,
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="数值" prop="value" />
		]);
		const sheet = getSheet();
		expect(sheet.body).toEqual([
			['分组 1', '条目 1', '0'],
			['', '条目 2', '10'],
			['分组 2', '条目 3', '20'],
			['', '条目 4', '']
		]);
		expect(sheet.merges).toEqual([
			{ rowIndex: 1, columnIndex: 0, rowspan: 2, colspan: 1 },
			{ rowIndex: 3, columnIndex: 0, rowspan: 2, colspan: 1 }
		]);
		wrapper.unmount();
	});

	it('scope selected: only checked rows; a merge keeps its anchor text and shrinks to the exported rows', async () => {
		const getSpan = ({ rowIndex, columnIndex }: any) => {
			if (columnIndex === 1) return rowIndex === 0 ? [3, 1] : rowIndex < 3 ? [0, 0] : [1, 1];
		};
		const { wrapper, tableRef, getSheet } = await mountTable({ getSpan }, () => [
			<TableColumn type="selection" />,
			<TableColumn label="分组" prop="group" />,
			<TableColumn label="名称" prop="name" />
		]);
		const data = tableRef.value.store.states.data;
		tableRef.value.toggleRowSelection(data[2], true);
		tableRef.value.toggleRowSelection(data[1], true);
		tableRef.value.toggleRowSelection(data[3], true);
		await flush();
		const sheet = getSheet({ scope: 'selected' });
		// 按表格中的顺序；第 1 行（锚点）未勾选，文本仍取锚点格
		expect(sheet.body).toEqual([['分组 1', '条目 2'], ['', '条目 3'], ['分组 2', '条目 4']]);
		expect(sheet.merges).toEqual([{ rowIndex: 1, columnIndex: 0, rowspan: 2, colspan: 1 }]);
		wrapper.unmount();
	});

	it('scope range: rows and columns of the ranges, header cropped, no footer', async () => {
		const { wrapper, getSheet } = await mountTable({
			rangeSelectable: true,
			showSummary: true,
			ranges: [{ start: { rowIndex: 1, columnIndex: 2 }, end: { rowIndex: 2, columnIndex: 3 } }]
		}, () => [
			<TableColumn type="index" />,
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="详情">
				<TableColumn label="数值" prop="value" />
				<TableColumn label="编码" prop="info.code" />
			</TableColumn>
		]);
		const sheet = getSheet({ scope: 'range' });
		expect(sheet.header).toEqual([['详情', ''], ['数值', '编码']]);
		expect(sheet.body).toEqual([['10', 'c1'], ['20', 'c2']]);
		expect(sheet.merges).toEqual([{ rowIndex: 0, columnIndex: 0, rowspan: 1, colspan: 2 }]);
		expect(sheet.footer).toEqual([]);
		// 全表时有合计行
		expect(getSheet().footer).toHaveLength(1);
		wrapper.unmount();
	});

	it('scope range without ranges exports nothing', async () => {
		const { wrapper, getSheet } = await mountTable({ rangeSelectable: true }, () => [<TableColumn label="名称" prop="name" />]);
		expect(getSheet({ scope: 'range' })).toEqual({ columns: [], header: [], body: [], footer: [], merges: [] });
		wrapper.unmount();
	});

	it('tree: visible rows by default, scope all includes collapsed children; formatter gets level, value, label', async () => {
		const data = [
			{
				id: 1,
				name: '根 1',
				value: 1,
				children: [
					{ id: 11, name: '子 1-1', value: 2 },
					{ id: 12, name: '子 1-2', value: 3, children: [{ id: 121, name: '孙', value: 4 }] }
				]
			},
			{ id: 2, name: '根 2', value: 5 }
		];
		const contexts: any[] = [];
		const formatter = (context: any) => {
			contexts.push(context);
			if (context.column.prop === 'name') return `${'  '.repeat(context.level)}${context.label}`;
		};
		const { wrapper, getSheet } = await mountTable({ data }, () => [
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="数值" prop="value" />
		]);
		expect(getSheet({ formatter }).body).toEqual([['根 1', '1'], ['根 2', '5']]);
		expect(getSheet({ scope: 'all', formatter }).body).toEqual([
			['根 1', '1'],
			['  子 1-1', '2'],
			['  子 1-2', '3'],
			['    孙', '4'],
			['根 2', '5']
		]);
		const last = contexts.find(context => context.row.id === 121 && context.column.prop === 'value');
		expect(last).toMatchObject({ rowIndex: 3, columnIndex: 1, level: 2, value: 4, label: '4' });
		wrapper.unmount();
	});

	it('formatter: strings and numbers are used, anything else keeps the label', async () => {
		const { wrapper, getSheet } = await mountTable({}, () => [
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="数值" prop="value" />
		]);
		const sheet = getSheet({
			formatter: ({ value, rowIndex, columnIndex }: any) => {
				if (columnIndex === 1) return rowIndex === 0 ? null : value * 2;
			}
		});
		expect(sheet.body.map((row: string[]) => row[1])).toEqual(['0', '20', '40', '60']);
		expect(sheet.body[0][0]).toBe('条目 1');
		wrapper.unmount();
	});

	it('footer: the default label goes to the first exported column; get-summary values map to the exported columns', async () => {
		const { wrapper, getSheet } = await mountTable({ showSummary: true }, () => [
			<TableColumn type="index" />,
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="数值" prop="value" />
		]);
		expect(getSheet().footer).toEqual([['合计', '60']]);
		expect(getSheet({ index: true }).footer).toEqual([['合计', '', '60']]);
		wrapper.unmount();

		const custom = await mountTable({ showSummary: true, getSummary: () => [{ index: '总', name: '-', value: 999 }] }, () => [
			<TableColumn type="index" />,
			<TableColumn label="名称" prop="name" />,
			<TableColumn label="数值" prop="value" />
		]);
		expect(custom.getSheet().footer).toEqual([['-', '999']]);
		custom.wrapper.unmount();
	});
});
