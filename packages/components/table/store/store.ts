import { computed, toRaw } from 'vue';
import { VcError } from '../../vc';
import { BaseWatcher } from './base-watcher';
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
	 * 表格自己写入 data 后，等待外部写回的行数，见 writeData；-1 表示没有待写回的
	 */
	private writtenLength = -1;

	/**
	 * 表格自己改写 data（触底加载、重置）并经 update:data 发出
	 * @param data 新的 data（raw 数组）
	 * @param isAppend 是否只在末尾追加：选中项、区域保留；否则按换了数据处理
	 */
	writeData(data: any[], isAppend: boolean) {
		this.syncData(data, !isAppend);
		this.writtenLength = data.length;
		this.table.emit('update:data', data);
	}

	/**
	 * 同步外部传入的 data
	 * @param data 外部 data
	 * @returns 是否需要更新布局；绑定 v-model:data 时写回的正是表格刚写入的数组，已经同步过，返回 false
	 */
	setData(data: any[]) {
		const isWriteBack = this.writtenLength === data.length && toRaw(this.states.data) === toRaw(data);
		this.writtenLength = -1;
		if (isWriteBack) return false;

		// 数据数组是否换了实例（原地增删时仍为同一实例）；拖拽排序后外部写回的新数组视为原地重排，保留选中项。
		// 只在换了实例时识别：树形表格拖拽会先原地修改原数组，这次同步不能提前消耗待写回的记录
		this.syncData(data, this.states.data !== data && !this.drag.consume(data));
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
		const tree = this.tree.flatten();
		this.states.renderData = tree ? tree.data : this.states.data;
		this.states.list = this.block.buildInitialList(this.states.renderData, tree?.levels);
		this.block.rebuildMergeList();
		// 行数、合并变了：区域钳到边界
		this.range.sync();
	}

	updateColumns() {
		this.column.update();
		this.block.rebuildMergeList();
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
