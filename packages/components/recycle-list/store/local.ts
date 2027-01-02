import { toRaw } from 'vue';
import type { Store } from './store';
import { findRowIndexes } from '../../_internal/row-key';

/**
 * 本地数据源与模拟分页游标
 *
 * originalData 同时承接远程页落地，total / buildCount / builtBase 都是对它的索引
 */
export class Local {
	/**
	 * 外部传入的 data 引用，用于 setData 去重（同引用不重复重建）
	 */
	source: any[] | null = null;
	/**
	 * 展平后的原始数据；远程页也写入这里
	 */
	originalData: any[] = [];
	/**
	 * originalData 的总条数
	 */
	total = 0;
	/**
	 * 已构建（布局/测量）的条数；模拟分页游标
	 */
	buildCount = 0;

	constructor(private store: Store) {}

	/**
	 * 是否还有未构建的本地数据
	 * @returns 是否还有未构建数据
	 */
	get hasMore() {
		return this.buildCount < this.total;
	}

	/**
	 * 已构建区间在 originalData 中的起始下标；
	 * inverted 下尾部为视觉底部（初始可见区），取尾部切片
	 * @returns 已构建区间起始下标
	 */
	get builtBase() {
		return this.store.props.inverted ? this.total - this.buildCount : 0;
	}

	/**
	 * 已构建节点对应的原始索引区间 [base, base + rebuildData.length)
	 * @returns [起点, 终点)
	 */
	get builtRange(): [number, number] {
		const base = this.builtBase;
		return [base, base + this.store.states.rebuildData.length];
	}

	/**
	 * 绑定本地数据源并更新游标；同引用返回 false 跳过重建
	 * @param data 外部 data 数组
	 * @returns 是否发生了变更
	 */
	setData(data: any[]): boolean {
		if (data === this.source) return false;
		// inverted 从尾部向前构建：换数据之前记下已构建的最早一条
		const { getKey, props: { inverted, primaryKey } } = this.store;
		const oldest = inverted && this.buildCount ? getKey(this.originalData[this.builtBase]) : undefined;
		this.source = data;

		// 复制一份，不与外部共享同一数组；从原始数组复制，不逐项经过响应式代理
		this.originalData = Array.from(toRaw(data));

		this.total = data.length;
		// 仍构建到原来最早的那条为止：尾部追加的一起构建，不挤掉最早的几条；头部插入的等滚到那里再构建并补偿滚动，画面都不动。
		// 它换到了靠后的位置（如倒序）时保留已构建的条数
		const base = oldest !== undefined ? findRowIndexes(this.originalData, [oldest], primaryKey).get(oldest) : undefined;
		if (base !== undefined) {
			this.buildCount = Math.max(this.total - base, Math.min(this.buildCount, this.total));
			return true;
		}
		// 模拟分页，初始只构建一批；数据变更时保留已构建进度，避免深滚动后内容塌缩
		// 已构建进度覆盖了全部数据时不必再数首批（数的过程要逐项求预估尺寸）
		this.buildCount = this.buildCount >= this.total
			? this.total
			: Math.max(this.buildCount, this.nextBatch(0));
		return true;
	}

	/**
	 * 把一批数据写入 originalData 的指定偏移处（远程分页落地）
	 * 原 Local.setOriginalData / Store.setOriginData
	 * @param start 写入起始下标
	 * @param items 待写入的数据项
	 */
	write(start: number, items: any[]) {
		for (let i = 0; i < items.length; i++) {
			this.originalData[start + i] = items[i];
		}
	}

	/**
	 * 下一批要构建的条数：从已构建区间的边缘起，凑满 batchCount 个需要测量的项为止
	 *
	 * 分批只是为了限制每次放进隐藏池的数量：有预估尺寸的项不进隐藏池，不占批次。
	 * 全部可预估（如固定行高，或已有平均尺寸）时一次构建完，内容尺寸从一开始就完整
	 * @param built 已构建条数
	 * @returns 本批条数
	 */
	private nextBatch(built: number) {
		const { batchCount, inverted, estimateSize } = this.store.props;
		const remain = this.total - built;
		if (!estimateSize) return this.store.nodes.average ? remain : Math.min(batchCount, remain);

		let size = 0;
		let unknown = 0;
		while (size < remain && unknown < batchCount) {
			// 正序向后扫描，inverted 从尾部向前
			const index = inverted ? this.total - built - size - 1 : built + size;
			if (!this.store.nodes.estimate(this.originalData[index], index)) unknown++;
			size++;
		}
		return size;
	}

	/**
	 * 本地数据模拟分页，消费下一批的构建区间并推进 buildCount
	 * @returns 待构建区间；无更多数据时返回 null
	 */
	consumePage(): { start: number; end: number; reversed: boolean } | null {
		if (!this.hasMore) return null;
		const size = this.nextBatch(this.buildCount);
		if (!this.store.props.inverted) {
			const start = this.buildCount;
			this.buildCount += size;
			return { start, end: start + size, reversed: false };
		}
		const end = this.total - this.buildCount;
		this.buildCount += size;
		return { start: end - size, end, reversed: true };
	}

	/**
	 * 清空 originalData（重置加载栈时调用）
	 * 原 Local.clearOriginalData
	 */
	clear() {
		this.originalData = [];
	}
}
