// @vitest-environment jsdom

import { enableAutoUnmount } from '@vue/test-utils';
import { buildItems, mockGeometry, settle, mountList } from './fixtures/geometry';

const { geometry, resize } = mockGeometry();
enableAutoUnmount(afterEach);

describe('RecycleList：多列的定位', () => {
	it('目标离已构建的末尾不足一屏：下一批构建后补到位', async () => {
		// 多列逐批实测：挂载时构建两批共 80 项、每列 20 项，第 76 项在第 0 列最后一个，滚动会被夹在末端
		const { list, el, scroll } = await mountList({ data: buildItems(200), columns: 4, batchCount: 40, overscan: 5000 });
		list.value.scrollToIndex(76);
		expect(el.scrollTop).toBe(600);
		await scroll(600);
		resize(list.value.scroller.content);
		expect(el.scrollTop).toBe(760);
	});

	it('inverted：按实际位置定位', async () => {
		const data = buildItems(60);
		data.forEach(({ id }) => (geometry.rows[id] = 30 + (id * 37) % 71));
		const estimateSize = ({ row }: any) => geometry.rows[row.id];
		const { list, el } = await mountList({ data, columns: 3, inverted: true, overscan: 5000, estimateSize });
		const { store } = list.value;
		list.value.scrollToIndex(20);
		await settle();
		// 以末端为准核对：同一列里它之后各项的高度之和
		const { raw } = store.nodes.get(20);
		const after = store.states.rebuildData.filter((node: any) => node.raw.column === raw.column && node.raw.index >= 20);
		expect(el.scrollTop).toBe(store.states.contentMaxSize - after.reduce((sum: number, node: any) => sum + node.raw.size, 0));
	});
});
