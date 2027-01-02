import { toRaw } from 'vue';
import type { Store } from './store';
import { resolveSpan } from '../../grid/utils';
import { isSameSize } from '../../scroller/utils';
import { filterUpdatedInPlace } from '../../_internal/row-key';
import { RecycleListItemNode } from './node';
import type { RecycleListItemNodeRaw } from './base-watcher';

/**
 * 平均尺寸取自最近实测的行数
 */
const SAMPLE_COUNT = 100;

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

	/**
	 * 节点增减、换了数据的次数：依赖"有哪些行"的派生结果据此判断是否过期
	 */
	version = 0;

	/**
	 * 最近实测的行尺寸，见 average
	 */
	private samples: number[] = [];

	/**
	 * samples 的平均值；取样变化后为 0，用到时再算：一次构建上万行时每行都要取
	 */
	private sampleAverage = 0;

	/**
	 * 换数据（rebuild）的次数，与上一次换数据时保留下来的数据项相对顺序是否没变，见 trackRetained
	 */
	private generation = 0;
	private isOrdered = true;

	constructor(private store: Store) {}

	/**
	 * 没有配置 estimateSize 时，其余的行能否按平均尺寸预估
	 *
	 * 多列（瀑布流）校正尺寸会让后面的项换列；inverted 向上滚动时要不断校正并补偿滚动位置，会打断滚动：都逐项实测
	 * @returns 能否预估
	 */
	get isEstimable() {
		const { estimateSize, columns, inverted } = this.store.rawProps;
		return !estimateSize && columns === 1 && !inverted;
	}

	/**
	 * 最近实测的行的平均尺寸（px）；不能预估、还没有实测过时为 0
	 *
	 * 各行等高时就是这个高度，其余的行渲染出来不必校正；不等高时取整，本来就只是估计值，不给整数的行高带进小数。
	 * 每行构建时取一次，渲染出来再校正；不随平均值变化重估，内容尺寸不会来回变
	 * @returns 平均尺寸
	 */
	get average() {
		const { samples } = this;
		if (!samples.length || !this.isEstimable) return 0;
		this.sampleAverage ||= samples.every(size => isSameSize(size, samples[0]))
			? samples[0]
			: Math.round(samples.reduce((sum, size) => sum + size, 0) / samples.length);
		return this.sampleAverage;
	}

	/**
	 * 重新取样
	 * @param sizes 行的实测尺寸
	 */
	resample(sizes: number[]) {
		this.samples = sizes.slice(-SAMPLE_COUNT);
		this.sampleAverage = 0;
	}

	/**
	 * 已构建的全部节点，按排版顺序，不含空洞
	 * @returns 节点（原始数组的拷贝）
	 */
	get list() {
		return this.store.rawStates.rebuildData.filter(Boolean);
	}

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
	 * 还没有尺寸的数据节点先取预估尺寸（没有配置时为已测过的行的平均尺寸）：有预估尺寸就不算待测，不进隐藏池，渲染后由实测校正
	 * 原 nodeByIndex.set + markPending 内联
	 * @param index 数据索引
	 * @param node 目标节点
	 * @returns 登记后的节点
	 */
	attach(index: number, node: RecycleListItemNodeRaw) {
		this.version++;
		this.byIndex.set(index, node);
		if (!node.raw.size && !node.raw.isPlaceholder) {
			node.estimate = this.estimate(node.raw.data, index);
			node.raw.size = node.estimate || this.average;
		}
		node.raw.span = node.raw.isPlaceholder ? 1 : this.getSpan(node.raw.data, index);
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
		const { estimateSize } = this.store.rawProps;
		if (!estimateSize || !data) return 0;
		const size = typeof estimateSize === 'function' ? estimateSize({ row: data, index }) : estimateSize;
		return typeof size === 'number' && size > 0 ? size * this.store.rawStates.unit : 0;
	}

	/**
	 * 数据项跨几列（props.getSpan），至少为 1；不按列数截断，列数变化后不必重新求
	 * @param data 行数据
	 * @param index 数据索引
	 * @returns 列数
	 */
	getSpan(data: any, index: number) {
		const { getSpan } = this.store.rawProps;
		if (!getSpan) return 1;
		return Math.max(1, Math.floor(resolveSpan(getSpan({ row: data, index })).colspan || 1));
	}

	/**
	 * getSpan 变化后重新求已构建节点的跨列数
	 * @returns 是否有节点占的列数变了
	 */
	respan() {
		const { columns } = this.store.rawProps;
		let isChanged = false;
		this.version++;
		this.list.forEach(({ raw }) => {
			const span = raw.isPlaceholder ? 1 : this.getSpan(raw.data, raw.index);
			if (Math.min(span, columns) !== Math.min(raw.span, columns)) {
				// 视为还没有排过，从这里开始重排
				raw.column = -1;
				isChanged = true;
			}
			raw.span = span;
		});
		return isChanged;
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
	 * 从各个集合里移除节点
	 * @param node 目标节点
	 */
	detach(node: RecycleListItemNodeRaw) {
		this.version++;
		this.byIndex.delete(node.raw.index);
		this.real.delete(node);
		if (this.pending.delete(node)) this.store.states.pendingVersion++;
	}

	/**
	 * 清空各个集合并 bump pendingVersion
	 * 原 Store.setData 内清空 nodeByIndex / pendingNodes / realNodes
	 */
	clear() {
		this.version++;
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
		return this.store.rawProps.inverted
			? this.byIndex.get(index)
			: this.store.rawStates.rebuildData[index];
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
		size && !node.raw.isPlaceholder && this.resample([...this.samples, size]);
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
		this.store.rawStates.rebuildData.forEach((node) => {
			if (!node || node.raw.isPlaceholder) return;
			if (!this.reestimateNode(node)) return;
			isChanged = true;
			this.sync(node);
		});
		return isChanged;
	}

	/**
	 * 按当前数据重新取一个节点的预估值，变了则换成新的尺寸
	 * @param node 目标节点
	 * @returns 预估值是否变了
	 */
	private reestimateNode(node: RecycleListItemNodeRaw) {
		const estimate = this.estimate(node.raw.data, node.raw.index);
		if (estimate === node.estimate) return false;
		node.estimate = estimate;
		estimate && (node.raw.size = estimate);
		return true;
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
	 * inverted 下新建节点整批插到头部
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
		const { local } = this.store;
		const { reversed, force, keep } = options;
		const nodes: RecycleListItemNodeRaw[] = [];
		const created: RecycleListItemNodeRaw[] = [];
		const add = (node: RecycleListItemNodeRaw) => {
			node.isMeasuring = true;
			nodes.push(node);
		};
		// 逐项循环里不经响应式代理读写：新建的节点最后一次性放进数组，只触发一次更新（同 prepend）
		const { rawProps: { inverted }, rawStates: { rebuildData } } = this.store;

		for (let step = start; step < end; step++) {
			const index = reversed ? end - 1 - (step - start) : step;
			const existing = inverted ? this.byIndex.get(index) : rebuildData[index];
			// 尺寸为 0 表示既没测出来也没有预估，不能当成已完成
			if (!force && existing && !existing.raw.isPlaceholder && existing.raw.size > 0) continue;
			if (existing && keep?.has(existing)) continue;
			// 整体重测时，尺寸仍是预估值、预估值也没变的节点重建后完全一样：跳过，避免等高的长列表每次重测都整表重写
			if (force && existing && this.isSettled(existing, index)) continue;

			if (existing) {
				add(this.rebind(existing, index, local.originalData[index]));
				continue;
			}
			const node = this.create(index, local.originalData[index]);
			created.push(node);
			add(node);
		}

		if (!created.length) return nodes;
		if (inverted) {
			this.prepend(created);
			return nodes;
		}
		const next = rebuildData.slice();
		created.forEach(node => (next[node.raw.index] = node));
		this.replace(next);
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
	 * inverted 下新节点整批插到头部，可见范围的下标同步后移，仍指向原来的行
	 *
	 * 逐个 unshift 在响应式数组上是 O(n) 搬移加 O(n) 代理触发，按批构建会退化成 O(n²)；
	 * 一次性替换数组只触发一次更新。逆序还原逐个 unshift 的最终顺序
	 * @param created 本批新建的节点（扫描序）
	 */
	private prepend(created: RecycleListItemNodeRaw[]) {
		if (!created.length) return;
		const { states, rawStates: { rebuildData } } = this.store;
		created.reverse();
		this.replace(created.concat(rebuildData));
		// 插入前没有行（首次挂载、clear 之后）时没有可见行可跟随，后移只会把范围推出数组
		if (!rebuildData.length) return;
		states.firstItemIndex += created.length;
		states.lastItemIndex += created.length;
	}

	/**
	 * 换成只多出新节点的数组：只触发一次更新，已排过的行不必重排
	 * @param next 新的数组
	 */
	private replace(next: RecycleListItemNodeRaw[]) {
		const { layout, states, rawStates } = this.store;
		layout.adopt(rawStates.rebuildData, next);
		states.rebuildData = next;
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
	 * 重排之前调用，记下此刻的数据
	 * @returns 重排之后判断节点是否还承载着原来的数据项，可以用来对照前后的位置；期间换过数据、保留下来的数据项相对顺序变了（排序、拖拽）时都不算
	 */
	trackRetained() {
		const { generation } = this;
		return (node: RecycleListItemNodeRaw) => {
			if (this.generation !== generation && (!this.isOrdered || node.reassignedAt === this.generation)) return false;
			return this.byIndex.get(node.raw.index) === node;
		};
	}

	/**
	 * 现有节点是否仍与数据一一对应：第 i 个节点承载的就是第 base + i 条数据，新数据只可能多在末尾
	 * @returns 是否都没变
	 */
	isAligned() {
		const { builtBase, buildCount, originalData } = this.store.local;
		const nodes = this.store.rawStates.rebuildData;
		if (nodes.length > buildCount) return false;
		// 逐个下标比较：every 会跳过数组里的空洞（尚未补齐的占位）
		for (let i = 0; i < nodes.length; i++) {
			const raw = nodes[i]?.raw;
			if (raw?.index !== builtBase + i || raw.data !== toRaw(originalData[builtBase + i])) return false;
		}
		return true;
	}

	/**
	 * 数据只在末尾追加时（见 isAligned）：现有节点原样保留，只新建多出来的
	 */
	extend() {
		const { local } = this.store;
		const { builtBase, buildCount, originalData } = local;
		const current = this.store.rawStates.rebuildData;
		const created: RecycleListItemNodeRaw[] = [];
		for (let index = builtBase + current.length; index < builtBase + buildCount; index++) {
			created.push(this.create(index, originalData[index]));
		}
		// 一次性替换数组只触发一次更新（同 prepend）
		created.length && this.replace(current.concat(created));
	}

	/**
	 * setData 后按已构建区间重建节点，count 为 0 时得到空数组
	 *
	 * 节点跟着数据项走：旧数组中标识相同（primaryKey，没有设置时为同一个对象）的数据项认领原来承载它的节点，
	 * 沿用尺寸与几何、不再重测，id 不变，渲染时只是移动位置；删除、插入、排序因此只需测量新出现的数据项。
	 * 标识相同、对象换了新的：内容可能变了，沿用的尺寸只是估计值，预估值变了则换成新的预估值。
	 * 没有被认领的位置优先复用同索引的旧节点（保持 id 稳定），旧节点已被认领时新建；
	 * 尺寸取新数据的预估值，没有预估时沿用被它替换掉的行的尺寸作为估计值，都不进隐藏池：
	 * 这些行不等测量就参与排列，画面不会先空掉，渲染出来（或内容变了）时再按实际尺寸校正。整页替换（如切换分页）因此不必重测。
	 * 原来在这个位置的行还在（只是移开了）时，这一项是插入的，没有可沿用的尺寸：清空待测，同一批插入的行量完后一起出现。
	 * 原 Store.setData 的节点重建段；复用/新建的选择原 Store.reuseOrCreateNode（private），此处内联为 existing ? rebind : create
	 *
	 * 播放动画且新旧数据有共同的项时，没有被认领的位置不复用旧节点：旧的行要留着原来的元素移开、淡出。新节点同样沿用旧尺寸作为估计值。
	 * 没有 primaryKey 时，原地更新的行（见 filterUpdatedInPlace）也认领原来的节点，行里的组件状态与焦点不丢
	 * @param from 变化之前的数据，这次变化播放动画时才有
	 */
	rebuild(from?: readonly unknown[]) {
		const { states, local, getKey } = this.store;
		const { primaryKey } = this.store.rawProps;
		const { builtBase: base, buildCount: count, originalData } = local;
		const current = this.store.rawStates.rebuildData;
		const items = originalData.slice(base, base + count);

		// 头、尾没有变的数据项直接认领原来的节点，只有中间变化的一段才按标识查找：从上万条里增删几条时不必逐条取标识
		const isSame = (node: RecycleListItemNodeRaw | undefined, data: any) => {
			return !!node && !node.raw.isPlaceholder && node.raw.data === toRaw(data);
		};
		const limit = Math.min(current.length, items.length);
		let head = 0;
		while (head < limit && isSame(current[head], items[head])) head++;
		let tail = 0;
		while (tail < limit - head && isSame(current[current.length - 1 - tail], items[count - 1 - tail])) tail++;
		const currentEnd = current.length - tail;
		const itemsEnd = count - tail;

		// 数据项的标识 -> 原来承载它的节点
		const byKey = new Map<any, RecycleListItemNodeRaw>();
		for (let i = head; i < currentEnd; i++) {
			const node = current[i];
			if (!node || node.raw.isPlaceholder) continue;
			const key = getKey(node.raw.data);
			!byKey.has(key) && byKey.set(key, node);
		}

		// 先认领：同一个数据项出现多次时只有第一次认领到原节点
		const claimed = new Set<RecycleListItemNodeRaw>();
		let isOrdered = true;
		let lastIndex = -1;
		const owners = items.map((data, i) => {
			if (i < head) return current[i];
			if (i >= itemsEnd) return current[i - itemsEnd + currentEnd];
			const node = data ? byKey.get(getKey(data)) : undefined;
			if (!node || claimed.has(node)) return;
			claimed.add(node);
			node.raw.index < lastIndex && (isOrdered = false);
			lastIndex = node.raw.index;
			return node;
		});
		this.generation++;
		this.isOrdered = isOrdered;

		// 有共同的项：已构建的区间里没有时，再看其余的数据
		const isRetained = !!from && (
			head + tail + claimed.size > 0
			|| originalData.some((data, index) => (index < base || index >= base + count) && data && byKey.has(getKey(data)))
		);

		// 数据索引 -> 在旧节点数组中的下标：旧节点的索引是连续的，数组里可能有空洞
		const first = current.findIndex(Boolean);
		const offset = first === -1 ? 0 : current[first].raw.index - first;

		// 原地更新的行同样认领原来的节点
		if (isRetained && !primaryKey) {
			const pairs: [unknown, unknown, number][] = [];
			items.forEach((data, i) => {
				const node = current[base + i - offset];
				!owners[i] && data && node && !node.raw.isPlaceholder && pairs.push([getKey(node.raw.data), getKey(data), i]);
			});
			filterUpdatedInPlace(pairs, from, originalData).forEach(([,, i]) => (owners[i] = current[base + i - offset]));
		}

		this.clear();
		states.rebuildData = items.map((data, i) => {
			const index = base + i;
			const owner = owners[i];
			// 尺寸为 0 的节点仍待测，交给下一次构建
			if (owner) {
				const isReplaced = owner.raw.data !== toRaw(data);
				owner.reuse({ index, data });
				isReplaced && this.reestimateNode(owner);
				return this.attach(index, owner);
			}

			// 新的数据项：预估值优先，其次沿用被它替换掉的行的尺寸作为估计值；占位节点的尺寸是骨架的，不沿用
			const position = index - offset;
			const isClaimed = position < head || position >= currentEnd || claimed.has(current[position]);
			const replaced = isClaimed ? void 0 : current[position];
			const existing = isRetained ? void 0 : replaced;
			existing && (existing.reassignedAt = this.generation);
			const estimate = data ? this.estimate(data, index) : 0;
			const size = estimate || (data && replaced && !replaced.raw.isPlaceholder ? replaced.raw.size : 0);
			if (!size) return existing ? this.rebind(existing, index, data) : this.create(index, data);
			const node = existing ? existing.reuse({ index, data }) : RecycleListItemNode.of({ index, data });
			node.estimate = estimate;
			node.raw.size = size;
			return this.attach(index, node);
		});
	}
}
