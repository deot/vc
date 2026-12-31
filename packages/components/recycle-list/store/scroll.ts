/**
 * 滚动位置：x / y 对应 scrollLeft / scrollTop
 */
export type ScrollPosition = { x: number; y: number };

/**
 * 共用同一 Store 的一个列表，见 hooks/use-scroll-leaf
 */
export type ScrollLeaf = {
	/**
	 * 写入活动列表同步过来的滚动位置
	 */
	sync: (position: ScrollPosition) => void;
};

/**
 * 多个列表的滚动联动：登记 leaf，把活动列表的滚动位置同步到其余列表
 */
export class Scroll {
	/**
	 * 活动列表：最近一次滚动的那个；同步时跳过它，避免回环
	 */
	currentLeaf: ScrollLeaf | null = null;
	/**
	 * 共享同一 Store 的全部挂载实例
	 */
	leafs: ScrollLeaf[] = [];

	/**
	 * 登记一个挂载实例；首个实例自动成为 currentLeaf
	 * @param leaf 列表
	 */
	add(leaf: ScrollLeaf) {
		if (!this.currentLeaf) {
			this.currentLeaf = leaf;
		}
		this.leafs.push(leaf);
	}

	/**
	 * 注销一个挂载实例；它是活动列表时由其余的接手
	 * @param leaf 列表
	 */
	remove(leaf: ScrollLeaf) {
		const index = this.leafs.indexOf(leaf);
		if (index >= 0) this.leafs.splice(index, 1);
		if (this.currentLeaf === leaf) this.currentLeaf = this.leafs[0] || null;
	}

	/**
	 * 把滚动位置同步给除 currentLeaf 外的所有实例
	 * @param e 滚动事件
	 * @param e.target 滚动容器（读取 scrollLeft/scrollTop）
	 */
	broadcast(e: { target: { scrollLeft: number; scrollTop: number } | EventTarget | null }) {
		const target = e.target as { scrollLeft: number; scrollTop: number } | null;
		if (!target) return;
		for (let i = 0; i < this.leafs.length; i++) {
			if (this.leafs[i] === this.currentLeaf) continue;
			this.leafs[i].sync({
				x: target.scrollLeft,
				y: target.scrollTop
			});
		}
	}
}
