// @vitest-environment jsdom
import { nextTick, watch } from 'vue';
import { mount } from '@vue/test-utils';
import { MTree, MTreeSelect, Tree, TreeSelect } from '@deot/vc-components';

const createData = () => [
	{
		value: '1',
		label: '1',
		children: [
			{ value: '1-1', label: '1-1', children: [{ value: '1-1-1', label: '1-1-1' }, { value: '1-1-2', label: '1-1-2' }] },
			{ value: '1-2', label: '1-2' }
		]
	},
	{ value: '2', label: '2', children: [{ value: '2-1', label: '2-1', children: [{ value: '2-1-1', label: '2-1-1' }] }] }
];

/**
 * 每一行的连接线：[文字, 祖先线的缩进, 是否有上方的线, 是否有下方的线]
 * @param root ~
 * @returns ~
 */
const read = (root: Element) => Array.from(root.querySelectorAll('.vc-tree-node__content')).map((el) => {
	const icon = el.querySelector('.vc-tree-node__expand-icon')!;
	return [
		el.querySelector('.vc-tree-node__label')!.textContent,
		Array.from(el.querySelectorAll<HTMLElement>('.vc-tree-node__line')).map(it => it.style.getPropertyValue('--vc-tree-line-indent')),
		icon.classList.contains('has-prev'),
		icon.classList.contains('has-next')
	];
});

const sleep = (ms = 0) => new Promise<void>(r => setTimeout(r, ms));

describe('Tree showLine', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('默认不渲染连接线，图标不变', () => {
		const wrapper = mount(() => (<Tree data={createData()} defaultExpandAll />));
		expect(wrapper.find('.vc-tree--show-line').exists()).toBe(false);
		expect(wrapper.find('.vc-tree-node__line').exists()).toBe(false);
		expect(wrapper.find('.vc-tree-node__switcher').exists()).toBe(false);
		expect(wrapper.find('.has-prev, .has-next').exists()).toBe(false);
		wrapper.unmount();
	});

	it('祖先之后还有同级时才画该级的线；自己的线连接前后的同级', () => {
		const wrapper = mount(() => (<Tree data={createData()} defaultExpandAll showLine />));
		expect(wrapper.find('.vc-tree--show-line').exists()).toBe(true);
		expect(read(wrapper.element)).toEqual([
			['1', [], false, true],
			['1-1', ['-18px'], false, true],
			['1-1-1', ['-18px', '-36px'], false, true],
			['1-1-2', ['-18px', '-36px'], true, false],
			['1-2', ['-18px'], true, false],
			['2', [], true, false],
			// 2 是最后一个：子孙在它这一级没有线
			['2-1', [], false, false],
			['2-1-1', [], false, false]
		]);
		// 父节点为方框加减号，叶子为图标
		expect(wrapper.findAll('.vc-tree-node__switcher')).toHaveLength(4);
		expect(wrapper.findAll('.is-leaf > .vc-icon')).toHaveLength(4);
		wrapper.unmount();
	});

	it('动态切换 showLine 与 indent', async () => {
		const wrapper = mount(Tree, { props: { data: createData(), defaultExpandAll: true } });
		await wrapper.setProps({ showLine: true });
		expect(wrapper.findAll('.vc-tree-node__line')).toHaveLength(6);
		await wrapper.setProps({ indent: 30 });
		expect(read(wrapper.element)[2][1]).toEqual(['-30px', '-60px']);
		await wrapper.setProps({ showLine: false });
		expect(wrapper.find('.vc-tree-node__line').exists()).toBe(false);
		wrapper.unmount();
	});

	it('筛选：首尾按可见的同级判断', async () => {
		const wrapper = mount(Tree, {
			props: {
				data: createData(),
				defaultExpandAll: true,
				showLine: true,
				filterNode: (value: string, data: any) => !value || data.label === value
			}
		});
		(wrapper.vm as any).filter('1-1-1');
		await nextTick();
		expect(read(wrapper.element)).toEqual([
			['1', [], false, false],
			['1-1', [], false, false],
			['1-1-1', [], false, false]
		]);
		(wrapper.vm as any).filter('');
		await nextTick();
		expect(wrapper.findAll('.vc-tree-node__line')).toHaveLength(6);
		wrapper.unmount();
	});

	it('append / insertBefore / remove 后更新', async () => {
		const wrapper = mount(Tree, { props: { data: createData(), defaultExpandAll: true, showLine: true } });
		const vm = wrapper.vm as any;
		vm.append({ value: '2-2', label: '2-2' }, '2');
		await nextTick();
		expect(read(wrapper.element).slice(5)).toEqual([
			['2', [], true, false],
			['2-1', [], false, true],
			['2-1-1', ['-18px'], false, false],
			['2-2', [], true, false]
		]);

		vm.insertBefore({ value: '2-0', label: '2-0' }, '2-1');
		await nextTick();
		expect(read(wrapper.element)[6]).toEqual(['2-0', [], false, true]);
		expect(read(wrapper.element)[7]).toEqual(['2-1', [], true, true]);

		vm.remove('2');
		await nextTick();
		expect(read(wrapper.element)).toEqual([
			['1', [], false, false],
			['1-1', [], false, true],
			['1-1-1', ['-18px'], false, true],
			['1-1-2', ['-18px'], true, false],
			['1-2', [], true, false]
		]);
		wrapper.unmount();
	});

	it('展开动画块内的行与懒加载的子节点同样有线', async () => {
		const wrapper = mount(Tree, {
			attachTo: document.body,
			props: {
				data: [{ value: 'a', label: 'a' }, { value: 'b', label: 'b' }],
				lazy: true,
				showLine: true,
				loadData: async () => [{ value: 'a-1', label: 'a-1', isLeaf: true }, { value: 'a-2', label: 'a-2', isLeaf: true }]
			}
		});
		await wrapper.find('.vc-tree-node__expand-icon').trigger('click');
		await sleep(20);
		expect(read(wrapper.find('.vc-tree-node__motion').element)).toEqual([
			['a-1', ['-18px'], false, true],
			['a-2', ['-18px'], true, false]
		]);
		await sleep(400);
		expect(wrapper.find('.vc-tree-node__motion').exists()).toBe(false);
		expect(read(wrapper.element).map(it => it[0])).toEqual(['a', 'a-1', 'a-2', 'b']);
		wrapper.unmount();
	});

	it('替换数据：子节点整批写入，只通知一次', async () => {
		const wrapper = mount(Tree, { props: { data: createData(), showLine: true } });
		const { childNodes } = (wrapper.vm as any).getNode('1').parentNode;
		const lengths: number[] = [];
		watch(() => childNodes.length, v => lengths.push(v), { flush: 'sync' });
		await wrapper.setProps({ data: ['a', 'b', 'c'].map(value => ({ value, label: value })) });
		expect(lengths).toEqual([0, 3]);
		expect(read(wrapper.element)).toEqual([['a', [], false, true], ['b', [], true, true], ['c', [], true, false]]);
		wrapper.unmount();
	});

	it('首尾不变时，收起节点只重新渲染它自己', async () => {
		const rendered: string[] = [];
		const wrapper = mount(Tree, {
			props: {
				data: createData(),
				defaultExpandAll: true,
				showLine: true,
				// 行渲染时读取 disabled
				keyValue: {
					disabled: (data: any) => {
						rendered.push(data.label);
						return false;
					}
				} as any
			}
		});
		expect(new Set(rendered).size).toBe(8);
		rendered.length = 0;
		(wrapper.vm as any).getNode('2').collapse();
		await nextTick();
		expect(wrapper.findAll('.vc-tree-node')).toHaveLength(6);
		expect([...new Set(rendered)]).toEqual(['2']);
		wrapper.unmount();
	});

	it('MTree：缩进为 750 稿长度', () => {
		const wrapper = mount(() => (<MTree data={createData()} defaultExpandAll showLine />));
		expect(wrapper.findAll('.vc-tree-node__line')).toHaveLength(6);
		expect(wrapper.find('.vc-tree-node__line').attributes('style')).toContain('--vc-rem');
		wrapper.unmount();
	});

	it('TreeSelect：传给树形面板，级联模式不受影响', async () => {
		const open = async (cascader: boolean) => {
			const wrapper = mount(() => (
				<TreeSelect data={createData()} modelValue="1-1-1" showLine cascader={cascader} portal={false} />
			), { attachTo: document.body });
			await wrapper.find('.vc-tree-select').trigger('click');
			await sleep(50);
			const result = {
				tree: !!document.querySelector('.vc-tree--show-line'),
				lines: document.querySelectorAll('.vc-tree-node__line').length
			};
			wrapper.unmount();
			return result;
		};
		const tree = await open(false);
		expect(tree.tree).toBe(true);
		expect(tree.lines).toBeGreaterThan(0);
		expect(await open(true)).toEqual({ tree: false, lines: 0 });
	});

	it('MTreeSelect：传给弹层里的树', async () => {
		const wrapper = mount(() => (
			<MTreeSelect data={createData()} modelValue="1-1-1" showLine />
		), { attachTo: document.body });
		await wrapper.find('.vcm-tree-select').trigger('click');
		await sleep(50);
		expect(document.querySelector('.vcm-tree.vc-tree--show-line')).toBeTruthy();
		wrapper.unmount();
	});
});
