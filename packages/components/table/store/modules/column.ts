import { queuePostFlushCb } from 'vue';
import { concat, isEqual, isNil, omitBy } from 'lodash-es';
import type { Nullable } from '@deot/helper-shared';
import { hasOwn } from '@deot/helper-utils';
import type { TableColumnNode } from '../../table-column/table-column-node';
import { cellForced } from '../../table-column/table-column-config';
import { VcError } from '../../../vc';
import { scaleLength, unscaleLength } from '../../utils';
import { flattenColumnNodes, getAllColumnNodes } from '../utils';
import type { Store } from '../store';
import type { TableColumnMove } from './drag';

export type TableColumnFixed = 'left' | 'right' | false;

/**
 * v-model:column-layout 的项：一个叶子列的显隐、固定与列宽，数组顺序即列顺序
 */
export interface TableColumnLayout {
	// 写回时按它匹配：prop；无 prop 的结构列（selection / index / expand / drag）为 type；都没有或与前面的列重复时为运行时 id（不可持久化）
	key: string;
	// label / prop / type 只读，供列设置面板显示
	label?: string;
	prop?: string;
	type: string;
	hidden: boolean;
	fixed: TableColumnFixed;
	// 拖动或写回的列宽；未调整时省略（跟随 width 属性）。移动端为 750 稿单位
	width?: number;
}

/**
 * 写回的项：只有 key 必填，省略的字段不改；fixed 同 TableColumn 的 fixed 属性
 */
export type TableColumnLayoutInput = Pick<TableColumnLayout, 'key'>
	& Partial<Omit<TableColumnLayout, 'key' | 'fixed'>>
	& { fixed?: boolean | string };

/**
 * 固定方式归一：true 等于 'left'
 * @param v fixed 属性或写回值
 * @returns 'left' | 'right' | false
 */
const normalizeFixed = (v: unknown): TableColumnFixed => {
	if (v === true || v === 'left') return 'left';
	return v === 'right' ? 'right' : false;
};

// 这是一个不纯的函数，遍历时会向 column.states 写入 level/colspan/rowspan
export const columnsToRowsEffect = (v: TableColumnNode[]) => {
	let maxLevel = 1;
	const traverse = (column: TableColumnNode, parent?: TableColumnNode) => {
		if (parent) {
			column.states.level = parent.states.level! + 1;
			if (maxLevel < column.states.level) {
				maxLevel = column.states.level;
			}
		}
		if (column.childNodes.length) {
			let colspan = 0;
			column.childNodes.forEach((subColumn) => {
				traverse(subColumn, column);
				colspan += subColumn.states.colspan;
			});
			column.states.colspan = colspan;
		} else {
			column.states.colspan = 1;
		}
	};

	v.forEach((column) => {
		column.states.level = 1;
		traverse(column);
	});

	const rows: TableColumnNode[][] = [];
	for (let i = 0; i < maxLevel; i++) {
		rows.push([]);
	}

	const allColumns = getAllColumnNodes(v);

	allColumns.forEach((column) => {
		if (!column.childNodes.length) {
			column.states.rowspan = maxLevel - column.states.level! + 1;
		} else {
			column.states.rowspan = 1;
		}
		rows[column.states.level! - 1].push(column);
	});

	return rows;
};

/**
 * 按列根元素在容器中的先后排序（即模板顺序）。
 * 不在容器内的列（卸载中、手工组装无实例）排在末尾并保持原相对顺序。
 * @param columns 同一层级的列节点
 * @param container 该层列元素所在的容器
 * @returns 排序后的新数组（无容器或已有序时返回原数组）
 */
const sortByDom = (columns: TableColumnNode[], container?: Nullable<Element>) => {
	if (!container || columns.length < 2) return columns;
	const getEl = (column: TableColumnNode) => {
		const el = column.instance?.vnode.el as Nullable<Element>;
		return el && el !== container && container.contains(el) ? el : null;
	};
	type Item = { column: TableColumnNode; el: Nullable<Element> };
	const compare = (a: Item, b: Item) => {
		if (!a.el || !b.el) return Number(!a.el) - Number(!b.el);
		if (a.el === b.el) return 0;
		return a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
	};

	const items = columns.map(column => ({ column, el: getEl(column) }));
	// 常见情况已有序：相邻两两比较即可确认，不做完整排序
	if (items.every((item, index) => index === 0 || compare(items[index - 1], item) <= 0)) return columns;
	return items.sort(compare).map(item => item.column);
};

/**
 * 列在外部顺序中的排位：自身 key 有排位时取之，否则取子孙中最靠前的排位（外部顺序多为叶子 key）
 * @param column 列节点
 * @param rank 列 key -> 排位
 * @returns 排位；自身与子孙都不在外部顺序中时为 undefined
 */
const getRank = (column: TableColumnNode, rank: Map<string, number>): number | undefined => {
	const own = rank.get(column.states.key);
	if (own != null) return own;
	let min: number | undefined;
	for (const child of column.childNodes) {
		const value = getRank(child, rank);
		if (value != null && (min == null || value < min)) min = value;
	}
	return min;
};

/**
 * 在模板顺序之上叠加外部顺序：有排位的列按排位，新列跟在其模板中的前一列之后（无前一列时放最前）。
 * @param columns 按模板顺序排列的同一层列节点
 * @param order 外部顺序（列 key）
 * @returns 排序后的新数组
 */
const applyOrder = (columns: TableColumnNode[], order: string[]) => {
	const rank = new Map(order.map((id, index) => [id, index]));
	const ranks = new Map(columns.map(column => [column, getRank(column, rank)]));
	const result = columns
		.filter(column => ranks.get(column) != null)
		.sort((a, b) => ranks.get(a)! - ranks.get(b)!);
	columns.forEach((column, index) => {
		if (ranks.get(column) != null) return;
		const prev = columns[index - 1];
		result.splice(prev ? result.indexOf(prev) + 1 : 0, 0, column);
	});
	return result;
};

export class Column {
	store: Store;

	_sync = {
		snapshot: [] as TableColumnLayout[],
		// 外部写回（v-model:column-layout）或列拖拽得到的列 key 顺序（多为叶子），逐层叠加在模板顺序之上；
		// 与模板顺序一致时为 null，即跟随模板。用 key 而不是 id：写回时还没注册的列（如晚到的列）注册后仍按它排位
		order: null as Nullable<string[]>,
		// 写回过的各列布局（按 key）：之后才注册的列按它恢复显隐、固定与列宽
		layout: new Map<string, TableColumnLayoutInput>()
	};

	// 已提示过 key 不可用的列（按 id），每列只提示一次
	_warned = new Set<string>();

	// Table 挂载后、本次更新中新注册的列；有增删时为 Set（含只有移除的情况），整理后清空
	private pending: Nullable<Set<TableColumnNode>> = null;

	constructor(store: Store) {
		this.store = store;
	}

	/**
	 * 注册列：位置不取挂载时的下标，而是按 DOM 顺序整理
	 * （keyed diff 会倒序挂载新节点，挂载钩子的触发顺序不等于 DOM 顺序）。
	 * 首次挂载时仅收集，由 Table 挂载后统一整理；之后的增删见 schedule
	 * @param column 列节点
	 * @param parent 父列节点（多级表头）
	 */
	insert(column: TableColumnNode, parent?: TableColumnNode) {
		this.getSiblings(parent).push(column);
		this.store.isReady && this.schedule(column);
	}

	remove(column: TableColumnNode, parent?: TableColumnNode) {
		const array = this.getSiblings(parent);
		const index = array.indexOf(column);
		if (index > -1) {
			array.splice(index, 1);
		}
		this.store.isReady && this.schedule();
	}

	/**
	 * Table 挂载后的列增删：同一次更新中的增删（如异步到达的整组列配置）在这次更新的最后合并整理一次，
	 * 而不是每列各整理一次（N 列为 O(N²)）
	 * @param column 新注册的列
	 */
	private schedule(column?: TableColumnNode) {
		if (!this.pending) {
			this.pending = new Set();
			queuePostFlushCb(this.flush);
		}
		column && this.pending.add(column);
	}

	private flush = () => {
		const inserted = this.pending!;
		this.pending = null;
		if (!this.store.isReady) return;
		this.resolveKeys();
		// 晚到的列：按写回过的布局恢复
		new Set(flattenColumnNodes([...inserted])).forEach((leaf) => {
			const item = this._sync.layout.get(leaf.states.key);
			item && this.applyItem(leaf, item);
		});
		this.sortTree();
		// 顺序中的列都到齐后，与模板顺序一致时改为跟随模板
		this._sync.order && this.setOrder(this._sync.order);
		this.store.scheduleLayout(true);
	};

	/**
	 * 一层列（兄弟列）：分组的子列，顶层为 _columns
	 * @param parent 父列节点，省略或 null 时为顶层
	 * @returns 兄弟列数组
	 */
	getSiblings(parent?: Nullable<TableColumnNode>) {
		return parent ? parent.childNodes : this.store.states._columns;
	}

	/**
	 * 按模板（DOM）顺序整理一层列，再叠加列顺序（不修改列节点）
	 * @param parent 父列节点，省略时为顶层
	 * @param order 列 key 顺序；省略时只按模板顺序
	 * @returns 整理后的新数组（已有序时为原数组）
	 */
	arrange(parent?: Nullable<TableColumnNode>, order?: Nullable<string[]>) {
		// 模板容器：顶层为隐藏的列容器，分组内为分组列的根元素
		const container = parent
			? parent.instance?.vnode.el as Nullable<Element>
			: this.store.table.exposed?.hiddenColumns?.value;
		const sorted = sortByDom(this.getSiblings(parent), container);
		return order ? applyOrder(sorted, order) : sorted;
	}

	/**
	 * 按给定顺序整理后的叶子 id 序列（不修改列节点）；省略顺序时即模板顺序
	 * @param order 列 key 顺序
	 * @returns 叶子 id 序列
	 */
	getLeafOrder(order?: Nullable<string[]>) {
		const walk = (parent?: TableColumnNode): string[] => {
			return this.arrange(parent, order).flatMap(column => (column.childNodes.length ? walk(column) : [column.states.id]));
		};
		return walk();
	}

	/**
	 * 记录列顺序：其中的列都已注册且与模板顺序一致时记为 null（跟随模板）；
	 * 还有没注册的列时原样保留，等它们注册后按此排位
	 * @param order 列 key 顺序
	 */
	setOrder(order: Nullable<string[]>) {
		if (!order || !order.length) {
			this._sync.order = null;
			return;
		}
		const keys = new Set(getAllColumnNodes(this.store.states._columns).map(column => column.states.key));
		const complete = order.every(key => keys.has(key));
		this._sync.order = complete && isEqual(this.getLeafOrder(order), this.getLeafOrder()) ? null : order;
	}

	/**
	 * 按模板（DOM）顺序整理一层列；存在外部顺序时再叠加外部顺序（每一层都按排位重排）。
	 * @param parent 父列节点，省略时为顶层
	 * @returns 顺序是否变化
	 */
	sort(parent?: TableColumnNode) {
		const array = this.getSiblings(parent);
		const sorted = this.arrange(parent, this._sync.order);
		const changed = sorted.some((column, index) => column !== array[index]);
		changed && array.splice(0, array.length, ...sorted);
		return changed;
	}

	/**
	 * 整理整棵列树（首次挂载时列仅收集，由 Table 挂载后统一整理）。
	 * @returns 顺序是否变化
	 */
	sortTree() {
		const walk = (parent?: TableColumnNode): boolean => {
			let changed = this.sort(parent);
			this.getSiblings(parent).forEach((column) => {
				if (column.childNodes.length) {
					changed = walk(column) || changed;
				}
			});
			return changed;
		};
		return walk();
	}

	/**
	 * 更新列派生状态（leftFixed/rightFixed/originColumns/headerRows）。
	 * 不调用 Block、不 emit。
	 */
	update() {
		const { states } = this.store;
		const _columns = states._columns || [];
		this.resolveKeys();
		const isLeftFixed = (column: TableColumnNode) => normalizeFixed(column.states.fixed) === 'left';

		// 基于可见树（剔除 hidden）派生 fixed 分组与 headerRows；leaf 为原引用，可直接与 autoFixed 比较
		const visibleColumns = this.cloneVisibleTree(_columns);

		// 最前的 selection 列在存在（可见的）左固定列时随之左固定：只影响分组，不改写列自身的 fixed，
		// 其余列取消固定或被隐藏后随之恢复
		const first = visibleColumns[0];
		const autoFixed = first && first.states.type === 'selection' && !first.states.fixed && visibleColumns.some(isLeftFixed)
			? first
			: null;

		const leftFixedColumns = visibleColumns.filter(column => isLeftFixed(column) || column === autoFixed);
		const rightFixedColumns = visibleColumns.filter(column => column.states.fixed === 'right');
		const notFixedColumns = visibleColumns.filter(column => !column.states.fixed && column !== autoFixed);
		const originColumns = concat(leftFixedColumns, notFixedColumns, rightFixedColumns);
		const headerRows = columnsToRowsEffect(originColumns);

		states.leftFixedColumns = leftFixedColumns;
		states.notFixedColumns = notFixedColumns;
		states.rightFixedColumns = rightFixedColumns;
		states.originColumns = originColumns;
		states.headerRows = headerRows;
	}

	/**
	 * 基于 _columns 生成"可见树"：剔除 hidden 列。
	 * 仅克隆含子列的分组节点（避免 columnsToRowsEffect 把 colspan/level/rowspan
	 * 写回原列节点造成残留）；leaf 列保持原引用，以便 Layout 写回 realWidth/stickyStyle/stickyClass。
	 * @param arr 列节点集合
	 * @returns 可见列节点集合
	 */
	cloneVisibleTree(arr: TableColumnNode[]): TableColumnNode[] {
		const walk = (list: TableColumnNode[]): TableColumnNode[] => {
			const out: TableColumnNode[] = [];
			for (const column of list) {
				if (column.states.hidden) continue;
				if (column.childNodes.length) {
					const children = walk(column.childNodes);
					// 子列全隐藏时父分组也不渲染
					if (children.length === 0) continue;
					out.push(column.cloneNode(children));
				} else {
					out.push(column);
				}
			}
			return out;
		};
		return walk(arr);
	}

	/**
	 * 拖拽排序：把列（分组连同子列）移到同一父级中的新位置，以移动后的叶子顺序作为列顺序，并经 update:columnLayout 发出
	 * @param move 列的移动
	 * @returns 新的列布局（与 update:columnLayout 相同）
	 */
	move(move: TableColumnMove) {
		const { from, to } = move;
		const siblings = this.getSiblings(from.parent);
		siblings.splice(to.index, 0, ...siblings.splice(from.index, 1));
		this.setOrder(flattenColumnNodes(this.store.states._columns).map(column => column.states.key));
		this.store.scheduleLayout(true);
		return this._sync.snapshot;
	}

	/**
	 * 解析各列的 key 并写入 states.key：叶子列为 prop，无 prop 的结构列为 type，都没有或与前面的列重复时为 id；分组为 id。
	 * 重复时退回 id 的是模板中靠后的列，不随拖动、写回的顺序变化。绑定了列布局时，对退回 id 的列在开发环境提示一次
	 */
	resolveKeys() {
		const { _columns } = this.store.states;
		getAllColumnNodes(_columns).forEach((column) => {
			column.childNodes.length && (column.states.key = column.states.id);
		});

		const assign = (leaves: TableColumnNode[]) => {
			const seen = new Set<string>();
			return leaves.filter(({ states }) => {
				// 没有 prop 的结构列（selection / index / expand / drag）以 type 作为 key
				const key = states.prop || (hasOwn(cellForced, states.type) ? states.type : '');
				const fallback = !key || seen.has(key);
				states.key = fallback ? states.id : key;
				seen.add(states.key);
				return fallback;
			});
		};

		const leaves = flattenColumnNodes(_columns);
		let fallbacks = assign(leaves);
		// 调整过顺序时，按模板顺序重新判定重复
		if (fallbacks.length && this._sync.order) {
			const byId = new Map(leaves.map(column => [column.states.id, column]));
			fallbacks = assign(this.getLeafOrder().map(id => byId.get(id)!));
		}
		fallbacks.length && this.warnFallbacks(fallbacks);
	}

	/**
	 * 开发环境提示：列没有可用的 key，列布局只能以运行时 id 匹配，无法持久化
	 * @param columns 退回 id 的列
	 */
	private warnFallbacks(columns: TableColumnNode[]) {
		if (process.env.NODE_ENV !== 'development') return;
		const { props, vnode } = this.store.table;
		const listeners = vnode?.props || {};
		const bound = !!props?.columnLayout?.length
			|| 'onUpdate:columnLayout' in listeners
			|| 'onUpdate:column-layout' in listeners;
		if (!bound) return;
		columns.forEach(({ states }) => {
			if (this._warned.has(states.id)) return;
			this._warned.add(states.id);
			new VcError(
				'table',
				`列「${states.label || states.prop || states.type}」${states.prop ? `的 prop「${states.prop}」与前面的列重复` : '没有 prop'}，`
				+ 'column-layout 只能以运行时 id 匹配它，无法持久化；请设置唯一的 prop'
			);
		});
	}

	/**
	 * 列布局中不影响列分组的字段（label、prop，width 属性变化后作废的列宽）变化：
	 * 在这次更新的最后重新解析 key，发出新的列布局（多列同时变化时只发一次）
	 */
	syncMeta() {
		this.store.isReady && queuePostFlushCb(this.flushMeta);
	}

	private flushMeta = () => {
		if (!this.store.isReady) return;
		this.resolveKeys();
		this.syncToParent();
	};

	/**
	 * 向外部发出 update:columnLayout（内容与上次相同时不发）
	 */
	syncToParent() {
		const layout = this.getColumnLayout();
		if (isEqual(layout, this._sync.snapshot)) return;
		this._sync.snapshot = layout;
		this.store.table.emit('update:columnLayout', layout);
	}

	/**
	 * 当前的列布局（update:columnLayout 发出的内容）：全部叶子列，含被隐藏的；值为 undefined 的字段省略，便于序列化后原样比较
	 * @returns 列布局
	 */
	getColumnLayout() {
		const { unit } = this.store.states;
		return flattenColumnNodes(this.store.states._columns).map(({ states }) => {
			const item: TableColumnLayout = {
				key: states.key,
				label: states.label,
				prop: states.prop,
				type: states.type,
				hidden: !!states.hidden,
				fixed: normalizeFixed(states.fixed),
				width: states.resized ? unscaleLength(states.width, unit) : undefined
			};
			return omitBy(item, isNil) as TableColumnLayout;
		});
	}

	/**
	 * 把一项布局写到列上
	 * @param column 叶子列
	 * @param item 写回的项
	 * @returns 是否有变化
	 */
	private applyItem(column: TableColumnNode, item: TableColumnLayoutInput) {
		const { states } = column;
		let changed = false;
		if ('hidden' in item && !!item.hidden !== !!states.hidden) {
			states.hidden = !!item.hidden;
			changed = true;
		}
		if ('fixed' in item) {
			const fixed = normalizeFixed(item.fixed);
			if (fixed !== normalizeFixed(states.fixed)) {
				states.fixed = fixed;
				changed = true;
			}
		}
		if ('width' in item) {
			if (typeof item.width === 'number') {
				const width = scaleLength(item.width, this.store.states.unit);
				if (!states.resized || width !== states.width) {
					column.setWidth(width);
					changed = true;
				}
			} else if (states.resized) {
				column.resetWidth();
				changed = true;
			}
		}
		return changed;
	}

	/**
	 * 处理外部写回的列布局（v-model:column-layout）：
	 * 	1) 与当前列布局相同（包括 update:columnLayout 的回流）时不处理；
	 * 	2) 空数组恢复默认：顺序跟随模板，显隐、固定、列宽回到 TableColumn 的属性；
	 * 	3) 否则按 key 写 hidden / fixed / width（省略的字段不改），并以列表中的 key 顺序作为列顺序：
	 * 	   列表中没有的列跟在它在模板中的前一列之后；还没注册的列记下来，注册后再按它恢复。
	 * @param v 写回的列布局
	 */
	applyColumnLayout(v: Nullable<TableColumnLayoutInput[]>) {
		if (!Array.isArray(v)) return;
		this.resolveKeys();
		// 按内容而不是标记识别回流：发出后不写回（只监听 update:columnLayout）时，之后的外部修改照常生效
		if (isEqual(v, this.getColumnLayout())) return;
		if (!v.length) {
			this.restore();
			return;
		}

		const columns = new Map(flattenColumnNodes(this.store.states._columns).map(column => [column.states.key, column]));
		let changed = false;
		const keys = new Set<string>();
		v.forEach((item) => {
			if (!item || item.key == null || keys.has(item.key)) return;
			keys.add(item.key);
			this._sync.layout.set(item.key, { ...item });
			const column = columns.get(item.key);
			column && (changed = this.applyItem(column, item) || changed);
		});

		this.setOrder([...keys]);
		changed = this.sortTree() || changed;
		changed && this.store.isReady && this.store.scheduleLayout(true);
	}

	/**
	 * 恢复默认的列布局：清除写回过的布局与列顺序，各列回到 TableColumn 的属性
	 */
	restore() {
		const { _columns } = this.store.states;
		this._sync.layout.clear();
		getAllColumnNodes(_columns).forEach(column => column.restore());
		this.setOrder(null);
		this.sortTree();
		this.store.isReady && this.store.scheduleLayout(true);
	}
}
