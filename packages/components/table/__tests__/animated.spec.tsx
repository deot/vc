// @vitest-environment jsdom

import { MTable, Table, TableColumn, VcInstance } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { computed, nextTick, ref } from 'vue';
import { Utils } from '@deot/dev-test';
import { mockListMotion } from '../../transition/__tests__/fixtures/motion';

const buildRows = (ids: number[]) => ids.map(id => ({ id, name: `row-${id}` }));

describe('Table animated', () => {
	let motion: ReturnType<typeof mockListMotion>;
	let wrapper: any;

	beforeEach(() => {
		motion = mockListMotion({ rows: '.vc-table__body-wrapper .vc-table__tr' });
	});
	afterEach(() => {
		wrapper.unmount();
		motion.restore();
		VcInstance.configure({ Table: {}, RecycleList: {} });
	});

	const setup = async (
		props: Record<string, any> = {},
		rows: any[] = buildRows([1, 2, 3, 4]),
		{ expand = false, Component = Table }: { expand?: boolean; Component?: any } = {}
	) => {
		const data = ref<any[]>(rows);
		const options = ref(props);
		const tableRef = ref<any>();
		wrapper = mount(() => (
			<Component ref={tableRef} data={data.value} primaryKey="id" animated {...options.value}>
				{ expand && <TableColumn type="expand">{{ default: ({ row }: any) => `detail-${row.id}` }}</TableColumn> }
				<TableColumn prop="name" label="name" />
			</Component>
		), { attachTo: document.body });
		await Utils.sleep(50);
		motion.calls.length = 0;
		return { data, options, table: tableRef.value };
	};

	it.each([
		['Table', Table, {}],
		['Table, virtualized', Table, { height: 200, rowHeight: 40 }],
		['MTable', MTable, {}]
	])('%s, off by default, on by the global option, the prop wins', async (_, Component, props) => {
		const { data, options } = await setup({ ...props, animated: undefined }, undefined, { Component });
		const remove = async () => {
			motion.calls.length = 0;
			data.value = data.value.slice(1);
			await Utils.sleep(20);
			return motion.calls.length > 0;
		};
		// 表体的列表由 Table 决定，不看 RecycleList 的全局配置
		VcInstance.configure({ RecycleList: { animated: true } });
		expect(await remove()).toBe(false);

		VcInstance.configure({ Table: { animated: true } });
		expect(await remove()).toBe(true);

		options.value = { ...props, animated: false };
		await nextTick();
		expect(await remove()).toBe(false);
	});

	it('moves, fades in and out', async () => {
		const { data } = await setup();
		data.value = [data.value[2], data.value[0], { id: 9, name: 'row-9' }, data.value[3]];
		await Utils.sleep(0);

		expect(motion.find('row-3')!.keyframes[0].transform).toBe('translate(0px, 80px)');
		expect(motion.find('row-1')!.keyframes[0].transform).toBe('translate(0px, -40px)');
		expect(motion.find('row-9')!.keyframes[0]).toEqual({ opacity: 0 });
		expect(motion.find('row-2')!.keyframes[1]).toEqual({ opacity: 0 });
		expect(motion.find('row-4')).toBeUndefined();

		// 离开的行只留到淡出结束
		expect(wrapper.element.querySelectorAll('[inert] .vc-table__tr').length).toBe(1);
		motion.calls.forEach(call => call.finish());
		await nextTick();
		expect(wrapper.element.querySelectorAll('.vc-table__tbody .vc-table__tr').length).toBe(4);
		expect(wrapper.element.querySelector('[inert], [data-vc-moving]')).toBe(null);
	});

	it('refetched rows are matched by primaryKey', async () => {
		const { data } = await setup();
		data.value = buildRows([2, 3, 4]);
		await Utils.sleep(0);
		expect(motion.find('row-2')!.keyframes[0].transform).toBe('translate(0px, 40px)');
	});

	it('without a primaryKey, rows are matched by the row object', async () => {
		const { data } = await setup({ primaryKey: undefined });
		data.value = data.value.slice(1);
		await Utils.sleep(0);
		expect(motion.find('row-2')!.keyframes[0].transform).toBe('translate(0px, 40px)');

		motion.calls.length = 0;
		data.value = data.value.slice(1).map(row => ({ ...row }));
		await Utils.sleep(0);
		expect(motion.calls).toHaveLength(0);
	});

	it.each([
		['normal', '.vc-table__body-wrapper .vc-table__tr', {}],
		['virtualized', '.vc-recycle-list__item', { height: 200, rowHeight: 40 }]
	])('without a primaryKey, a row rebuilt on every change stays still: %s', async (_, selector, props) => {
		// 虚拟滚动时参与过渡的是 RecycleList 的项
		motion.restore();
		motion = mockListMotion({ rows: selector });
		const form = ref({ name: 'row-1' });
		const others = ref<any[]>(buildRows([2, 3]));
		// 首行每次重新生成
		const data = computed(() => [{ id: 1, ...form.value }, ...others.value]);
		wrapper = mount(() => (
			<Table animated data={data.value} {...props}>
				<TableColumn prop="name" label="name">
					{{
						default: ({ row, rowIndex }: any) => (rowIndex === 0
							? <input value={row.name} onInput={(e: any) => (form.value = { name: e.target.value })} />
							: row.name)
					}}
				</TableColumn>
			</Table>
		), { attachTo: document.body });
		await Utils.sleep(50);
		motion.calls.length = 0;
		const input = wrapper.find('input').element;
		input.focus();

		// 新增、删除：首行不动
		others.value = [...others.value, { id: 4, name: 'row-4' }];
		await Utils.sleep(20);
		others.value = others.value.slice(1);
		await Utils.sleep(0);
		expect(motion.calls.some(({ el }) => el.contains(input))).toBe(false);
		expect(motion.find('row-3')).toBeDefined();

		// 逐字输入：还是同一个输入框，焦点不丢
		motion.calls.length = 0;
		for (const value of ['a', 'ab']) {
			await wrapper.find('input').setValue(value);
			await Utils.sleep(0);
		}
		expect(form.value.name).toBe('ab');
		expect(wrapper.find('input').element).toBe(input);
		expect(document.activeElement).toBe(input);
		expect(motion.calls).toHaveLength(0);
	});

	it('skips paging', async () => {
		const { data } = await setup();
		data.value = buildRows([5, 6, 7]);
		await Utils.sleep(0);
		expect(motion.calls).toHaveLength(0);
	});

	it('tree, slides the rows below and fades the children in', async () => {
		const { table } = await setup({}, [{ id: 1, name: 'row-1', children: buildRows([11, 12]) }, ...buildRows([2])]);
		table.toggleRowExpansion(table.store.states.data[0]);
		await Utils.sleep(0);
		expect(motion.find('row-11')!.keyframes[0]).toEqual({ opacity: 0 });
		expect(motion.find('row-2')!.keyframes[0].transform).toBe('translate(0px, -80px)');
	});

	it('expand, slides the rows below and fades the detail', async () => {
		const { table } = await setup({}, buildRows([1, 2]), { expand: true });
		table.toggleRowExpansion(table.store.states.data[0]);
		await Utils.sleep(0);
		expect(motion.find('detail-1')!.keyframes).toEqual([{ opacity: 0 }, {}]);
		expect(motion.find('row-2')!.keyframes[0].transform).toBe('translate(0px, -40px)');
		expect(motion.find('row-1')).toBeUndefined();

		motion.calls.length = 0;
		table.toggleRowExpansion(table.store.states.data[0]);
		await Utils.sleep(0);
		expect(motion.find('detail-1')!.keyframes[1]).toEqual({ opacity: 0 });
		expect(motion.find('row-2')!.keyframes[0].transform).toBe('translate(0px, 40px)');
	});

	it('drop, the dragged row stays on top and the others make room', async () => {
		const { data } = await setup({ 'draggable': true, 'onUpdate:data': (v: any[]) => (data.value = v) });
		const move = async (clientY: number) => {
			window.dispatchEvent(new MouseEvent('mousemove', { cancelable: true, buttons: 1, clientX: 10, clientY }));
			await Utils.sleep(30);
		};
		await wrapper.find('.vc-table__td').trigger('mousedown', { button: 0, buttons: 1, clientX: 10, clientY: 20 });
		await move(30);
		// 拖到最后一行之后
		await move(199);
		// 途中只有跟随块在动
		expect(motion.calls).toHaveLength(0);

		window.dispatchEvent(new MouseEvent('mouseup'));
		await Utils.sleep(0);
		expect(data.value.map(row => row.id)).toEqual([2, 3, 4, 1]);
		expect(motion.find('row-1')!.el.dataset.vcMoving).toBe('dropped');
		expect(motion.find('row-2')!.el.dataset.vcMoving).toBe('');
		expect(motion.find('row-2')!.keyframes[0].transform).toBe('translate(0px, 40px)');
	});

	it('virtualized, goes through RecycleList; recycleListOptions cannot override it', async () => {
		const { data } = await setup({ height: 200, rowHeight: 40, recycleListOptions: { animated: false, primaryKey: 'name' } });
		data.value = data.value.slice(1);
		await Utils.sleep(0);
		expect(motion.calls.map(call => call.el.textContent)).toEqual(expect.arrayContaining(['row-1', 'row-2']));
	});
});
