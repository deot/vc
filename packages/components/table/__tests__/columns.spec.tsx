// @vitest-environment jsdom

import { MTable, Table, TableColumn } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { h, nextTick, ref } from 'vue';
import { vi } from 'vitest';

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));

const flush = async () => {
	await nextTick();
	await sleep(0);
	await nextTick();
};

// 写回列布局后有一次延后的重排
const afterWrite = async () => {
	await flush();
	await sleep(60);
	await flush();
};

const buildData = (count = 2) => Array.from({ length: count }, (_, i) => ({
	id: i + 1,
	name: `条目 ${i + 1}`,
	value: i * 10,
	desc: `说明 ${i + 1}`
}));

const leafProps = (vm: any) => vm.store.states.columns.map((c: any) => c.states.prop ?? c.states.type);
// 含隐藏列
const layoutKeys = (vm: any) => vm.store.column.getColumnLayout().map((item: any) => item.key);
const headerTexts = (wrapper: any) => wrapper.findAll('.vc-table__thead .vc-table__th').map((th: any) => th.text());
const firstRowTexts = (wrapper: any) => wrapper
	.findAll('.vc-table__body-wrapper .vc-table__tr')[0]
	.findAll('.vc-table__td')
	.map((td: any) => td.text());

/**
 * 挂载只用 columns（或再加模板列）的表格
 * @param props Table props（可为 getter，取响应式值）
 * @param slot 模板中的列
 * @returns wrapper 与表格实例
 */
const mountTable = async (props: () => Record<string, any>, slot?: () => any) => {
	const tableRef = ref<any>();
	const wrapper = mount(() => (
		<Table ref={tableRef} data={buildData()} primaryKey="id" {...props()}>
			{slot?.()}
		</Table>
	), { attachTo: document.body });
	await flush();
	return { wrapper, vm: tableRef.value! };
};

describe('Table columns (config)', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('renders the same columns as the template: label, prop, formatter, structural columns', async () => {
		const { wrapper, vm } = await mountTable(() => ({
			columns: [
				{ type: 'selection' },
				{ type: 'index', label: '序号' },
				{ label: '名称', prop: 'name', width: 120, align: 'center' },
				{ label: '数值', prop: 'value', formatter: ({ row }: any) => `${row.value} 元` }
			]
		}));
		expect(leafProps(vm)).toEqual(['selection', 'index', 'name', 'value']);
		expect(headerTexts(wrapper).slice(1)).toEqual(['序号', '名称', '数值']);
		expect(firstRowTexts(wrapper).slice(1)).toEqual(['1', '条目 1', '0 元']);
		const name = vm.store.states.columns[2].states;
		expect([name.width, name.align]).toEqual([120, 'center']);
		expect(wrapper.find('.vc-table__th .vc-checkbox').exists()).toBe(true);
		wrapper.unmount();
	});

	it('children build a grouped header; class / style reach the column', async () => {
		const { wrapper, vm } = await mountTable(() => ({
			columns: [
				{ label: '名称', prop: 'name' },
				{
					label: '详情',
					class: 'group-column',
					children: [
						{ label: '数值', prop: 'value' },
						{ label: '说明', prop: 'desc' }
					]
				}
			]
		}));
		expect(leafProps(vm)).toEqual(['name', 'value', 'desc']);
		const group = vm.store.states._columns[1];
		expect([group.states.label, group.states.class]).toEqual(['详情', 'group-column']);
		expect(group.childNodes.map((c: any) => c.states.prop)).toEqual(['value', 'desc']);
		expect(wrapper.find('.vc-table__th.group-column').exists()).toBe(true);
		expect(headerTexts(wrapper)).toEqual(expect.arrayContaining(['名称', '详情', '数值', '说明']));
		wrapper.unmount();
	});

	it('follows additions, removals, reordering and field changes of the array', async () => {
		const columns = ref<any[]>([
			{ label: '名称', prop: 'name' },
			{ label: '数值', prop: 'value' }
		]);
		const { wrapper, vm } = await mountTable(() => ({ columns: columns.value }));
		expect(leafProps(vm)).toEqual(['name', 'value']);

		columns.value = [...columns.value, { label: '说明', prop: 'desc' }];
		await flush();
		expect(leafProps(vm)).toEqual(['name', 'value', 'desc']);

		columns.value = [columns.value[2], columns.value[0], columns.value[1]];
		await flush();
		expect(leafProps(vm)).toEqual(['desc', 'name', 'value']);
		expect(headerTexts(wrapper)).toEqual(['说明', '名称', '数值']);

		columns.value = columns.value.filter(column => column.prop !== 'name');
		await flush();
		expect(leafProps(vm)).toEqual(['desc', 'value']);

		// 原地改字段：与模板中改属性相同
		columns.value[1].label = '数量';
		await flush();
		expect(headerTexts(wrapper)).toEqual(['说明', '数量']);

		// 改 type 重新创建列（同一 prop 的列由普通列变为特殊列）
		columns.value = [{ type: 'index', label: '#' }, columns.value[1]];
		await flush();
		expect(leafProps(vm)).toEqual(['index', 'value']);
		expect(firstRowTexts(wrapper)).toEqual(['1', '0']);
		wrapper.unmount();
	});

	it('columns arriving after mount are arranged once: one update:columnLayout, restored from the written layout', async () => {
		const columns = ref<any[]>([]);
		const onUpdate = vi.fn();
		const { wrapper, vm } = await mountTable(() => ({
			'columns': columns.value,
			'columnLayout': [{ key: 'c2', hidden: true }, { key: 'c1' }, { key: 'c0', width: 150 }],
			'onUpdate:columnLayout': onUpdate
		}));
		onUpdate.mockClear();

		columns.value = Array.from({ length: 30 }, (_, i) => ({ label: `列 ${i}`, prop: `c${i}` }));
		await flush();
		expect(onUpdate).toHaveBeenCalledTimes(1);
		// 写回过的列按写回的顺序；没写回的列跟在它在模板中的前一列之后
		const layout = onUpdate.mock.calls[0][0];
		const keys = layout.map((item: any) => item.key);
		expect([...keys.slice(0, 2), ...keys.slice(-2)]).toEqual(['c2', 'c3', 'c1', 'c0']);
		expect(layout[0].hidden).toBe(true);
		expect(layout.at(-1).width).toBe(150);
		expect(leafProps(vm)[0]).toBe('c3');

		// 多列的 label 同时变化：只发一次
		onUpdate.mockClear();
		columns.value = columns.value.map(column => ({ ...column, label: `${column.label}*` }));
		await flush();
		expect(onUpdate).toHaveBeenCalledTimes(1);
		expect(onUpdate.mock.calls[0][0][0].label).toBe('列 2*');
		wrapper.unmount();
	});

	it('group children follow a new array and in-place changes; other renders keep them', async () => {
		const columns = ref<any[]>([
			{ label: '名称', prop: 'name' },
			{ label: '详情', children: [{ label: '数值', prop: 'value' }] }
		]);
		const data = ref(buildData());
		const { wrapper, vm } = await mountTable(() => ({ columns: columns.value, data: data.value }));
		expect(leafProps(vm)).toEqual(['name', 'value']);

		// Table 因数据变化重渲染：子列不变
		data.value = buildData(3);
		await flush();
		expect(leafProps(vm)).toEqual(['name', 'value']);

		columns.value[1].children.push({ label: '说明', prop: 'desc' });
		await flush();
		expect(leafProps(vm)).toEqual(['name', 'value', 'desc']);

		columns.value[1].children = [{ label: '说明', prop: 'desc' }, { label: '数值', prop: 'value' }];
		await flush();
		expect(leafProps(vm)).toEqual(['name', 'desc', 'value']);
		wrapper.unmount();
	});

	it('mixes with template columns: configured columns come first', async () => {
		const { wrapper, vm } = await mountTable(
			() => ({ columns: [{ label: '名称', prop: 'name' }] }),
			() => [<TableColumn type="selection" />, <TableColumn label="数值" prop="value" />]
		);
		expect(leafProps(vm)).toEqual(['name', 'selection', 'value']);
		wrapper.unmount();
	});

	it('duplicate or missing props still render every column', async () => {
		const { wrapper, vm } = await mountTable(() => ({
			columns: [
				{ label: 'A', prop: 'name' },
				{ label: 'B', prop: 'name' },
				{ label: '操作' },
				{ label: '操作' }
			]
		}));
		expect(vm.store.states.columns.map((c: any) => c.states.label)).toEqual(['A', 'B', '操作', '操作']);
		wrapper.unmount();
	});

	it('works with v-model:column-layout: keys by prop, write-back and restore after remount', async () => {
		const columns = [
			{ type: 'selection' },
			{ label: '名称', prop: 'name' },
			{ label: '数值', prop: 'value' },
			{ label: '说明', prop: 'desc', hidden: true }
		];
		const layout = ref<any[]>([]);
		const key = ref(0);
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<Table
				key={key.value}
				ref={tableRef}
				data={buildData()}
				columns={columns}
				columnLayout={layout.value}
				{...{ 'onUpdate:columnLayout': (v: any[]) => { layout.value = v; } }}
			/>
		), { attachTo: document.body });
		await flush();
		expect(layout.value.map(item => [item.key, item.hidden])).toEqual([
			['selection', false],
			['name', false],
			['value', false],
			['desc', true]
		]);

		layout.value = [
			{ key: 'desc', hidden: false },
			{ key: 'value', hidden: true },
			{ key: 'name' },
			{ key: 'selection' }
		];
		await afterWrite();
		expect(leafProps(tableRef.value)).toEqual(['desc', 'name', 'selection']);
		expect(layoutKeys(tableRef.value)).toEqual(['desc', 'value', 'name', 'selection']);
		const saved = layout.value;
		expect(saved.map(item => item.key)).toEqual(['desc', 'value', 'name', 'selection']);

		// 重新挂载：存下来的列布局作初始值
		key.value++;
		await afterWrite();
		expect(leafProps(tableRef.value)).toEqual(['desc', 'name', 'selection']);
		expect(tableRef.value.store.column.getColumnLayout()).toEqual(saved);
		wrapper.unmount();
	});

	it('MTable accepts columns too', async () => {
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<MTable ref={tableRef} data={buildData()} columns={[{ label: '名称', prop: 'name', width: 200 }]} />
		), { attachTo: document.body });
		await flush();
		expect(leafProps(tableRef.value)).toEqual(['name']);
		wrapper.unmount();
	});
});

describe('TableColumn render props', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('renderCell / renderHeader render like the default / header slots, the placeholder still applies', async () => {
		const renderCell = vi.fn(({ row, rowIndex, column }: any) => h('i', { class: 'cell' }, `${column.label}-${row.name}-${rowIndex}`));
		const { wrapper } = await mountTable(() => ({}), () => [
			<TableColumn
				label="名称"
				prop="name"
				renderCell={renderCell}
				renderHeader={({ column, columnIndex }: any) => h('b', { class: 'head' }, `${column.label}-${columnIndex}`)}
			/>,
			<TableColumn label="空" renderCell={() => ''} />
		]);
		expect(wrapper.find('.vc-table__th .head').text()).toBe('名称-0');
		expect(firstRowTexts(wrapper)).toEqual(['名称-条目 1-0', '-']);
		expect(wrapper.find('.vc-table__td .cell').exists()).toBe(true);
		expect(renderCell).toHaveBeenCalled();
		wrapper.unmount();
	});

	it('slots win over the same-named render props', async () => {
		const { wrapper } = await mountTable(() => ({}), () => [
			<TableColumn
				label="名称"
				prop="name"
				renderCell={() => 'prop-cell'}
				renderHeader={() => 'prop-header'}
			>
				{{ default: () => 'slot-cell', header: () => 'slot-header' }}
			</TableColumn>
		]);
		expect(headerTexts(wrapper)).toEqual(['slot-header']);
		expect(firstRowTexts(wrapper)).toEqual(['slot-cell']);
		wrapper.unmount();
	});

	it('a header slot or renderHeader replaces the built-in header of structural columns', async () => {
		const { wrapper } = await mountTable(() => ({}), () => [
			<TableColumn type="index" renderHeader={() => 'No.'} />,
			<TableColumn type="selection">{{ header: () => '选择' }}</TableColumn>,
			<TableColumn label="名称" prop="name" />
		]);
		expect(headerTexts(wrapper)).toEqual(['No.', '选择', '名称']);
		expect(wrapper.find('.vc-table__th .vc-checkbox').exists()).toBe(false);
		// 单元格仍为内置渲染
		expect(wrapper.find('.vc-table__td .vc-checkbox').exists()).toBe(true);
		wrapper.unmount();
	});

	it('render props are read at render time: changing them updates the cells', async () => {
		const suffix = ref('a');
		const renderCell = ref<any>(({ row }: any) => `${row.name}-a`);
		const { wrapper } = await mountTable(() => ({
			columns: [
				{ label: '名称', prop: 'name', renderCell: renderCell.value, renderHeader: () => `名称-${suffix.value}` }
			]
		}));
		expect(firstRowTexts(wrapper)).toEqual(['条目 1-a']);
		expect(headerTexts(wrapper)).toEqual(['名称-a']);

		renderCell.value = ({ row }: any) => `${row.name}-b`;
		suffix.value = 'b';
		await flush();
		expect(firstRowTexts(wrapper)).toEqual(['条目 1-b']);
		expect(headerTexts(wrapper)).toEqual(['名称-b']);

		// 去掉后回到字段值
		renderCell.value = undefined;
		await flush();
		expect(firstRowTexts(wrapper)).toEqual(['条目 1']);
		wrapper.unmount();
	});

	it('renderExpand renders the expanded content; the default slot wins', async () => {
		const expandedTexts = (wrapper: any) => wrapper
			.findAll('.vc-table__body-wrapper .vc-table__expanded-cell')
			.map((cell: any) => cell.text());
		const props = { expandedValues: [1] };
		const byProp = await mountTable(() => ({
			...props,
			columns: [
				{ type: 'expand', renderExpand: ({ row }: any) => `detail-${row.name}` },
				{ label: '名称', prop: 'name' }
			]
		}));
		expect(expandedTexts(byProp.wrapper)).toEqual(['detail-条目 1']);
		// 展开列的单元格仍是展开图标，不受 renderCell 影响
		expect(byProp.wrapper.findAll('.vc-table__body-wrapper .vc-table__expand-icon')).toHaveLength(2);
		byProp.wrapper.unmount();

		const bySlot = await mountTable(() => props, () => [
			<TableColumn type="expand" renderExpand={() => 'prop'}>
				{{ default: ({ row }: any) => `slot-${row.name}` }}
			</TableColumn>,
			<TableColumn label="名称" prop="name" />
		]);
		expect(expandedTexts(bySlot.wrapper)).toEqual(['slot-条目 1']);
		bySlot.wrapper.unmount();
	});

	it('formatter text is copied / exported, renderCell (UI only) is not', async () => {
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<Table
				ref={tableRef}
				data={buildData(1)}
				columns={[
					{ label: '数值', prop: 'value', formatter: ({ row }: any) => `${row.value} 元` },
					{ label: '名称', prop: 'name', renderCell: ({ row }: any) => h('b', `!${row.name}`) },
					{ label: '操作', renderCell: () => h('button', '编辑') }
				]}
			/>
		), { attachTo: document.body });
		await flush();
		expect(firstRowTexts(wrapper)).toEqual(['0 元', '!条目 1', '编辑']);
		expect(tableRef.value.getSheet().body).toEqual([['0 元', '条目 1', '']]);
		wrapper.unmount();
	});
});
