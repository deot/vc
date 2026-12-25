// @vitest-environment jsdom

import { computed, h, nextTick, reactive, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { Table, TableColumn } from '@deot/vc-components';
import { Resize } from '@deot/helper-resize';

const flush = async () => {
	await nextTick();
	await new Promise<void>(r => setTimeout(r, 0));
	await nextTick();
};

const data = [
	{ id: 1, name: '条目 1', count: 1, info: { score: 1.5 } },
	{ id: 2, name: '条目 2', count: 2, info: { score: 2.25 } }
];

const columns = () => [
	<TableColumn label="名称" prop="name" />,
	<TableColumn label="数量" prop="count" />,
	<TableColumn label="得分" prop="info.score" />,
	<TableColumn label="操作" />
];

const mountTable = async (props: Record<string, any> = {}, render: () => any = columns) => {
	const tableRef = ref<any>();
	const wrapper = mount(() => (
		<Table ref={tableRef} data={data} primaryKey="id" showSummary {...props}>
			{render()}
		</Table>
	), { attachTo: document.body });
	await flush();
	const getRows = () => wrapper.findAll('.vc-table__footer .vc-table__tr')
		.map(row => row.findAll('.vc-table__td').map(cell => cell.text()));
	return { wrapper, tableRef, getRows };
};

describe('table summary', () => {
	afterEach(() => {
		document.body.innerHTML = '';
		vi.restoreAllMocks();
	});

	it('getSummary: one item per row, values are picked by prop', async () => {
		const { wrapper, getRows } = await mountTable({
			getSummary: ({ columns: list, data: rows }: any) => [
				{ count: rows.length, name: '本页', other: '多余字段' },
				{ name: '全部', count: list.length, info: { score: h('b', '912') } }
			]
		});
		expect(getRows()).toEqual([['本页', '2', '', ''], ['全部', '4', '912', '']]);
		expect(wrapper.find('.vc-table__footer b').exists()).toBe(true);
		const rows = wrapper.findAll('.vc-table__footer .vc-table__tr');
		expect(rows[0].find('.is-follow').exists()).toBe(false);
		expect(rows[1].findAll('.is-follow')).toHaveLength(4);
		// 每行各自为一个 grid，都从第 1 行排起
		rows.forEach(row => expect((row.find('.vc-table__td').element as HTMLElement).style.gridRow).toContain('1'));
		wrapper.unmount();
	});

	it('columns without prop: special columns are picked by type; an object is not a cell content', async () => {
		const { wrapper, getRows } = await mountTable({ getSummary: () => [{ index: '合计', info: { score: 4 } }] }, () => [
			<TableColumn type="index" />,
			<TableColumn label="信息" prop="info">{() => '-'}</TableColumn>,
			<TableColumn label="得分" prop="info.score" />,
			<TableColumn label="操作" />
		]);
		expect(getRows()).toEqual([['合计', '', '4', '']]);
		wrapper.unmount();
	});

	it('default sum: supports nested props, the label stays in the first column even without prop', async () => {
		const { wrapper, getRows } = await mountTable({}, () => [<TableColumn label="操作" />, ...columns().slice(0, 3)]);
		expect(getRows()).toEqual([['合计', '', '3', '3.75']]);
		wrapper.unmount();
	});

	it('default sum: missing paths are skipped', async () => {
		const { wrapper, getRows } = await mountTable({ data: [{ id: 1, name: 'a', count: 1 }, data[1]] }, () => [
			...columns().slice(0, 2),
			<TableColumn label="得分" prop="info.score">{() => '-'}</TableColumn>
		]);
		expect(getRows()).toEqual([['合计', '3', '2.25']]);
		wrapper.unmount();
	});

	it('default sum: reads refs, nested paths and keys with a dot, and follows their changes', async () => {
		const rows: any[] = [
			{ 'id': 0, 'price': ref(1.5), 'info': { score: 1 }, 'a.b': 1 },
			{ 'id': 1, 'price': computed(() => 2), 'info': ref({ score: ref(2) }), 'a.b': 2 },
			{ id: 2, price: null, a: { b: 4 } }
		];
		const { wrapper, tableRef } = await mountTable({ data: rows }, () => ['price', 'info.score', 'a.b'].map(prop => (
			<TableColumn label={prop} prop={prop}>{() => '-'}</TableColumn>
		)));
		const { sum } = tableRef.value.store.summary;
		expect(sum.value).toEqual({ price: 3.5, info: { score: 3 }, a: { b: 7 } });

		rows[0].price.value = 10;
		rows[1].info.value.score = 5;
		await flush();
		expect(sum.value).toEqual({ price: 12, info: { score: 6 }, a: { b: 7 } });
		wrapper.unmount();
	});

	it('getSummary: sum is the default sum, spread it to override some of the columns', async () => {
		const { wrapper, getRows } = await mountTable({
			getSummary: ({ sum }: any) => [{ ...sum, name: '总计' }, { ...sum, name: '平均', info: { score: sum.info.score / 2 } }]
		});
		expect(getRows()).toEqual([['总计', '3', '3.75', ''], ['平均', '3', '1.875', '']]);
		wrapper.unmount();
	});

	it('getSummary: only what it reads is a dependency', async () => {
		const visible = ref(true);
		const render = () => [<TableColumn label="名称" prop="name" />, visible.value && <TableColumn label="数量" prop="count" />];
		const lazy = vi.fn(() => [{ name: '合计', count: 9 }]);
		const { wrapper, getRows } = await mountTable({ getSummary: lazy }, render);
		const count = lazy.mock.calls.length;
		visible.value = false;
		await flush();
		expect(getRows()).toEqual([['合计']]);
		expect(lazy).toHaveBeenCalledTimes(count);
		wrapper.unmount();
	});

	it('no rows: the footer is not rendered', async () => {
		for (const result of [[], undefined, null]) {
			const { wrapper, tableRef } = await mountTable({ getSummary: () => result });
			expect(wrapper.find('.vc-table__footer-wrapper').exists()).toBe(false);
			expect(tableRef.value.getSheet().footer).toEqual([]);
			wrapper.unmount();
		}
	});

	it('updates with the state read by getSummary, reusing the same VNode across re-renders', async () => {
		const total = reactive({ rows: 1 });
		const node = h('b', '固定');
		const label = ref('a');
		const { wrapper, getRows } = await mountTable({
			getSummary: () => Array.from({ length: total.rows }, (_, i) => ({ name: node, count: i }))
		}, () => [<TableColumn label={label.value} prop="name" />, <TableColumn label="数量" prop="count" />]);
		expect(getRows()).toEqual([['固定', '0']]);
		total.rows = 3;
		label.value = 'b';
		await flush();
		expect(getRows()).toEqual([['固定', '0'], ['固定', '1'], ['固定', '2']]);
		total.rows = 1;
		await flush();
		expect(getRows()).toEqual([['固定', '0']]);
		wrapper.unmount();
	});

	it('fixed columns are sticky in every row', async () => {
		const { wrapper } = await mountTable({ getSummary: () => [{ name: 'a' }, { name: 'b' }] }, () => [
			<TableColumn label="名称" prop="name" fixed="left" width={100} />,
			<TableColumn label="数量" prop="count" />
		]);
		const cells = wrapper.findAll('.vc-table__footer .vc-table__td.is-fixed-left');
		expect(cells).toHaveLength(2);
		cells.forEach(cell => expect((cell.element as HTMLElement).style.position).toBe('sticky'));
		wrapper.unmount();
	});

	it('recomputes the body height when the footer height changes', async () => {
		const handlers = new Map<Element, () => void>();
		const on = Resize.on;
		vi.spyOn(Resize, 'on').mockImplementation(((el: Element, fn: () => void, ...rest: any[]) => {
			el.classList?.contains('vc-table__footer-wrapper') && handlers.set(el, fn);
			return (on as any).call(Resize, el, fn, ...rest);
		}) as any);
		const { wrapper, tableRef } = await mountTable({ height: 300 });
		const footer = wrapper.find('.vc-table__footer-wrapper').element as HTMLElement;
		const { states } = tableRef.value.layout;
		Object.defineProperty(wrapper.find('.vc-table').element, 'clientHeight', { configurable: true, value: 300 });
		const resize = async (height: number) => {
			Object.defineProperty(footer, 'offsetHeight', { configurable: true, value: height });
			handlers.get(footer)!();
			await flush();
		};
		await resize(44);
		expect(states.footerHeight).toBe(44);
		const { bodyHeight } = states;
		await resize(132);
		expect(states.footerHeight).toBe(132);
		expect(states.bodyHeight).toBe(bodyHeight - 88);
		wrapper.unmount();
	});

	it('recomputes the body height when the footer appears or is removed', async () => {
		const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
		Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
			configurable: true,
			get() {
				return this.classList.contains('vc-table__footer-wrapper') ? 44 : 0;
			}
		});
		try {
			const props = reactive({ height: 300, showSummary: false });
			const { wrapper, tableRef } = await mountTable(props);
			const { states } = tableRef.value.layout;
			expect(states.footerHeight).toBe(0);
			props.showSummary = true;
			await flush();
			expect(states.footerHeight).toBe(44);
			props.showSummary = false;
			await flush();
			expect(states.footerHeight).toBe(0);
			wrapper.unmount();
		} finally {
			Object.defineProperty(HTMLElement.prototype, 'offsetHeight', descriptor);
		}
	});

	it('getSheet exports every row; VNodes export their text, components are empty', async () => {
		const Custom = { render: () => h('i', 'x') };
		const { wrapper, tableRef } = await mountTable({
			getSummary: () => [
				{ name: '本页', count: h('span', ['共 ', h('b', 3), ' 项']) },
				{ name: '全部', count: h(Custom), info: { score: 9 } }
			]
		});
		expect(tableRef.value.getSheet().footer).toEqual([['本页', '共 3 项', '', ''], ['全部', '', '9', '']]);
		wrapper.unmount();
	});

	describe('getSummarySpan', () => {
		const getSummary = () => [
			{ name: '本页', count: 3, info: { score: 4 } },
			{ name: '全部', count: 86, info: { score: 9 } },
			{ name: '平均', count: 1 }
		];
		const getCells = (wrapper: any) => wrapper.findAll('.vc-table__footer .vc-table__td').map((cell: any) => {
			const { gridRow, gridColumn } = cell.element.style;
			return [cell.text(), gridRow, gridColumn];
		});

		it('merges columns: one row per grid, covered cells are dropped', async () => {
			const getSummarySpan = vi.fn(({ columnIndex }: any) => (columnIndex === 0 ? [1, 2] : undefined));
			const { wrapper } = await mountTable({ getSummary, getSummarySpan });
			expect(wrapper.findAll('.vc-table__footer .vc-table__tr')).toHaveLength(3);
			expect(getCells(wrapper).slice(0, 3)).toEqual([
				['本页', '1 / span 1', '1 / span 2'],
				['4', '1 / span 1', '3 / span 1'],
				['', '1 / span 1', '4 / span 1']
			]);
			const [context] = getSummarySpan.mock.calls.find(([v]: any) => v.rowIndex === 1 && v.columnIndex === 2)!;
			expect(context.row.name).toBe('全部');
			expect(context.column.prop).toBe('info.score');
			wrapper.unmount();
		});

		it('merges rows: the merged rows share one grid, the rest stay separate', async () => {
			const { wrapper } = await mountTable({
				getSummary,
				getSummarySpan: ({ rowIndex, columnIndex }: any) => (rowIndex === 0 && columnIndex === 3 ? { rowspan: 2 } : undefined)
			});
			const grids = wrapper.findAll('.vc-table__footer .vc-table__grid');
			expect(grids.map(grid => grid.classes().includes('vc-table__tr-group'))).toEqual([true, false]);
			expect(grids[0].findAll('.vc-table__td')).toHaveLength(7);
			expect(getCells(wrapper)[3]).toEqual(['', '1 / span 2', '4 / span 1']);
			expect(getCells(wrapper)[4]).toEqual(['全部', '2 / span 1', '1 / span 1']);
			expect(getCells(wrapper)[7]).toEqual(['平均', '1 / span 1', '1 / span 1']);
			wrapper.unmount();
		});

		it('applies to the default sum row and does not affect the body', async () => {
			const { wrapper } = await mountTable({ getSummarySpan: ({ columnIndex }: any) => (columnIndex === 0 ? [1, 2] : undefined) });
			expect(getCells(wrapper).map(([text]: any) => text)[0]).toBe('合计');
			expect(getCells(wrapper)).toHaveLength(3);
			expect(wrapper.findAll('.vc-table__body-wrapper .vc-table__td')).toHaveLength(8);
			wrapper.unmount();
		});

		it('merged fixed columns stick by the outer edge', async () => {
			const span = ({ columnIndex }: any) => ([0, 3].includes(columnIndex) ? [1, 2] : undefined);
			const { wrapper } = await mountTable({ getSummarySpan: span }, () => [
				<TableColumn label="A" prop="name" fixed="left" width={100} />,
				<TableColumn label="B" prop="count" fixed="left" width={100} />,
				<TableColumn label="C" width={900} />,
				<TableColumn label="D" fixed="right" width={80} />,
				<TableColumn label="E" fixed="right" width={60} />
			]);
			const left = wrapper.find('.vc-table__footer .vc-table__td.is-fixed-left');
			const right = wrapper.find('.vc-table__footer .vc-table__td.is-fixed-right');
			expect((left.element as HTMLElement).style.left).toBe('0px');
			expect(left.classes()).toContain('is-fixed-left-tail');
			expect((right.element as HTMLElement).style.right).toBe('0px');
			expect(right.classes()).toContain('is-fixed-right-head');
			wrapper.unmount();
		});

		it('getSheet: merges follow the header and body rows and are cropped by the exported columns', async () => {
			const { wrapper, tableRef } = await mountTable({
				getSummary,
				getSummarySpan: ({ rowIndex, columnIndex }: any) => {
					if (columnIndex === 0) return [1, 3];
					if (rowIndex === 0 && columnIndex === 3) return [3, 1];
				}
			}, () => [<TableColumn type="index" />, ...columns().slice(0, 3)]);
			const { footer, merges } = tableRef.value.getSheet();
			// 锚点（序号列）没有内容：三列里导出的两列合并为空
			expect(footer).toEqual([['', '', '4'], ['', '', ''], ['', '', '']]);
			expect(merges).toEqual([
				{ rowIndex: 3, columnIndex: 0, rowspan: 1, colspan: 2 },
				{ rowIndex: 3, columnIndex: 2, rowspan: 3, colspan: 1 },
				{ rowIndex: 4, columnIndex: 0, rowspan: 1, colspan: 2 },
				{ rowIndex: 5, columnIndex: 0, rowspan: 1, colspan: 2 }
			]);
			wrapper.unmount();
		});

		it('getSheet: the default sum text stays in the first exported column when merged', async () => {
			const { wrapper, tableRef } = await mountTable({
				getSummarySpan: ({ columnIndex }: any) => (columnIndex === 0 ? [1, 2] : undefined)
			}, () => [<TableColumn type="index" />, ...columns().slice(0, 2)]);
			expect(tableRef.value.getSheet().footer).toEqual([['合计', '3']]);
			wrapper.unmount();
		});
	});
});
