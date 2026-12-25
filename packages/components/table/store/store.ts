import { computed, toRaw } from 'vue';
import { VcError } from '../../vc';
import { BaseWatcher } from './base-watcher';
import { isSameRows } from './utils';
import {
	Block,
	Column,
	Drag,
	Expand,
	Layout,
	Range,
	Sheet,
	Row,
	Selection,
	Summary,
	Tree
} from './modules';

class Store extends BaseWatcher {
	table: any;

	// 移动端（MTable）：触屏不支持拖动调整行高 / 列宽
	mobile: boolean;
	row: Row;
	expand: Expand;
	tree: Tree;
	block: Block;
	column: Column;
	drag: Drag;
	layout: Layout;
	selection: Selection;
	range: Range;
	sheet: Sheet;
	summary: Summary;

	/**
	 * 可选择的行：树形子行可选择（expandSelectable）时为全部行，否则为根行
	 */
	flatData = computed(() => {
		return this.table.props.expandSelectable ? this.tree.rows : this.states.data;
	});

	/**
	 * Table 是否已挂载（列已收集完）：此前的列注册、外部写入只收集，挂载时统一整理
	 * @returns ~
	 */
	get isReady() {
		return !!this.table.exposed?.isReady?.value;
	}

	constructor(options: any) {
		super();

		if (!options.table) {
			throw new VcError('table', 'table必传');
		}
		this.table = options.table;
		this.mobile = !!options.mobile;

		this.row = new Row(this);
		this.expand = new Expand(this);
		this.tree = new Tree(this);
		this.block = new Block(this);
		this.column = new Column(this);
		this.drag = new Drag(this);
		this.layout = new Layout(this);
		this.selection = new Selection(this);
		this.range = new Range(this);
		this.sheet = new Sheet(this);
		this.summary = new Summary(this);
	}

	/**
	 * 表格最近一次发出（update:data）的记录，用来识别外部的写回；
	 * 写回或换了别的数据后清除，树形表格原地修改引起的同步不清除（写回可能晚于它）。
	 * orders 为发出的数组，重排时还有重排之前的数组：外部不接受这次改动（如异步确认失败）时写回的是它；
	 * length 为发出时的行数
	 */
	private written: { orders: any[][]; length: number } | null = null;

	/**
	 * 表格自己改写 data（触底加载、重置、拖拽排序）并发出，不依赖外部写回
	 * @param data 新的 data（raw 数组）
	 * @param isKept 原有的行是否都还在（追加、重排）：选中项、区域保留；否则按换了数据处理
	 */
	writeData(data: any[], isKept: boolean) {
		const current = toRaw(this.states.data);
		// 只有重排才有"写回原来的顺序"；追加后外部传入较少的行，按新数据处理
		const previous = isKept && current.length === data.length ? current : void 0;
		this.syncData(data, !isKept);
		this.emitData(data, previous);
	}

	/**
	 * 发出 update:data 并记录，外部写回时据此识别
	 * @param data 新的 data（raw 数组）
	 * @param previous 重排之前的 data（raw 数组），追加与原地修改时没有
	 */
	emitData(data: any[], previous?: any[]) {
		this.written = { orders: previous ? [data, previous] : [data], length: data.length };
		this.table.emit('update:data', data);
	}

	/**
	 * 是否为表格发出的数组（或重排之前的数组）的写回：同一个数组，或它的副本（逐项比较 raw 行）。
	 * 树形表格的数据已原地修改，副本与普通的浅拷贝无法区分，按新数据处理
	 * @param data 外部 data（raw 数组）
	 * @returns 是否为写回
	 */
	private isWriteBack(data: any[]) {
		return !!this.written?.orders.some((rows) => {
			return data === rows || (!this.tree.isTree && isSameRows(data, rows));
		});
	}

	/**
	 * 同步外部传入的 data
	 * @param data 外部 data
	 * @returns 是否需要更新布局；写回的正是表格刚写入的数组时已经同步过，返回 false（有 getSpan 时重新合并，仍需更新）
	 */
	setData(data: any[]) {
		const { written } = this;
		const source = toRaw(data);
		const isWriteBack = this.isWriteBack(source);
		// 数据数组是否换了实例（原地增删时仍为同一实例）
		const dataInstanceChanged = !isWriteBack && this.states.data !== data;
		if (isWriteBack || dataInstanceChanged) this.written = null;
		// 行数不同：外部写回后又增删了行，仍要同步
		if (isWriteBack && source === toRaw(this.states.data) && source.length === written!.length) {
			// getSpan 常读取外部的数据（如比较上一行的分组），表格写入时那边还是旧的，写回后重新求值
			if (!this.table.props.getSpan) return false;
			this.updateList();
			return true;
		}

		this.syncData(data, dataInstanceChanged);
		return true;
	}

	private syncData(data: any[], dataInstanceChanged: boolean) {
		// 换了数据实例：区域清空（首次到达的数据不算），随后的 updateList 一并发出
		dataInstanceChanged && this.states.data.length && this.range.clear();
		this.states.data = data;

		// 清理已不存在的行的展开 / 加载状态，再按展开状态重建渲染块
		this.tree.prune();
		this.row.prune([this.states.expandMap, this.layout.rowHeights]);
		this.updateList();

		// 当前行、选中项随数据同步
		this.row.update();
		// 数据晚于 currentRowValue 到达（如异步加载）时，按 currentRowValue 找回当前行
		const { primaryKey, currentRowValue } = this.table.props;
		if (primaryKey && currentRowValue != null && !this.states.currentRow) {
			this.row.setById(currentRowValue);
		}
		if (!this.states.reserveSelection) {
			if (dataInstanceChanged) {
				this.selection.clear();
			} else {
				this.selection.clean();
			}
		} else {
			this.selection.updateByRowKey();
		}
		this.selection.updateAllSelected();
	}

	/**
	 * 重建渲染块：树形表格按展开状态铺平可见行，行号即铺平后的下标
	 * data 变化、树节点展开 / 收起 / 加载、树形数据原地增删后调用
	 */
	updateList() {
		this.states.renderData = this.tree.flatten()?.data || this.states.data;
		this.block.rebuild();
		// 行数、合并变了：区域钳到边界
		this.range.sync();
	}

	updateColumns() {
		this.column.update();
		this.block.updateColumns();
		// 列数、列序变了，列窗口的下标随之失效：先按已知列宽重算，列宽随后由布局更新校正
		this.layout.updateColumnRange(true);
		this.range.sync();
		this.column.syncToParent();
	}

	/**
	 * 切换行的展开状态：存在 expand 列时为展开行，否则为树节点
	 * @param row 行数据
	 * @param expanded 指定展开与否，省略时切换
	 */
	toggleRowExpansion(row: any, expanded?: boolean) {
		if (this.states.expandColumn) {
			this.expand.toggle(row, expanded);
		} else {
			this.tree.toggle(row, expanded);
		}
	}

	/**
	 * 设置展开的行（expanded-values），同时作用于展开行与树节点
	 * @param values 展开行的行值
	 */
	setExpandedValues(values: any[]) {
		this.expand.reset(values);
		this.tree.reset(values);
	}

	// 更新 DOM
	scheduleLayout(needUpdateColumns?: any) {
		if (needUpdateColumns) {
			this.updateColumns();
		}
		this.table.exposed.debouncedUpdateLayout();
	}
}

export { Store };
