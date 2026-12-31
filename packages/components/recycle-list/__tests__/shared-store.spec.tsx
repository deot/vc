// @vitest-environment jsdom

import { RecycleList, RecycleListStore } from '@deot/vc-components';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { mockViewport, sleep } from './fixtures/load';

const ROW_SIZE = 40;
const COUNT = 500;

mockViewport(200);

// 两个共用 store 的列表，视口高 200、每行 40；返回各自的实例、滚动容器与已渲染的行
const mountPair = async () => {
	const store = new RecycleListStore({ estimateSize: ROW_SIZE });
	const options = { store, data: Array.from({ length: COUNT }, (_, id) => ({ id })), disabled: true, overscan: 0 };
	const second = ref<any>();
	const isFirstShown = ref(true);
	const renderRow = ({ row }: any) => <div class="row" data-id={row.id} />;
	const wrapper = mount(() => (
		<div>
			{ isFirstShown.value && <RecycleList class="first" {...options}>{ renderRow }</RecycleList> }
			<RecycleList ref={second} class="second" {...options}>{ renderRow }</RecycleList>
		</div>
	), { attachTo: document.body });

	const getElement = (name: string) => wrapper.find(`.${name} .vc-recycle-list__wrapper`).element as HTMLElement;
	await sleep(20);

	return {
		wrapper,
		store,
		second,
		isFirstShown,
		getElement,
		// 用户滚动：位置变化后由浏览器派发 scroll
		scroll: async (name: string, top: number, left = 0) => {
			const el = getElement(name);
			el.scrollTop = top;
			el.scrollLeft = left;
			el.dispatchEvent(new Event('scroll'));
			await nextTick();
		},
		getRows: (name: string) => wrapper.findAll(`.${name} .vc-recycle-list__column .row`).map(row => Number(row.attributes('data-id')))
	};
};

describe('共用 store 的列表：谁在滚动，谁就是活动列表', () => {
	it('用键盘等滚动另一个列表：不需要先移入或触摸，两个列表都渲染到新的位置', async () => {
		const { wrapper, store, getElement, scroll, getRows } = await mountPair();
		const [first, second] = store.scroll.leafs;
		expect(store.scroll.currentLeaf).toBe(first);

		await scroll('second', 8000);
		expect(store.scroll.currentLeaf).toBe(second);
		expect(getRows('second')).toContain(200);
		expect(getRows('first')).toContain(200);
		expect(getElement('first').scrollTop).toBe(8000);

		await scroll('first', 4000);
		expect(store.scroll.currentLeaf).toBe(first);
		expect(getRows('first')).toContain(100);
		expect(getElement('second').scrollTop).toBe(4000);
		wrapper.unmount();
	});

	it('在另一个列表上调用 scrollTo / scrollToIndex / reset', async () => {
		const { wrapper, second, getElement, getRows } = await mountPair();
		second.value.scrollTo(8000);
		await nextTick();
		expect(getRows('second')).toContain(200);
		expect(getElement('first').scrollTop).toBe(8000);

		second.value.scrollToIndex(300);
		await nextTick();
		expect(getRows('second')).toContain(300);
		expect(getElement('first').scrollTop).toBe(12000);

		second.value.reset(true);
		getElement('second').dispatchEvent(new Event('scroll'));
		await nextTick();
		expect(getElement('first').scrollTop).toBe(0);
		wrapper.unmount();
	});

	it('同步过来的位置随后派发的 scroll 不算滚动，不会反过来接手', async () => {
		const { wrapper, store, getElement, scroll } = await mountPair();
		const [first, second] = store.scroll.leafs;
		await scroll('first', 2000);
		// 浏览器在下一帧为写入的位置派发 scroll，此时第一个列表已经继续滚动
		getElement('first').scrollTop = 2100;
		getElement('second').dispatchEvent(new Event('scroll'));
		expect(store.scroll.currentLeaf).toBe(first);
		expect(getElement('first').scrollTop).toBe(2100);

		// 只滚动交叉轴也算
		await scroll('second', 2000, 30);
		expect(store.scroll.currentLeaf).toBe(second);
		expect(getElement('first').scrollLeft).toBe(30);
		wrapper.unmount();
	});

	it('活动列表卸载后由其余的列表接手', async () => {
		const { wrapper, store, second, isFirstShown, getRows } = await mountPair();
		const [, leaf] = store.scroll.leafs;
		isFirstShown.value = false;
		await nextTick();
		expect(store.scroll.leafs).toEqual([leaf]);
		expect(store.scroll.currentLeaf).toBe(leaf);

		second.value.scrollTo(12000);
		await nextTick();
		expect(getRows('second')).toContain(300);
		wrapper.unmount();
		expect(store.scroll.currentLeaf).toBe(null);
	});
});
