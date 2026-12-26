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

const buildData = (count = 3) => Array.from({ length: count }, (_, i) => ({
	id: i + 1,
	name: `条目 ${i + 1}`,
	value: i * 10
}));

const at = (rowIndex: number, columnIndex: number) => ({ rowIndex, columnIndex });

/**
 * 挂载表格
 * @param props Table props
 * @param columns 列；缺省为 custom 类型的数值列 + 普通列
 * @returns wrapper 与 Table 实例
 */
const mountTable = async (props: Record<string, any> = {}, columns?: () => any) => {
	const tableRef = ref<any>();
	const data = buildData();
	const wrapper = mount(() => (
		<Table ref={tableRef} data={data} primaryKey="id" {...props}>
			{
				columns
					? columns()
					: [
							<TableColumn type="custom" label="数值" prop="value" />,
							<TableColumn label="名称" prop="name" />
						]
			}
		</Table>
	), { attachTo: document.body });
	await flush();
	return { wrapper, vm: tableRef.value };
};

describe('table column types: 未注册的类型按普通列处理', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('getSheet 导出该列，columns[].type 保留类型名', async () => {
		const { wrapper, vm } = await mountTable();
		const sheet = vm.getSheet();
		expect(sheet.columns.map((column: any) => [column.prop, column.type])).toEqual([['value', 'custom'], ['name', 'default']]);
		expect(sheet.header).toEqual([['数值', '名称']]);
		expect(sheet.body).toEqual([['0', '条目 1'], ['10', '条目 2'], ['20', '条目 3']]);
		wrapper.unmount();
	});

	it('导出与复制使用列的 formatter', async () => {
		const { wrapper, vm } = await mountTable({ rangeSelectable: true }, () => [
			<TableColumn type="custom" label="数值" prop="value" formatter={({ row }: any) => `${row.value} 件`} />
		]);
		expect(vm.getSheet().body).toEqual([['0 件'], ['10 件'], ['20 件']]);
		const { range } = vm.store;
		range.select(at(0, 0));
		range.extend(at(1, 0));
		expect(range.getData()).toEqual([['0 件'], ['10 件']]);
		wrapper.unmount();
	});

	it('区域选择：可以从该列的单元格、表头发起', async () => {
		const { wrapper, vm } = await mountTable({ rangeSelectable: true });
		const { range } = vm.store;
		const press = (selector: string) => {
			const options = { bubbles: true, cancelable: true, button: 0, buttons: 1 };
			wrapper.find(selector).element.dispatchEvent(new MouseEvent('mousedown', options));
			document.dispatchEvent(new MouseEvent('mouseup', { ...options, buttons: 0 }));
		};
		press('.vc-table__tbody .vc-table__td[data-row="1"][data-column="0"]');
		expect(range.ranges).toEqual([{ start: at(1, 0), end: at(1, 0) }]);

		press('.vc-table__thead .vc-table__th');
		expect(range.ranges).toEqual([{ start: at(0, 0), end: at(2, 0) }]);
		wrapper.unmount();
	});

	it('列拖拽：该列可以拖动', async () => {
		const { wrapper, vm } = await mountTable({ draggable: [false, true] });
		const { drag, states } = vm.store;
		expect(states.columns.map((column: any) => drag.canDragColumn(column))).toEqual([true, true]);
		wrapper.unmount();
	});

	it('树形表格：该列在最前时为树形列，结构列不算', async () => {
		const data = [{ id: 1, name: '根', value: 1, children: [{ id: 2, name: '子', value: 2 }] }];
		const { wrapper, vm } = await mountTable({ data, defaultExpandAll: true }, () => [
			<TableColumn type="index" />,
			<TableColumn type="custom" label="数值" prop="value" />,
			<TableColumn label="名称" prop="name" />
		]);
		expect(vm.store.states.treeColumnIndex).toBe(1);
		expect(wrapper.find('.vc-table__tree-icon').element.closest('.vc-table__td')!.getAttribute('data-column')).toBe('1');
		wrapper.unmount();
	});

	it('columns 配置：没有 prop 的同类型列按 label 复用，插入新列不会错位', async () => {
		const create = (label: string) => ({ type: 'custom', label, renderCell: () => label });
		const columns = ref([create('A'), create('B')]);
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<Table ref={tableRef} data={buildData(1)} primaryKey="id" columns={columns.value} />
		), { attachTo: document.body });
		await flush();
		const idOf = (label: string) => tableRef.value.store.states.columns.find((column: any) => column.states.label === label).states.id;
		const mounted = [idOf('A'), idOf('B')];

		columns.value = [create('C'), ...columns.value];
		await flush();
		await sleep(30);
		await flush();
		expect([idOf('A'), idOf('B')]).toEqual(mounted);
		wrapper.unmount();
	});
});
