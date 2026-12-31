import { toRaw } from 'vue';
import type { Store } from './store';
import type { RecycleListItemNodeRaw } from './base-watcher';

/**
 * 分块重排的块大小
 *
 * 每块起点记录一次列高快照，作为增量重排的入口；
 * 块越小重排范围越窄，但快照本身的内存与维护成本越高
 */
const CHUNK_SIZE = 256;

/**
 * 相邻几列里最高的一列的高度，跨这几列的项只能放在它之下
 * @param sizes 各列累积高度
 * @param column 起始列
 * @param span 跨几列
 * @returns 高度
 */
const getOffset = (sizes: number[], column: number, span: number) => {
	let offset = sizes[column];
	for (let i = 1; i < span; i++) {
		offset = Math.max(offset, sizes[column + i]);
	}
	return offset;
};

/**
 * 贪心选择能放得最靠前的位置：跨一列时即当前最短的列
 *
 * inverted 取最后一个最小列，与旧实现的 findIndex / findLastIndex 保持一致
 * @param sizes 各列累积高度
 * @param span 跨几列
 * @param inverted 是否倒置
 * @returns 起始列
 */
const pickColumn = (sizes: number[], span: number, inverted: boolean) => {
	let column = 0;
	let min = getOffset(sizes, 0, span);
	for (let i = 1; i + span <= sizes.length; i++) {
		const offset = getOffset(sizes, i, span);
		if (inverted ? offset <= min : offset < min) {
			column = i;
			min = offset;
		}
	}
	return column;
};

/**
 * 贪心最短列排列在扫描序上严格依赖前序结果，因此整表重排是 O(n)，
 * 而按批构建会让它退化成 O(n²)。
 *
 * 这里按扫描序分块，块起点保存"进入该块前的各列累积高度"，
 * 于是任意一次变化只需要从它所属的块重排到末尾：
 * 追加落在扫描序尾部，成本降到 O(批大小)。
 *
 * 扫描序：正序即数组下标；inverted 从数组末尾（视觉底部）开始。
 * 两种模式下新增项都落在扫描序尾部，块快照因此始终可复用
 */
export class Layout {
	/**
	 * 各块起点处的列高快照
	 */
	private checkpoints: number[][] = [];

	/**
	 * 上次重排时各扫描位采用的 size，用于定位第一个发生变化的位置
	 */
	private laidSizes: number[] = [];

	/**
	 * inverted 下各扫描位"距底部"的原始位置，反转成视觉位置时需要
	 */
	private laidOffsets: number[] = [];

	private laidLength = 0;
	private laidCols = 0;
	private laidInverted = false;
	private laidSource: RecycleListItemNodeRaw[] | null = null;

	constructor(private store: Store) {}

	/**
	 * 丢弃全部增量缓存，下次 refresh 从头重排
	 * 新增（增量分块重排）
	 */
	reset() {
		this.checkpoints = [];
		this.laidSizes = [];
		this.laidOffsets = [];
		this.laidLength = 0;
		this.laidSource = null;
	}

	/**
	 * 扫描序与数组下标互换
	 * 新增（增量分块重排）
	 * @param length rebuildData 长度
	 * @param scan 扫描位（或数组下标）
	 * @returns 对应的数组下标（或扫描位）
	 */
	private indexAt(length: number, scan: number) {
		return this.laidInverted ? length - 1 - scan : scan;
	}

	/**
	 * 上次重排时采用的尺寸，与此刻的 position 对应；raw.size 可能已经换成新量到的
	 * @param index 数组下标
	 * @returns 尺寸；没有排过时为 0
	 */
	sizeAt(index: number) {
		return this.laidSizes[this.indexAt(this.store.rawStates.rebuildData.length, index)] || 0;
	}

	/**
	 * 数组换成了只多出新节点的副本：已排过的扫描位不变，增量缓存继续有效
	 * @param source 原来的数组（原始对象）
	 * @param next 新的数组
	 */
	adopt(source: RecycleListItemNodeRaw[], next: RecycleListItemNodeRaw[]) {
		this.laidSource === source && (this.laidSource = next);
	}

	/**
	 * 扫描序或数据源整体更换时整体失效
	 *
	 * 这两种情况下 size 比较不足以发现变化（新节点 size 同为 0）；
	 * 数组原地增删不改变身份，仍走增量
	 * @param rebuildData 当前节点列表（原始对象）
	 * @param cols 列数
	 * @param inverted 是否倒置
	 */
	private resetIfStale(rebuildData: RecycleListItemNodeRaw[], cols: number, inverted: boolean) {
		if (this.laidCols === cols && this.laidInverted === inverted && this.laidSource === rebuildData) return;
		this.reset();
		this.laidCols = cols;
		this.laidInverted = inverted;
		this.laidSource = rebuildData;
	}

	/**
	 * 第一个需要重排的扫描位
	 *
	 * 纯数字比较，比重排本身的响应式写入低一到两个数量级，
	 * 因此不要求调用方显式上报哪些项变脏。
	 * 两种脏信号：size 与上次重排结果不一致；column 为 -1
	 * （rebind/新建会重置几何信息，重测后 size 可能与原值相同，仅靠 size 无法发现）
	 * 新增（增量分块重排）
	 * @param rebuildData 当前节点列表
	 * @param length rebuildData 长度
	 * @returns 首个脏扫描位；若无脏点则为 min(length, laidLength)
	 */
	private findDirtyScan(rebuildData: RecycleListItemNodeRaw[], length: number) {
		const limit = Math.min(length, this.laidLength);
		for (let scan = 0; scan < limit; scan++) {
			const node = rebuildData[this.indexAt(length, scan)];
			if (!node) {
				if (this.laidSizes[scan] !== 0) return scan;
				continue;
			}
			if (node.raw.size !== this.laidSizes[scan] || node.raw.column < 0) return scan;
		}
		return limit;
	}

	/**
	 * 从脏点所属块的起点恢复列高快照；没有快照则从头开始
	 * @param dirtyScan 首个脏扫描位
	 * @param cols 列数
	 * @returns 重排起点与该处的列高
	 */
	private restoreCheckpoint(dirtyScan: number, cols: number) {
		const chunkIndex = Math.floor(dirtyScan / CHUNK_SIZE);
		const checkpoint = this.checkpoints[chunkIndex];
		return {
			startScan: checkpoint ? chunkIndex * CHUNK_SIZE : 0,
			sizes: checkpoint ? checkpoint.slice() : Array.from({ length: cols }, () => 0)
		};
	}

	/**
	 * 从 startScan 起按扫描序贪心放置，写 column（正序同时写 position，均经 raw）并续写列索引
	 *
	 * inverted 下此时算出的是"距底部"的偏移，先暂存到 laidOffsets，
	 * 等总高确定后由 resolveInvertedPositions 换算
	 * @param rebuildData 当前节点列表
	 * @param length rebuildData 长度
	 * @param startScan 重排起始扫描位
	 * @param sizes 起点处的列高（原地累加）
	 * @param columns 正序下待续写的列索引；inverted 为 null
	 * @returns 是否有节点的 column / position 变了
	 */
	private place(
		rebuildData: RecycleListItemNodeRaw[],
		length: number,
		startScan: number,
		sizes: number[],
		columns: number[][] | null
	) {
		const inverted = this.laidInverted;
		let changed = false;
		for (let scan = startScan; scan < length; scan++) {
			if (scan % CHUNK_SIZE === 0) {
				this.checkpoints[scan / CHUNK_SIZE] = sizes.slice();
			}

			const node = rebuildData[this.indexAt(length, scan)];
			// 还没有量的行（column 仍为 -1）量完再排
			if (!node || (!node.raw.size && node.isMeasuring)) {
				this.laidSizes[scan] = 0;
				continue;
			}

			const raw = node.raw;
			const span = Math.min(raw.span, this.laidCols);
			const column = pickColumn(sizes, span, inverted);
			const offset = getOffset(sizes, column, span);

			if (raw.column !== column) {
				raw.column = column;
				changed = true;
			}
			if (inverted) {
				this.laidOffsets[scan] = offset;
			} else if (raw.position !== offset) {
				raw.position = offset;
				changed = true;
			}

			for (let i = 0; i < span; i++) {
				sizes[column + i] = offset + raw.size;
			}
			this.laidSizes[scan] = raw.size;
			columns?.[column].push(scan);
		}
		return changed;
	}

	/**
	 * inverted：把"距底部"的偏移换算成视觉位置，各列底边对齐
	 *
	 * 总高每次追加都会变，所以这一遍无法增量
	 * @param rebuildData 当前节点列表
	 * @param length rebuildData 长度
	 * @param contentSize 最高的列的高度
	 * @returns 是否有节点的 position 变了
	 */
	private resolveInvertedPositions(rebuildData: RecycleListItemNodeRaw[], length: number, contentSize: number) {
		let changed = false;
		for (let index = 0; index < length; index++) {
			const node = rebuildData[index];
			if (!node || node.raw.column < 0) continue;
			const raw = node.raw;
			const position = contentSize - this.laidOffsets[length - 1 - index] - raw.size;
			if (raw.position !== position) {
				raw.position = position;
				changed = true;
			}
		}
		return changed;
	}

	/**
	 * 按扫描序增量重排 column / position，并同步 contentMaxSize、列索引
	 * 原 Store.refreshItemPosition
	 */
	refresh() {
		const { props, states, position } = this.store;
		const { inverted, columns: cols } = props;
		const rebuildData = toRaw(states.rebuildData);
		const length = rebuildData.length;

		this.resetIfStale(rebuildData, cols, inverted);

		const { startScan, sizes } = this.restoreCheckpoint(this.findDirtyScan(rebuildData, length), cols);
		this.checkpoints.length = Math.floor(startScan / CHUNK_SIZE);
		this.laidSizes.length = length;
		this.laidOffsets.length = inverted ? length : 0;
		this.laidLength = length;

		// 正序下扫描位等于数组下标，列索引可以截断后续写；inverted 位置需整体换算，索引只能全量重建
		const columns = inverted ? null : position.truncate(startScan, cols);
		let changed = this.place(rebuildData, length, startScan, sizes, columns);
		const contentMaxSize = Math.max(...sizes);
		if (inverted) changed = this.resolveInvertedPositions(rebuildData, length, contentMaxSize) || changed;
		// 几何经 raw 写入：有变化时统一触发一次依赖几何的渲染
		changed && states.layoutVersion++;

		states.contentMaxSize = contentMaxSize;
		columns
			? position.set(columns)
			: position.rebuild();
	}
}
