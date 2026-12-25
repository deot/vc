import { toRaw } from 'vue';
import type { Store } from './store';
import { RecycleListItemNode } from './node';
import type { RecycleListItemNodeRaw } from './base-watcher';

/**
 * 节点池：管理 rebuildData 中节点的创建、复用与回收
 *
 * byIndex / pending / real 三个集合必须与 rebuildData 严格同步；
 * 所有创建与回收路径都经 attach / detach，避免跨文件手工维护
 */
export class Nodes {
	/**
	 * 数据索引 -> 节点；inverted 下数组下标与数据索引不对齐，靠它 O(1) 定位
	 */
	byIndex = new Map<number, RecycleListItemNodeRaw>();

	/**
	 * 已有数据、既未测量也没有预估尺寸的节点
	 *
	 * 全量 filter 出这批节点是 O(n)，而它每批构建后都会被读取，
	 * 深滚动下同样会退化成 O(n²)，因此改为增量维护
	 */
	pending = new Set<RecycleListItemNodeRaw>();

	/**
	 * 已拿到数据的节点，用于 O(1) 判断当前是否只剩占位
	 */
	real = new Set<RecycleListItemNodeRaw>();

	constructor(private store: Store) {}

	/**
	 * 同步节点在 pending / real 集合中的归属；写入 size 或 data 后调用即可自洽
	 * 原 BaseWatcher.markPending
	 * @param node 目标节点
	 */
	sync(node: RecycleListItemNodeRaw) {
		const { isPlaceholder, size } = node.raw;
		const pending = !isPlaceholder && !size;

		if (pending !== this.pending.has(node)) {
			pending
				? this.pending.add(node)
				: this.pending.delete(node);
			this.store.states.pendingVersion++;
		}

		isPlaceholder
			? this.real.delete(node)
			: this.real.add(node);
	}

	/**
	 * 登记节点到 byIndex 并同步集合归属
	 *
	 * 还没有尺寸的数据节点先取预估尺寸：有预估尺寸就不算待测，不进隐藏池，渲染后由实测校正
	 * 原 nodeByIndex.set + markPending 内联
	 * @param index 数据索引
	 * @param node 目标节点
	 * @returns 登记后的节点
	 */
	attach(index: number, node: RecycleListItemNodeRaw) {
		this.byIndex.set(index, node);
		if (!node.raw.size && !node.raw.isPlaceholder) {
			node.estimate = this.estimate(node.raw.data, index);
			node.estimate && (node.raw.size = node.estimate);
		}
		this.sync(node);
		return node;
	}

	/**
	 * 数据项的预估尺寸（props.estimateSize，按 states.unit 换算成 px）；没有配置、没有数据或返回无效值时为 0
	 * @param data 行数据
	 * @param index 数据索引
	 * @returns 预估尺寸（px）
	 */
	estimate(data: any, index: number) {
		// 构建时逐项调用：读原始对象，不经响应式代理（estimateSize 的变化由组件同步后调用 reestimate）
		const { estimateSize } = toRaw(this.store.props);
		if (!estimateSize || !data) return 0;
		const size = typeof estimateSize === 'function' ? estimateSize({ row: data, index }) : estimateSize;
		return typeof size === 'number' && size > 0 ? size * toRaw(this.store.states).unit : 0;
	}

	/**
	 * 节点的尺寸是否就是它当前数据的预估值且已排过位：这样的节点重建（清空几何再取预估）结果不变
	 * @param node 目标节点
	 * @param index 数据索引
	 * @returns 是否可以跳过重建
	 */
	private isSettled(node: RecycleListItemNodeRaw, index: number) {
		const { raw } = node;
		const data = this.store.local.originalData[index];
		return !raw.isPlaceholder
			&& raw.column >= 0
			&& node.estimate > 0
			&& raw.size === node.estimate
			&& !!data && raw.data === toRaw(data)
			&& this.estimate(data, index) === node.estimate;
	}

	/**
	 * 从 byIndex / pending / real 三处移除节点
	 * 原 Store.trimPlaceholders 内三连删
	 * @param node 目标节点
	 */
	detach(node: RecycleListItemNodeRaw) {
		this.byIndex.delete(node.raw.index);
		this.real.delete(node);
		if (this.pending.delete(node)) this.store.states.pendingVersion++;
	}

	/**
	 * 清空三个集合并 bump pendingVersion
	 * 原 Store.setData 内清空 nodeByIndex / pendingNodes / realNodes
	 */
	clear() {
		this.byIndex.clear();
		this.pending.clear();
		this.real.clear();
		this.store.states.pendingVersion++;
	}

	/**
	 * 按数据索引取节点；inverted 走 byIndex，正序直接按下标读 rebuildData
	 * @param index 数据索引
	 * @returns 节点；不存在时为 undefined
	 */
	get(index: number) {
		return toRaw(this.store.props).inverted
			? this.byIndex.get(index)
			: toRaw(this.store.states.rebuildData)[index];
	}

	/**
	 * 创建新节点并登记（不放入 rebuildData，由调用方决定位置）
	 * @param index 数据索引
	 * @param data 行数据；缺省则为占位节点
	 * @returns 新建的节点
	 */
	create(index: number, data?: any) {
		return this.attach(index, RecycleListItemNode.of({ index, data }));
	}

	/**
	 * 复用已有节点：更新 index / data、清空几何并重新登记，保持 id 稳定
	 * 原 Nodes.revive / reuseOrCreate 的复用分支
	 * @param node 已有节点
	 * @param index 数据索引
	 * @param data 行数据；缺省则为占位
	 * @returns 复用后的节点
	 */
	rebind(node: RecycleListItemNodeRaw, index: number, data?: any) {
		node.rebind({ index, data });
		return this.attach(index, node);
	}

	/**
	 * 写入实测尺寸并同步 pending 归属
	 * 原 Store.setItemSize
	 * @param node 目标节点
	 * @param size 实测尺寸
	 */
	setSize(node: RecycleListItemNodeRaw, size: number) {
		node.raw.size = size;
		this.sync(node);
	}

	/**
	 * estimateSize 变化后重估已构建的节点
	 *
	 * 只处理预估值变了的节点：依据变了，原尺寸（预估或实测）不再可信，换成新的预估值；撤掉预估时保留原尺寸，它同样只是估计值。
	 * 预估值没变的节点不动，实测过的尺寸得以保留。已渲染的行随后由调用方按 DOM 校正
	 * @returns 是否有节点的预估值变了
	 */
	reestimate() {
		let isChanged = false;
		toRaw(this.store.states.rebuildData).forEach((node) => {
			if (!node || node.raw.isPlaceholder) return;
			const estimate = this.estimate(node.raw.data, node.raw.index);
			if (estimate === node.estimate) return;
			node.estimate = estimate;
			isChanged = true;
			estimate && this.setSize(node, estimate);
		});
		return isChanged;
	}

	/**
	 * 按数据索引写入单条行数据：有则 rebind，无则创建并放入 rebuildData
	 * 原 Store.setItemData
	 * @param index 数据索引
	 * @param data 行数据；缺省则为占位
	 * @returns 更新后的节点
	 */
	upsert(index: number, data?: any) {
		const existing = this.get(index);
		if (existing) return this.rebind(existing, index, data);

		const node = this.create(index, data);
		this.store.props.inverted
			? this.store.states.rebuildData.unshift(node)
			: (this.store.states.rebuildData[index] = node);
		return node;
	}

	/**
	 * 构建 [start, end) 区间的节点，返回待测量的节点
	 *
	 * 有数据且已有尺寸（实测或预估）的节点跳过（force 时不跳过）；其余的复用 rebind，不存在的新建。
	 * inverted 下新建节点整批插到头部，并把可见范围下标同步后移
	 * @param start 区间起点（含）
	 * @param end 区间终点（不含）
	 * @param options 构建选项
	 * @param options.reversed inverted 本地翻页时向前补建更早的数据，逆序后头部保持升序
	 * @param options.force 已测量的节点也重新构建，用于整体重测
	 * @param options.keep force 时仍然跳过的节点（正在渲染的行：保留几何，由调用方按 DOM 重测）
	 * @returns 本次构建、待测量的节点
	 */
	build(
		start: number,
		end: number,
		options: { reversed?: boolean; force?: boolean; keep?: Set<RecycleListItemNodeRaw> } = {}
	) {
		const { states, props, local } = this.store;
		const { reversed, force, keep } = options;
		const nodes: RecycleListItemNodeRaw[] = [];
		const created: RecycleListItemNodeRaw[] = [];
		// 逐项循环里不经响应式代理读取：rebuildData 的写入仍经 states（会触发更新）
		const inverted = toRaw(props).inverted;
		const rebuildData = toRaw(states.rebuildData);

		for (let step = start; step < end; step++) {
			const index = reversed ? end - 1 - (step - start) : step;
			const existing = inverted ? this.byIndex.get(index) : rebuildData[index];
			// 尺寸为 0 表示既没测出来也没有预估，不能当成已完成
			if (!force && existing && !existing.raw.isPlaceholder && existing.raw.size > 0) continue;
			if (existing && keep?.has(existing)) continue;
			// 整体重测时，尺寸仍是预估值、预估值也没变的节点重建后完全一样：跳过，避免等高的长列表每次重测都整表重写
			if (force && existing && this.isSettled(existing, index)) continue;

			if (existing) {
				nodes.push(this.rebind(existing, index, local.originalData[index]));
				continue;
			}
			const node = this.create(index, local.originalData[index]);
			inverted
				? created.push(node)
				: (states.rebuildData[index] = node);
			nodes.push(node);
		}

		// 数组下标只因插到头部的新节点而后移，复用的节点不改变数组长度；
		// 插入前没有行（首次挂载、clear 之后）时没有可见行可跟随，后移只会把范围推出数组
		if (props.inverted && created.length) {
			const hasRows = states.rebuildData.length > 0;
			this.prepend(created);
			if (hasRows) {
				states.firstItemIndex += created.length;
				states.lastItemIndex += created.length;
			}
		}
		return nodes;
	}

	/**
	 * 预分配一批占位节点，返回待构建区间
	 *
	 * 正序只扩展数组长度（空洞在 build 时补齐），inverted 需要真实节点插到头部
	 * @returns 占位区间 [start, end)
	 */
	allocatePlaceholders() {
		const { states, props } = this.store;
		const start = states.rebuildData.length;
		const end = start + props.batchCount;
		if (props.inverted) {
			const created: RecycleListItemNodeRaw[] = [];
			for (let i = start; i < end; i++) {
				created.push(this.create(i));
			}
			this.prepend(created);
		} else {
			states.rebuildData.length = end;
		}
		return { start, end };
	}

	/**
	 * inverted 下新节点整批插到头部
	 *
	 * 逐个 unshift 在响应式数组上是 O(n) 搬移加 O(n) 代理触发，按批构建会退化成 O(n²)；
	 * 一次性替换数组只触发一次更新。逆序还原逐个 unshift 的最终顺序
	 * @param created 本批新建的节点（扫描序）
	 */
	private prepend(created: RecycleListItemNodeRaw[]) {
		if (!created.length) return;
		created.reverse();
		this.store.states.rebuildData = created.concat(toRaw(this.store.states.rebuildData));
	}

	/**
	 * 裁掉尾部（正序）/ 头部（inverted）连续的无效占位节点
	 * @returns 是否发生裁剪
	 */
	trimPlaceholders(): boolean {
		const { states, props } = this.store;
		const current = states.rebuildData;
		const length = current.length;
		const isInvalid = (node: RecycleListItemNodeRaw | undefined) => !node || node.raw.isPlaceholder;

		let count = 0;
		while (count < length && isInvalid(current[props.inverted ? count : length - 1 - count])) count++;
		if (count === 0) return false;

		const trimmed = props.inverted
			? current.slice(0, count)
			: current.slice(length - count);
		states.rebuildData = props.inverted
			? current.slice(count)
			: current.slice(0, length - count);
		trimmed.forEach(node => node && this.detach(node));
		return true;
	}

	/**
	 * 现有节点是否仍与数据一一对应：第 i 个节点承载的就是第 base + i 条数据，新数据只可能多在末尾
	 * @returns 是否都没变
	 */
	private isAligned() {
		const { builtBase, buildCount, originalData } = this.store.local;
		const nodes = toRaw(this.store.states.rebuildData);
		if (nodes.length > buildCount) return false;
		// 逐个下标比较：every 会跳过数组里的空洞（尚未补齐的占位）
		for (let i = 0; i < nodes.length; i++) {
			const raw = nodes[i]?.raw;
			if (raw?.index !== builtBase + i || raw.data !== toRaw(originalData[builtBase + i])) return false;
		}
		return true;
	}

	/**
	 * setData 后按已构建区间重建节点，count 为 0 时得到空数组
	 *
	 * 在末尾追加时现有节点原样保留，只新建多出来的。其余情况整体重建：
	 *
	 * 节点跟着数据项走：与旧数组中引用相同（===）的数据项视为内容未变，认领原来承载它的节点，
	 * 沿用尺寸与几何、不再重测，id 不变，渲染时只是移动位置；删除、插入、排序因此只需测量新出现的数据项。
	 * 没有被认领的位置优先复用同索引的旧节点（保持 id 稳定），几何原样保留：
	 * 尺寸取新数据的预估值，没有预估时沿用旧尺寸作为估计值，都不进隐藏池；
	 * 正在渲染的行原地换成新数据、不会先消失，行渲染出来（或内容变了）时再按实际尺寸校正。
	 * 整页替换（如切换分页）因此不必重测已构建的行。旧节点也没有尺寸时才清空待测。
	 * 原 Store.setData 的节点重建段；复用/新建的选择原 Store.reuseOrCreateNode（private），此处内联为 existing ? rebind : create
	 */
	rebuild() {
		const { states, local } = this.store;
		const { builtBase: base, buildCount: count, originalData } = local;
		const current = toRaw(states.rebuildData);
		if (this.isAligned()) {
			const created: RecycleListItemNodeRaw[] = [];
			for (let index = base + current.length; index < base + count; index++) {
				created.push(this.create(index, originalData[index]));
			}
			// 一次性替换数组只触发一次更新（同 prepend）
			created.length && (states.rebuildData = current.concat(created));
			return;
		}

		// 数据项（raw）-> 原来承载它的节点；raw.data 经响应式写入，存的就是 raw
		const byData = new Map<any, RecycleListItemNodeRaw>();
		const byIndex = new Map<number, RecycleListItemNodeRaw>();
		current.forEach((node) => {
			if (!node) return;
			byIndex.set(node.raw.index, node);
			!node.raw.isPlaceholder && !byData.has(node.raw.data) && byData.set(node.raw.data, node);
		});

		// 先认领：同一个数据项出现多次时只有第一次认领到原节点
		const items = originalData.slice(base, base + count);
		const claimed = new Set<RecycleListItemNodeRaw>();
		const owners = items.map((data) => {
			const node = data ? byData.get(toRaw(data)) : undefined;
			if (!node || claimed.has(node)) return;
			claimed.add(node);
			return node;
		});

		this.clear();
		states.rebuildData = items.map((data, i) => {
			const index = base + i;
			const owner = owners[i];
			// 尺寸为 0 的节点仍待测，交给下一次构建
			if (owner) return this.attach(index, owner.reuse({ index, data }));

			// 新的数据项：预估值优先，其次沿用旧尺寸作为估计值；占位节点的尺寸是骨架的，不沿用
			const existing = byIndex.get(index);
			if (!existing || claimed.has(existing)) return this.create(index, data);
			claimed.add(existing);
			const estimate = data ? this.estimate(data, index) : 0;
			const size = estimate || (data && !existing.raw.isPlaceholder ? existing.raw.size : 0);
			if (!size) return this.rebind(existing, index, data);
			existing.reuse({ index, data });
			existing.estimate = estimate;
			existing.raw.size = size;
			return this.attach(index, existing);
		});
	}
}
