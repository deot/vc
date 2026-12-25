import { reactive, shallowReactive, computed, nextTick } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import { IS_SERVER, Utils } from '@deot/vc-shared';
import { parseHeight, getRowHeight, computeGridTemplateColumns, getColumnWidth, parseBooleanPair } from '../../utils';
import { VcError } from '../../../vc';
import type { Store } from '../store';
import type { TableColumnNode } from '../../table-column/table-column-node';

// 叶子列下标的闭区间；end < start 为空区间
export type TableColumnRange = { start: number; end: number };

// 横向虚拟化的预渲染距离：视区左右各多渲染的宽度，按视区宽度的比例计
const COLUMN_OVERSCAN = 0.5;

export class Layout {
	table: any;
	store: Store;
	states = reactive({
		height: null as number | null,
		scrollX: false,
		// 表体是否出现纵向滚动：由 table.tsx 按表体 Scroller 实测的 scrollHeight / clientHeight 维护
		scrollY: false,
		bodyWidth: null as any,
		// 表格的可视宽度（px）：加载提示按它居中，不随横向滚动移出视区
		tableWidth: 0,
		tableHeight: null as any,
		headerHeight: 44, // Table Header Height
		appendHeight: 0, // 表体滚动区之外的 append 高度，见 updateElsHeight
		footerHeight: 44, // Table Footer Height
		bodyHeight: null as any, // Table Height - Table Header Height
		/**
		 * 列窗口（横向虚拟化，virtualized 第二项）：渲染的非固定叶子列区间；未开启时为 null，渲染全部列。
		 * 固定列始终渲染，不在区间内
		 */
		columnRange: null as Nullable<TableColumnRange>,
		// 始终渲染的叶子列区间，不受列窗口影响（列拖拽中的被拖列）
		pinnedColumns: null as Nullable<TableColumnRange>,
	});

	/**
	 * grid-template-columns 唯一真源：经表根 `--vc-table-columns` CSS 变量下发，
	 * header / body 的所有 TableGrid 消费 var()，列宽变化只写表根一个节点。
	 */
	templateColumns = computed(() => computeGridTemplateColumns(this.store.states.columns));

	/**
	 * 各叶子列左缘在内容坐标中的偏移（多一项为总宽），与 grid 模板同源
	 */
	columnOffsets = computed(() => {
		const { columns } = this.store.states;
		const offsets = [0];
		for (let i = 0; i < columns.length; i++) {
			offsets.push(offsets[i] + getColumnWidth(columns[i]));
		}
		return offsets;
	});

	/**
	 * 固定列的边界：[左固定列数, 右固定列的起始下标]
	 */
	fixedBounds = computed(() => {
		const { columns, leftFixedLeafColumns, rightFixedLeafColumns } = this.store.states;
		return [leftFixedLeafColumns.length, columns.length - rightFixedLeafColumns.length] as const;
	});

	// 是否触底加载（loadData）
	remote = computed(() => typeof this.table.props.loadData === 'function');

	/**
	 * 规整后的 virtualized（与 draggable 同形）拆成两个布尔：模板里的字面量数组每次渲染都是新引用，布尔不变就不触发依赖方
	 * 	- 行项：只在没有 height / max-height 时决定是否以外部视口虚拟化（有高度时表体本就是虚拟列表）；触底加载时始终虚拟化
	 * 	- 列项：横向虚拟化，见 updateColumnRange
	 */
	externalVirtualized = computed(() => {
		const { height, maxHeight, virtualized } = this.table.props;
		return !height && !maxHeight && (this.remote.value || parseBooleanPair(virtualized)[0]);
	});

	// 表体是否为虚拟列表（RecycleList），否则为一次渲染完的普通列表（NormalList）
	usesRecycleList = computed(() => {
		return !!this.table.props.height || this.remote.value || this.externalVirtualized.value;
	});

	columnVirtualized = computed(() => parseBooleanPair(this.table.props.virtualized)[1]);

	/**
	 * 规整后的 resizable：[行高, 列宽]，缺省都不开启；boolean 只作用于列宽（列宽最常用）。
	 * 触屏（移动端）不支持：拖拽区太窄，且与滚动冲突
	 */
	resizable = computed<[boolean, boolean]>(() => {
		return this.store.mobile ? [false, false] : parseBooleanPair(this.table.props.resizable, 1);
	});

	/**
	 * 拖动调整过的行高（px），key 见 Row#getKey；按 key 订阅，改一行只让它所在的块重渲染。
	 * 数据刷新时清理已不存在的行，关闭行高拖拽时清空
	 */
	rowHeights = shallowReactive(new Map<unknown, number>());

	/**
	 * 行高逐行给出：row-height 为函数，或有拖动调整过的行。
	 * 否则所有行按 row-height 统一（固定或由内容撑开），表体块与虚拟列表的预估尺寸都走单值的快速路径
	 */
	rowHeightVaries = computed(() => typeof this.table.props.rowHeight === 'function' || this.rowHeights.size > 0);

	/**
	 * 参与渲染的叶子列区间（升序、互不相接的闭区间）：左固定列、列窗口、右固定列与钉住的列；
	 * 未开启列虚拟化时为 null，即全部列。renderedColumns 与 isColumnRendered 都由它得出
	 */
	renderedSegments = computed(() => {
		const range = this.states.columnRange;
		// 未开启时不读钉住的列：拖拽钉列不让所有块重渲染
		if (!range) return null;
		const count = this.store.states.columns.length;
		const [left, right] = this.fixedBounds.value;
		const pinned = this.states.pinnedColumns;
		const segments = [[0, left - 1], [range.start, range.end], [right, count - 1]];
		pinned && segments.push([pinned.start, pinned.end]);
		segments.sort((a, b) => a[0] - b[0]);
		return segments.reduce((pre, [start, end]) => {
			end = Math.min(end, count - 1);
			if (start > end) return pre;
			const last = pre[pre.length - 1];
			last && start <= last[1] + 1 ? (last[1] = Math.max(last[1], end)) : pre.push([start, end]);
			return pre;
		}, [] as number[][]);
	});

	/**
	 * 参与渲染的叶子列下标（升序），由 renderedSegments 展开。
	 * 所有块共用这一个数组，内容不变时引用不变（Block#getCells 据此沿用已构建的 cells）
	 */
	renderedColumns = computed((previous?: number[]) => {
		const segments = this.renderedSegments.value || [[0, this.store.states.columns.length - 1]];
		const result: number[] = [];
		segments.forEach(([start, end]) => {
			for (let i = start; i <= end; i++) result.push(i);
		});
		return previous && previous.length === result.length && previous.every((v, i) => v === result[i]) ? previous : result;
	});

	constructor(store: Store) {
		this.store = store;
		this.table = store.table;

		if (!this.table) {
			throw new VcError('table', 'Table Layout 必须包含table实例');
		}
	}

	/**
	 * 把 height / max-height 写到表根的内联样式上；两者共用 states.height
	 * @param value 高度，null / undefined 表示清除
	 * @param prop 样式属性
	 * @returns ~
	 */
	setHeight(value: any, prop = 'height') {
		if (IS_SERVER) return;
		const el = this.table.vnode.el;
		const { unit } = this.store.states;
		// 保留传入的值：根节点还没挂载时稍后重试，须从未换算的值重新算
		const source = value;
		value = parseHeight(value, unit);

		// 清除：移除残留的内联样式；另一者仍生效时沿用它的高度，否则重置由高度派生的布局状态
		if (value === null) {
			el && (el.style[prop] = '');
			const { height, maxHeight } = this.table.props;
			const rest = parseHeight(prop === 'height' ? maxHeight : height, unit);
			this.states.height = rest;
			if (rest === null) {
				this.states.bodyHeight = null;
			}
			return;
		}

		this.states.height = value;
		if (!el) return nextTick(() => this.setHeight(source, prop));

		if (value) {
			el.style[prop] = `${value}px`;
			this.updateElsHeight();
		}
	}

	setMaxHeight(value: any) {
		this.setHeight(value, 'max-height');
	}

	updateElsHeight() {
		if (!this.store.isReady) return nextTick(() => this.updateElsHeight());
		const table = this.table.exposed;
		const headerWrapper = table.headerWrapper.value;
		const appendWrapper = table.appendWrapper.value;
		const footerWrapper = table.footerWrapper.value;

		const { showHeader } = this.table.props;
		// 虚拟列表的 append 在滚动区之外（合计行之上），占用的高度从表体里扣除，否则会把合计行挤出表格；普通列表的 append 随内容滚动
		const appendHeight = appendWrapper && this.usesRecycleList.value ? appendWrapper.offsetHeight : 0;
		this.states.appendHeight = appendHeight;

		if (showHeader && !headerWrapper) return;
		const headerHeight = !showHeader ? 0 : headerWrapper.offsetHeight;
		this.states.headerHeight = headerHeight;

		if (showHeader && headerWrapper.offsetWidth > 0 && (this.store.states.columns || []).length > 0 && headerHeight < 2) {
			return nextTick(() => this.updateElsHeight());
		}

		const tableHeight = this.table.vnode.el.clientHeight;
		this.states.tableHeight = tableHeight;
		const footerHeight = footerWrapper ? footerWrapper.offsetHeight : 0;
		this.states.footerHeight = footerHeight;

		// footerWrapper 中margin-top: -1px
		if (this.states.height !== null) {
			this.states.bodyHeight = tableHeight - headerHeight - appendHeight - footerHeight + (footerWrapper ? 1 : 0);
		}
	}

	updateColumnsWidth() {
		if (IS_SERVER) return;
		const bodyWidth = this.table.vnode.el.clientWidth;
		this.states.tableWidth = bodyWidth;
		let bodyMinWidth = 0;

		const flattenColumns = this.store.states.columns;
		const flexColumns = flattenColumns.filter(column => typeof column.states.width !== 'number');

		const { fit } = this.table.props;

		if (flexColumns.length > 0 && fit) {
			flattenColumns.forEach((column) => {
				// 定宽列复位：全是定宽列时撑满列吸收过剩余宽度（见下方 else 分支），弹性列重新出现后要还原
				typeof column.states.width === 'number' && (column.states.realWidth = column.states.width);
				bodyMinWidth += column.states.width || column.states.minWidth || 80;
			});

			if (bodyMinWidth <= bodyWidth) {
				this.states.scrollX = false;

				const totalFlexWidth = bodyWidth - bodyMinWidth;

				if (flexColumns.length === 1) {
					flexColumns[0].states.realWidth = (flexColumns[0].states.minWidth || 80) + totalFlexWidth;
				} else {
					const allColumnsWidth = flexColumns.reduce((prev: number, column) => prev + (column.states.minWidth || 80), 0);
					const flexWidthPerPixel = totalFlexWidth / allColumnsWidth;
					let noneFirstWidth = 0;

					flexColumns.forEach((column, index) => {
						if (index === 0) return;
						const flexWidth = Math.floor((column.states.minWidth || 80) * flexWidthPerPixel);
						noneFirstWidth += flexWidth;
						column.states.realWidth = (column.states.minWidth || 80) + flexWidth;
					});

					flexColumns[0].states.realWidth = (flexColumns[0].states.minWidth || 80) + totalFlexWidth - noneFirstWidth;
				}
			} else { // HAVE HORIZONTAL SCROLL BAR
				this.states.scrollX = true;
				flexColumns.forEach((column) => {
					column.states.realWidth = column.states.width || column.states.minWidth;
				});
			}

			this.states.bodyWidth = Math.max(bodyMinWidth, bodyWidth);
		} else {
			flattenColumns.forEach((column) => {
				if (!column.states.width && !column.states.minWidth) {
					column.states.realWidth = 80;
				} else {
					column.states.realWidth = column.states.width || column.states.minWidth;
				}

				bodyMinWidth += column.states.realWidth!;
			});

			this.states.scrollX = bodyMinWidth > bodyWidth;

			// fit：列宽之和不足表格宽度时，剩余宽度交给撑满列（见 getFillColumn）；
			// 写进 realWidth，表头 / 表体 / 合计行共用的 grid 模板与 sticky 偏移都由它得出
			const target = fit && bodyMinWidth < bodyWidth ? this.getFillColumn() : void 0;
			if (target) {
				target.states.realWidth! += bodyWidth - bodyMinWidth;
				this.states.bodyWidth = bodyWidth;
			} else {
				this.states.bodyWidth = bodyMinWidth;
			}
		}

		this.syncStickyOffsets();
		this.updateColumnRange(true);
	}

	/**
	 * 跨列 [start, start + colspan) 的格子是否渲染：固定列、与列窗口或钉住的列相交时渲染；未开启列虚拟化时恒渲染
	 * @param start 起始叶子列下标
	 * @param colspan 跨列数
	 * @returns ~
	 */
	isColumnRendered(start: number, colspan = 1) {
		const segments = this.renderedSegments.value;
		const end = start + colspan - 1;
		return !segments || segments.some(segment => start <= segment[1] && end >= segment[0]);
	}

	/**
	 * 按表体的横向滚动位置更新列窗口：视区仍在已渲染的范围内时不变（force 除外），
	 * 否则重算为视区左右各加 COLUMN_OVERSCAN 个视区宽；区间不变时不写，免得所有可见块重渲染。
	 * 表体由滚轮驱动，滚动位置与 scroll 事件在同一帧，窗口随之同帧更新
	 * @param force 列宽、列数或表体宽度变化后强制重算
	 */
	updateColumnRange(force = false) {
		if (IS_SERVER || !this.columnVirtualized.value) {
			this.states.columnRange = null;
			return;
		}
		const body: Nullable<HTMLElement> = this.table.exposed?.bodyXWrapper?.value;
		// 表体挂载前（列首次收集完、表体还没渲染）按表格宽度、滚动位置 0 计
		const width = body?.clientWidth || this.table.vnode.el?.clientWidth || 0;
		const scrollLeft = body?.scrollLeft || 0;
		const offsets = this.columnOffsets.value;
		const [left, right] = this.fixedBounds.value;
		const total = offsets[offsets.length - 1];
		// 非固定列的视区（内容坐标）：去掉左右固定列盖住的部分
		const viewLeft = scrollLeft + offsets[left];
		const viewRight = scrollLeft + width - (total - offsets[right]);
		const range = this.states.columnRange;
		// 视区仍在已渲染的范围内时不换窗口；已到两端的一侧没有更多的列，不算越过
		if (
			!force
			&& range
			&& (range.start <= left || viewLeft >= offsets[range.start])
			&& (range.end >= right - 1 || viewRight <= offsets[range.end + 1])
		) return;

		const overscan = width * COLUMN_OVERSCAN;
		const from = viewLeft - overscan;
		const to = viewRight + overscan;
		const count = right - left;
		// 右缘越过 from 的第一列，到左缘早于 to 的最后一列
		const start = left + Utils.bisectFirst(count, i => offsets[left + i + 1] > from);
		const end = left + Utils.bisectLast(count, i => offsets[left + i] < to);
		if (range && range.start === start && range.end === end) return;
		this.states.columnRange = { start, end };
	}

	/**
	 * 某一行的行高：拖动调整过的优先，其次为 rowHeight。
	 * 在渲染中调用时只订阅这一行调整过的行高；虚拟列表的预估尺寸在响应式上下文之外调用，不订阅（见 RecycleList 的 estimateSize）
	 * @param row 行数据
	 * @param rowIndex 行号
	 * @returns 行高（px）；null 表示由内容撑开
	 */
	getRowHeight(row: any, rowIndex: number) {
		const height = this.rowHeights.get(this.store.row.getKey(row));
		return height ?? getRowHeight(this.table.props.rowHeight, row, rowIndex, this.store.states.unit);
	}

	/**
	 * 写入拖动调整后的行高
	 * @param row 行数据
	 * @param height 行高（px）
	 */
	setRowHeight(row: any, height: number) {
		this.rowHeights.set(this.store.row.getKey(row), height);
	}

	/**
	 * 钉住叶子列区间：不论列窗口如何都渲染（列拖拽中的被拖列），传 null 解除
	 * @param range 叶子列区间
	 */
	pinColumns(range: Nullable<TableColumnRange>) {
		this.states.pinnedColumns = range;
	}

	/**
	 * 吸收剩余宽度的列：从后往前第一个没被用户拖动过的非固定叶子列（全是固定列时在全部列中找）
	 *
	 * 拖动过的列保持拖动后的宽度，否则拖窄撑满列时剩余宽度又会补回给它；都拖动过时不撑满。
	 * cloneVisibleTree 保留叶子列的原引用，这里拿到的即 store.states.columns 中的节点
	 * @returns 叶子列，没有可用的列时为 undefined
	 */
	getFillColumn() {
		const { leafColumns = [], columns = [] } = this.store.states;
		const candidates = leafColumns.length ? leafColumns : columns;
		for (let i = candidates.length - 1; i >= 0; i--) {
			if (!candidates[i].states.resized) return candidates[i];
		}
	}

	/**
	 * 提前计算固定列的 sticky 偏移并写到列节点 states 上（包含分组列及其子列），渲染层（header /
	 * body-row / footer）从 column.stickyStyle / column.stickyClass 直接消费即可。
	 * 	- 偏移按叶子宽度累加（右侧从最右往左）：分组列取其首个（左）/ 末个（右）叶子的偏移；
	 * 	- 与滚动区交界的叶子（左侧最后一个、右侧第一个）及包含它的分组列带阴影类；
	 * 	- 非固定列（含子列）上的 sticky 信息一并清除，避免列从 fixed 切换为非 fixed 时残留。
	 */
	syncStickyOffsets() {
		const { leftFixedColumns = [], rightFixedColumns = [], notFixedColumns = [] } = this.store.states;

		const apply = (columns: TableColumnNode[], side: 'left' | 'right') => {
			let offset = 0;
			// edge: 父级是否位于交界路径上（顶层视为是）；按累加方向排列时，交界列是每层的最后一个
			const walk = (nodes: TableColumnNode[], edge: boolean) => {
				const list = side === 'left' ? nodes : [...nodes].reverse();
				list.forEach((column, index) => {
					const isEdge = edge && index === list.length - 1;
					const start = offset;
					if (column.childNodes.length) {
						walk(column.childNodes, isEdge);
					} else {
						offset += getColumnWidth(column);
					}
					const stickyClass = side === 'left'
						? 'is-fixed-left' + (isEdge ? ' is-fixed-left-tail' : '')
						: 'is-fixed-right' + (isEdge ? ' is-fixed-right-head' : '');
					// 偏移与类名都没变就不写：每次布局都换一个新的样式对象，会让所有可见块重渲染、单元格插槽全部重跑
					const { states } = column;
					if (states.stickyOffset === start && states.stickyClass === stickyClass && states.stickyStyle) return;
					states.stickyOffset = start;
					states.stickyStyle = { position: 'sticky', [side]: `${start}px` };
					states.stickyClass = stickyClass;
				});
			};
			walk(columns, true);
		};

		const clear = (nodes: TableColumnNode[]) => {
			nodes.forEach((column) => {
				if (column.states.stickyStyle) {
					column.states.stickyOffset = void 0;
					column.states.stickyStyle = void 0;
					column.states.stickyClass = void 0;
				}
				column.childNodes.length && clear(column.childNodes);
			});
		};

		apply(leftFixedColumns, 'left');
		apply(rightFixedColumns, 'right');
		clear(notFixedColumns);
	}
}
