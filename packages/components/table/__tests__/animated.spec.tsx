// @vitest-environment jsdom

import { Table, TableColumn } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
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
	});

	const setup = async (props: Record<string, any> = {}, rows: any[] = buildRows([1, 2, 3, 4]), expand = false) => {
		const data = ref<any[]>(rows);
		const options = ref(props);
		const tableRef = ref<any>();
		wrapper = mount(() => (
			<Table ref={tableRef} data={data.value} primaryKey="id" {...options.value}>
				{ expand && <TableColumn type="expand">{{ default: ({ row }: any) => `detail-${row.id}` }}</TableColumn> }
				<TableColumn prop="name" label="name" />
			</Table>
		), { attachTo: document.body });
		await Utils.sleep(50);
		motion.calls.length = 0;
		return { data, options, table: tableRef.value };
	};

	it('moves, fades in and out by default', async () => {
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

	it('skips paging and animated=false', async () => {
		const { data, options } = await setup();
		data.value = buildRows([5, 6, 7]);
		await Utils.sleep(0);
		expect(motion.calls).toHaveLength(0);

		options.value = { animated: false };
		await nextTick();
		data.value = data.value.toReversed();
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
		const { table } = await setup({}, buildRows([1, 2]), true);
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
