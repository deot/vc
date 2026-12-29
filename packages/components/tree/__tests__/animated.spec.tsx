// @vitest-environment jsdom

import { MTree, Tree, TreeSelect, VcInstance } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { Utils } from '@deot/dev-test';
import { mockListMotion } from '../../transition/__tests__/fixtures/motion';

const buildData = () => [
	{ value: 1, label: 'n1', children: [{ value: 11, label: 'n11' }, { value: 12, label: 'n12' }] },
	{ value: 2, label: 'n2' },
	{ value: 3, label: 'n3' }
];

describe('Tree animated', () => {
	let motion: ReturnType<typeof mockListMotion>;
	let wrapper: any;

	beforeEach(() => {
		motion = mockListMotion({ rows: '.vc-select-list > .vc-tree-node, .vc-recycle-list__item, [inert] > *' });
	});
	afterEach(() => {
		wrapper.unmount();
		motion.restore();
		document.body.innerHTML = '';
		VcInstance.configure({ Tree: {}, RecycleList: {} });
	});

	const setup = async (props: Record<string, any> = {}, Component: any = Tree) => {
		const data = ref<any[]>(buildData());
		const treeRef = ref<any>();
		wrapper = mount(() => (<Component ref={treeRef} data={data.value} animated {...props} />), { attachTo: document.body });
		await Utils.sleep(20);
		motion.calls.length = 0;
		return { data, tree: treeRef.value, toggle: () => wrapper.find('.vc-tree-node__expand-icon').trigger('click') };
	};
	const labels = () => wrapper.findAll('.vc-select-list > .vc-tree-node').map((el: any) => el.text());

	it.each([['Tree', Tree], ['MTree', MTree]])('%s, slides on expand and collapse', async (_, Component) => {
		const { toggle } = await setup({}, Component);
		await toggle();
		await Utils.sleep(0);
		expect(motion.find('n11')!.keyframes).toEqual([{ opacity: 0 }, {}]);
		expect(motion.find('n2')!.keyframes[0].transform).toBe('translate(0px, -80px)');
		expect(motion.find('n1')).toBeUndefined();

		motion.calls.length = 0;
		await toggle();
		await Utils.sleep(0);
		expect(motion.find('n11')!.keyframes[1]).toEqual({ opacity: 0 });
		expect(motion.find('n2')!.keyframes[0].transform).toBe('translate(0px, 80px)');
		// 离开的行不放在列表里：行按位置对应下标
		expect(labels()).toEqual(['n1', 'n2', 'n3']);
		expect(wrapper.element.querySelectorAll('[inert] .vc-tree-node').length).toBe(2);
		motion.calls.forEach(call => call.finish());
		await nextTick();
		expect(wrapper.element.querySelector('[inert]')).toBe(null);
	});

	it('expandedValues, filter, append and remove', async () => {
		const { tree } = await setup({ filterNode: (value: string, data: any) => data.label.includes(value) });
		tree.append({ value: 4, label: 'n4' });
		await Utils.sleep(0);
		expect(motion.texts()).toEqual(['n4']);

		motion.calls.length = 0;
		tree.remove(2);
		await Utils.sleep(0);
		expect(motion.find('n2')!.keyframes[1]).toEqual({ opacity: 0 });
		expect(motion.find('n3')!.keyframes[0].transform).toBe('translate(0px, 40px)');

		motion.calls.length = 0;
		tree.filter('n3');
		await Utils.sleep(0);
		expect(motion.find('n3')!.keyframes[0].transform).toBe('translate(0px, 40px)');
	});

	it('refetched data is matched by value', async () => {
		const { data } = await setup();
		data.value = buildData().slice(1);
		await Utils.sleep(0);
		expect(motion.find('n2')!.keyframes[0].transform).toBe('translate(0px, 40px)');
	});

	it('virtualized', async () => {
		const { toggle } = await setup({ virtualized: true });
		await toggle();
		await Utils.sleep(20);
		expect(motion.texts()).toEqual(expect.arrayContaining(['n11', 'n12', 'n2', 'n3']));
	});

	it('animated=false', async () => {
		const { toggle } = await setup({ animated: false });
		await toggle();
		await Utils.sleep(0);
		expect(labels()).toEqual(['n1', 'n11', 'n12', 'n2', 'n3']);
		expect(motion.calls).toHaveLength(0);
	});

	it.each([
		['Tree', Tree, {}],
		['Tree, virtualized', Tree, { virtualized: true }],
		['MTree', MTree, {}]
	])('%s, off by default, on by the global option', async (_, Component, props) => {
		const { toggle } = await setup({ ...props, animated: undefined }, Component);
		VcInstance.configure({ RecycleList: { animated: true } });
		await toggle();
		await Utils.sleep(20);
		expect(motion.calls).toHaveLength(0);

		VcInstance.configure({ Tree: { animated: true } });
		await toggle();
		await Utils.sleep(20);
		expect(motion.calls.length).toBeGreaterThan(0);
	});

	// 没有传时随 Tree 的全局配置
	it.each([
		[true, false, true],
		[false, true, false],
		[undefined, true, true],
		[undefined, undefined, false]
	])('TreeSelect, animated=%s, global=%s', async (animated, global, expected) => {
		VcInstance.configure({ Tree: { animated: global } });
		await setup({ animated }, TreeSelect);
		await wrapper.trigger('click');
		await Utils.sleep(50);
		motion.calls.length = 0;
		(document.querySelector('.vc-tree-node__expand-icon') as HTMLElement).click();
		await Utils.sleep(20);
		expect(document.querySelectorAll('.vc-select-list > .vc-tree-node').length).toBe(5);
		expect(!!motion.find('n11')).toBe(expected);
	});
});
