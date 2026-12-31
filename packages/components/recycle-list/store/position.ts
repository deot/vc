import { toRaw } from 'vue';
import { Utils } from '@deot/vc-shared';
import type { Store } from './store';

/**
 * 列索引与可见范围查询
 *
 * 瀑布流里整表的 position 不单调，但每列内部单调，
 * 因此按列保存数组下标，滚动时对每列二分再合并
 */
export class Position {
	/**
	 * 每列内部位置单调的数组下标列表
	 */
	columns: number[][] = [];
	/**
	 * 构建索引时节点的版本：之后节点增减过，或重建过（位置已清空，要等重排，不能再参与二分）时，索引已失效
	 */
	private version = -1;

	constructor(private store: Store) {}

	/**
	 * 写入列索引缓存
	 * 原 Store.setPositionIndex
	 * @param columns 每列的数组下标列表
	 */
	set(columns: number[][]) {
		this.columns = columns;
		this.version = this.store.nodes.version;
	}

	/**
	 * 按当前 rebuildData 全量重建列索引
	 * 原 Store.rebuildPositionIndex
	 * @returns 重建后的 columns
	 */
	rebuild() {
		const cols = this.store.props.columns;
		const columns = Array.from({ length: cols }, () => [] as number[]);
		const rebuildData = toRaw(this.store.states.rebuildData);
		for (let index = 0; index < rebuildData.length; index++) {
			const item = rebuildData[index];
			if (item && item.raw.column >= 0 && columns[item.raw.column]) {
				columns[item.raw.column].push(index);
			}
		}
		this.set(columns);
		return columns;
	}

	/**
	 * 正序下扫描位等于数组下标，重排起点之后的列索引整段失效，
	 * 二分截断后由重排循环续写即可
	 * @param startScan 重排起始扫描位
	 * @param cols 列数
	 * @returns 截断后的 columns（可被续写）
	 */
	truncate(startScan: number, cols: number) {
		const { columns } = this;
		if (startScan === 0 || columns.length !== cols) {
			return Array.from({ length: cols }, () => [] as number[]);
		}

		for (let column = 0; column < cols; column++) {
			const indices = columns[column];
			indices.length = Utils.bisectFirst(indices.length, i => indices[i] >= startScan);
		}
		return columns;
	}

	/**
	 * 按视口位置二分计算可见范围，写入 firstItemIndex / lastItemIndex
	 *
	 * rebuildData 可能在两次 layout.refresh 之间被增删（占位预分配、裁剪）、其中的节点被重建（等待测量），
	 * 此时列索引相对当前数组已失效，先全量重建再查
	 * 原 Store.setRangeByPosition
	 * @param headPosition 视口上沿（content 坐标系）
	 * @param tailPosition 视口下沿（content 坐标系）
	 */
	updateVisibleRange(headPosition: number, tailPosition: number) {
		const { columns: cols } = this.store.props;
		const { states } = this.store;
		// 范围查询是命令式只读操作，绕过深层响应式代理可显著降低滚动热路径开销
		const rebuildData = toRaw(states.rebuildData);
		const length = rebuildData.length;

		if (length === 0) {
			states.firstItemIndex = 0;
			states.lastItemIndex = 0;
			return;
		}

		const stale = this.version !== this.store.nodes.version || this.columns.length !== cols;
		const columns = stale ? this.rebuild() : this.columns;

		let firstIndex = length;
		let lastIndex = -1;
		for (let column = 0; column < columns.length; column++) {
			const indices = columns[column];
			const first = Utils.bisectFirst(indices.length, (i) => {
				const item = rebuildData[indices[i]];
				return item.raw.position + item.raw.size >= headPosition;
			});
			const last = Utils.bisectLast(indices.length, (i) => {
				const item = rebuildData[indices[i]];
				return item.raw.position <= tailPosition;
			});

			if (first <= last) {
				firstIndex = Math.min(firstIndex, indices[first]);
				lastIndex = Math.max(lastIndex, indices[last]);
			}
		}

		// 视口落在所有内容之外时保持原范围，避免闪空
		if (firstIndex === length || lastIndex < 0) return;
		if (firstIndex === states.firstItemIndex && lastIndex === states.lastItemIndex) return;
		states.firstItemIndex = firstIndex;
		states.lastItemIndex = lastIndex;
	}
}
