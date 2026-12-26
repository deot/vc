// @vitest-environment jsdom

import { MTable, MTableColumn, Table, TableColumn, VcInstance } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { h, nextTick, reactive, ref } from 'vue';
import { vi } from 'vitest';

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

describe('table column types: 全局注册 TableColumn.types', () => {
	const original = { ...VcInstance.options.TableColumn };
	const register = (types: Record<string, any>, rest: Record<string, any> = {}) => {
		VcInstance.configure({ TableColumn: { ...rest, types } });
	};
	const texts = (wrapper: any, column = 0) => {
		return wrapper.findAll(`.vc-table__tbody .vc-table__td[data-column="${column}"]`).map((cell: any) => cell.text());
	};
	const cellOf = (wrapper: any, column = 0) => wrapper.find(`.vc-table__tbody .vc-table__td[data-column="${column}"]`);
	const settle = async () => {
		await flush();
		await sleep(30);
		await flush();
	};

	afterEach(() => {
		VcInstance.options.TableColumn = { ...original };
		document.body.innerHTML = '';
	});

	it('formatter 用于显示、复制与导出，参数带 value、mobile', async () => {
		const formatter = vi.fn(({ value }: any) => `${value.toFixed(2)} 元`);
		register({ money: { align: 'right', formatter } });
		const { wrapper, vm } = await mountTable({ rangeSelectable: true }, () => [
			<TableColumn type="money" label="数值" prop="value" />,
			<TableColumn label="名称" prop="name" />
		]);
		expect(texts(wrapper)).toEqual(['0.00 元', '10.00 元', '20.00 元']);
		expect(cellOf(wrapper).classes()).toContain('is-right');
		expect(formatter.mock.calls[0][0]).toMatchObject({ value: 0, mobile: false, rowIndex: 0, columnIndex: 0 });

		const sheet = vm.getSheet();
		expect(sheet.columns[0]).toMatchObject({ prop: 'value', type: 'money', align: 'right' });
		expect(sheet.body[1]).toEqual(['10.00 元', '条目 2']);
		vm.store.range.select(at(1, 0));
		expect(vm.store.range.getData()).toEqual([['10.00 元']]);
		// 复制、导出时的参数与界面一致
		expect(formatter.mock.lastCall![0]).toMatchObject({ value: 10, mobile: false });
		wrapper.unmount();
	});

	it('renderCell 只用于界面：复制与导出取原值，同时有 formatter 时取 formatter', async () => {
		register({
			image: { width: 90, renderCell: ({ value }: any) => h('i', { class: 'thumb', title: value }) },
			link: { renderCell: ({ value }: any) => h('a', value), formatter: ({ value }: any) => `#${value}` }
		});
		const { wrapper, vm } = await mountTable({}, () => [
			<TableColumn type="image" prop="name" />,
			<TableColumn type="link" prop="name" />
		]);
		expect(wrapper.find('.thumb').attributes('title')).toBe('条目 1');
		expect(cellOf(wrapper, 1).find('a').text()).toBe('条目 1');
		expect(vm.getSheet().body[0]).toEqual(['条目 1', '#条目 1']);
		expect(vm.store.states.columns[0].states.width).toBe(90);
		wrapper.unmount();
	});

	it('单元格的优先级：插槽 > 列 renderCell > 列 formatter > 类型 renderCell > 类型 formatter', async () => {
		register({
			both: { renderCell: () => '类型 renderCell', formatter: () => '类型 formatter' },
			text: { formatter: () => '类型 formatter' }
		});
		const renderCell = () => '列 renderCell';
		const formatter = () => '列 formatter';
		const { wrapper, vm } = await mountTable({}, () => [
			<TableColumn type="both" renderCell={renderCell} formatter={formatter}>{{ default: () => '插槽' }}</TableColumn>,
			<TableColumn type="both" renderCell={renderCell} formatter={formatter} />,
			<TableColumn type="both" formatter={formatter} />,
			<TableColumn type="both" />,
			<TableColumn type="text" />
		]);
		expect([0, 1, 2, 3, 4].map(i => texts(wrapper, i)[0])).toEqual([
			'插槽', '列 renderCell', '列 formatter', '类型 renderCell', '类型 formatter'
		]);
		expect(vm.getSheet().body[0]).toEqual(['列 formatter', '列 formatter', '列 formatter', '类型 formatter', '类型 formatter']);
		wrapper.unmount();
	});

	it('列上的属性优先，变回 undefined 后回到类型的值', async () => {
		register({
			money: { width: 120, minWidth: 110, align: 'right', headerAlign: 'center', line: 2, formatter: ({ value }: any) => `类型 ${value}` }
		});
		const props = reactive<any>({
			width: 200,
			minWidth: 150,
			align: 'left',
			headerAlign: 'left',
			line: 1,
			formatter: ({ value }: any) => `列 ${value}`
		});
		const { wrapper, vm } = await mountTable({}, () => [<TableColumn type="money" prop="value" {...props} />]);
		const { states } = vm.store.states.columns[0];
		expect(states).toMatchObject({ width: 200, minWidth: 150, align: 'left', headerAlign: 'left', line: 1 });
		expect(texts(wrapper)[0]).toBe('列 0');

		Object.keys(props).forEach(key => (props[key] = void 0));
		await settle();
		expect(states).toMatchObject({ width: 120, minWidth: 110, align: 'right', headerAlign: 'center', line: 2 });
		expect(texts(wrapper)[0]).toBe('类型 0');

		// 拖动过的列宽恢复默认：回到类型的宽度
		vm.store.states.columns[0].setWidth(300);
		vm.store.states.columns[0].resetWidth();
		expect(states).toMatchObject({ width: 120, minWidth: 110 });
		wrapper.unmount();
	});

	it('type 变化时换成新类型的配置', async () => {
		register({
			a: { align: 'right', class: 'type-a', formatter: ({ value }: any) => `a${value}` },
			b: { width: 130, class: 'type-b', renderCell: ({ value }: any) => h('b', value) }
		});
		const type = ref('a');
		const { wrapper, vm } = await mountTable({}, () => [<TableColumn type={type.value} prop="value" class="own" />]);
		expect(cellOf(wrapper).classes()).toEqual(expect.arrayContaining(['own', 'type-a', 'is-right']));

		type.value = 'b';
		await settle();
		expect(cellOf(wrapper).classes()).toEqual(expect.arrayContaining(['own', 'type-b']));
		expect(cellOf(wrapper).classes()).not.toContain('type-a');
		expect(cellOf(wrapper).classes()).not.toContain('is-right');
		expect(cellOf(wrapper).find('b').text()).toBe('0');
		expect(vm.store.states.columns[0].states.width).toBe(130);
		expect(vm.getSheet().body[0]).toEqual(['0']);
		wrapper.unmount();
	});

	it('options：渲染时从 column.options 读取，更新后重新渲染，保持原引用', async () => {
		const onClick = vi.fn();
		register({
			money: { formatter: ({ value, column }: any) => value.toFixed(column.options?.digits ?? 2) },
			link: { renderCell: ({ row, value, column }: any) => h('a', { onClick: () => column.options.onClick({ row }) }, value) }
		});
		const digits = ref(4);
		const link = reactive({ onClick });
		const { wrapper, vm } = await mountTable({}, () => [
			<TableColumn type="money" prop="value" options={{ digits: digits.value }} />,
			<TableColumn type="money" prop="value" />,
			<TableColumn type="link" prop="name" options={link} />
		]);
		expect([texts(wrapper)[1], texts(wrapper, 1)[1]]).toEqual(['10.0000', '10.00']);
		digits.value = 1;
		await settle();
		expect(texts(wrapper)[1]).toBe('10.0');

		expect(vm.store.states.columns[2].states.options).toBe(link);
		await cellOf(wrapper, 2).find('a').trigger('click');
		expect(onClick.mock.calls[0][0].row.name).toBe('条目 1');
		wrapper.unmount();
	});

	it('value 按 prop 取值：支持 a.b，中间层缺失时为 undefined，不抛错', async () => {
		const formatter = vi.fn(({ value }: any) => value);
		const slot = vi.fn(({ value }: any) => value);
		register({ custom: { formatter } });
		const data = [{ id: 1, info: { code: 'c1' } }, { id: 2 }, { id: 3, info: null }];
		const { wrapper, vm } = await mountTable({ data }, () => [
			<TableColumn type="custom" prop="info.code" />,
			<TableColumn prop="info.code">{{ default: slot }}</TableColumn>,
			<TableColumn prop="info.code" />,
			<TableColumn type="custom" />
		]);
		[0, 2].forEach(i => expect(texts(wrapper, i)).toEqual(['c1', '-', '-']));
		// 插槽返回空值时 Vue 渲染为注释节点，不显示占位
		expect(texts(wrapper, 1)).toEqual(['c1', '', '']);
		expect(texts(wrapper, 3)).toEqual(['-', '-', '-']);
		expect(vm.getSheet().body).toEqual([['c1', 'c1', 'c1', ''], ['', '', '', ''], ['', '', '', '']]);
		wrapper.unmount();
	});

	it('line：formatter 返回的文字按行数截断，VNode 不处理', async () => {
		register({
			text: { formatter: ({ value }: any) => `${value} 元` },
			vnode: { formatter: ({ value }: any) => h('b', value) },
			three: { line: 3, formatter: ({ value }: any) => `${value} 元` }
		}, { line: 1 });
		const { wrapper } = await mountTable({}, () => [
			<TableColumn type="text" prop="value" />,
			<TableColumn type="vnode" prop="value" />,
			<TableColumn type="three" prop="value" />,
			<TableColumn prop="value" formatter={({ value }: any) => `${value} 件`} />,
			<TableColumn type="text" prop="value" line={0} />
		]);
		const clampOf = (column: number) => {
			const el = cellOf(wrapper, column).find('.vc-table__text-line');
			return el.exists() ? el.attributes('style') : null;
		};
		expect(clampOf(0)).toContain('1');
		expect(clampOf(1)).toBe(null);
		expect(clampOf(2)).toContain('3');
		expect(clampOf(3)).toContain('1');
		expect(clampOf(4)).toBe(null);
		wrapper.unmount();
	});

	it('columns 配置写法、多级表头与模板写法一致', async () => {
		register({ money: { width: 120, align: 'right', formatter: ({ value, column }: any) => value.toFixed(column.options?.digits ?? 2) } });
		const { wrapper, vm } = await mountTable({
			columns: [
				{ label: '分组', children: [{ type: 'money', prop: 'value', label: '数值', options: { digits: 1 } }] },
				{ prop: 'name', label: '名称' }
			]
		}, () => null);
		expect(texts(wrapper)).toEqual(['0.0', '10.0', '20.0']);
		expect(vm.store.states.columns[0].states.width).toBe(120);
		expect(vm.getSheet().header).toEqual([['分组', '名称'], ['数值', '']]);
		wrapper.unmount();
	});

	it('MTable 共用同一份配置：参数 mobile 为 true', async () => {
		const formatter = vi.fn(({ value, mobile }: any) => `${mobile ? 'M' : 'PC'}${value}`);
		register({ custom: { formatter } });
		const tableRef = ref<any>();
		const wrapper = mount(() => (
			<MTable ref={tableRef} data={buildData(1)}>
				<MTableColumn type="custom" prop="value" />
			</MTable>
		), { attachTo: document.body });
		await settle();
		expect(texts(wrapper)).toEqual(['M0']);
		expect(tableRef.value.getSheet().body).toEqual([['M0']]);
		wrapper.unmount();
	});

	it('内置类型不能覆盖；内置名与未注册的类型在开发环境各提示一次', async () => {
		const NODE_ENV = process.env.NODE_ENV;
		process.env.NODE_ENV = 'development';
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		try {
			register({ index: { formatter: () => 'x', renderCell: () => 'x' }, default: { formatter: () => 'x' } });
			const { wrapper } = await mountTable({}, () => [
				<TableColumn type="index" />,
				<TableColumn prop="name" />,
				<TableColumn type="unknown" prop="value" />,
				<TableColumn type="unknown" prop="name" />
			]);
			expect([0, 1, 2].map(i => texts(wrapper, i)[0])).toEqual(['1', '条目 1', '0']);
			const messages = error.mock.calls.map(([message]) => String(message)).filter(message => message.includes('TableColumn.types'));
			expect(messages.filter(message => message.includes('「index」'))).toHaveLength(1);
			expect(messages.filter(message => message.includes('「default」'))).toHaveLength(1);
			expect(messages.filter(message => message.includes('「unknown」'))).toHaveLength(1);
			wrapper.unmount();
		} finally {
			process.env.NODE_ENV = NODE_ENV;
			error.mockRestore();
		}
	});
});
