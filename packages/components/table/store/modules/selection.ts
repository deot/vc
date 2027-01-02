import { computed, reactive, toRaw } from 'vue';
import { debounce, isEqual } from 'lodash-es';
import { hasOwn } from '@deot/helper-utils';
import { createRowKeyGetter } from '../../../_internal/row-key';
import { getValuesMap, getRowValue } from '../../utils';
import type { Store } from '../store';
import type { TableSelectAllPayload, TableSelectPayload, TableSelectionChangePayload } from '../../types';

export class Selection {
	store: Store;

	// 行（raw）-> 在可选择行（flatData）中的下标，见 getIndex
	indexMap = computed(() => {
		const map = new Map<unknown, number>();
		this.store.flatData.value.forEach((row: any, index: number) => map.set(toRaw(row), index));
		return map;
	});

	/**
	 * 受控（selectedValues）时的选中项：key -> 行，顺序即 selectedValues 的顺序；
	 * 含不在当前数据中的 key，从未加载过的行为 undefined。states.selection 始终只有当前数据中的行
	 */
	private selected = new Map<unknown, any>();

	constructor(store: Store) {
		this.store = store;
	}

	/**
	 * 行在可选择行（flatData）中的下标，即 selectable 的第二个参数：
	 * 与展开状态无关，表头全选与行内勾选框取值一致；非树形表格即 data 中的下标
	 * @param row 行数据
	 * @returns 下标，不可选择的行（如 expandSelectable 为 false 时的子行）为 -1
	 */
	getIndex(row: any) {
		return this.indexMap.value.get(toRaw(row)) ?? -1;
	}

	isSelected(row: any) {
		const { selection = [] } = this.store.states;
		return selection.includes(row);
	}

	/**
	 * 传了 selectedValues：选中项按 key 保存，不在当前数据中的 key 保留
	 * @returns 是否受控
	 */
	get isControlled() {
		const { selectedValues, primaryKey } = this.store.table.props;
		return !!selectedValues && !!primaryKey;
	}

	/**
	 * 外部写入 selectedValues，不触发事件；与当前相同（自己发出的回写）时跳过
	 * @param values 已选行的 key
	 */
	setValues(values: any[]) {
		if (!this.isControlled || isEqual(values, this.getValues())) return;
		this.selected = new Map(values.map(key => [key, this.selected.get(key)]));
		this.syncRows();
		this.updateAllSelected();
	}

	/**
	 * states.selection 的写入口：存 raw 行，存成响应式代理后再用原始行查找会找不到
	 * @param rows 当前数据中已选的行
	 */
	private write(rows: any[]) {
		this.store.states.selection = rows.map(toRaw);
	}

	/**
	 * 受控：按 key 取出当前数据中已选的行；数据换了实例时，保存的行对象随之更新
	 */
	private syncRows() {
		const rows: any[] = [];
		if (this.selected.size) {
			const getKey = createRowKeyGetter(this.store.table.props.primaryKey);
			// 从 raw 行取 key：每次勾选、换数据都要遍历全部行，经代理读取慢数倍
			toRaw(this.store.flatData.value).forEach((row: any) => {
				const key = getKey(row);
				if (!this.selected.has(key)) return;
				this.selected.set(key, row);
				rows.push(row);
			});
		}
		this.write(rows);
	}

	/**
	 * data 变化后同步选中项
	 * @param isReplaced 是否换了数据（追加、重排时为 false）
	 */
	sync(isReplaced: boolean) {
		if (this.isControlled) {
			this.syncRows();
		} else if (this.store.states.reserveSelection) {
			this.updateByRowKey();
		} else if (isReplaced) {
			this.clear();
		} else {
			this.clean();
		}
		this.updateAllSelected();
	}

	/**
	 * 树形数据原地增删后，移出不存在的行；reserveSelection 时保留
	 */
	prune() {
		if (this.isControlled || !this.store.states.reserveSelection) this.clean();
		this.updateAllSelected();
	}

	/**
	 * 事件中的 selection：受控时含其它页勾选过的行，从未加载过的行没有行对象，不在其中
	 * @returns 选中的行
	 */
	private getRows(): any[] {
		const rows = this.isControlled
			? [...this.selected.values()].filter(row => row !== void 0)
			: toRaw(this.store.states.selection);
		// 与插槽、其它事件一致，给出的行是响应式的
		return rows.map(row => reactive(row));
	}

	/**
	 * 全部已选行的 key
	 * @returns key，未设置 primaryKey 时为 undefined
	 */
	private getValues(): any[] | undefined {
		const { primaryKey } = this.store.table.props;
		if (this.isControlled) return [...this.selected.keys()];
		return primaryKey ? toRaw(this.store.states.selection).map(createRowKeyGetter(primaryKey)) : void 0;
	}

	private emitChange(selection = this.getRows()) {
		this.store.table.emit('selection-change', { selection, values: this.getValues() } satisfies TableSelectionChangePayload);
	}

	/**
	 * 勾选或取消一批行；受控时发出 update:selectedValues（先于其它事件，事件里读到的已是新值）
	 * @param rows 行
	 * @param value 是否选中
	 * @returns 是否有变化
	 */
	private setRows(rows: any[], value: boolean) {
		const { isControlled, store } = this;
		// 不受控时按 raw 行认
		const getKey = createRowKeyGetter(isControlled ? store.table.props.primaryKey : void 0);
		const selected = isControlled
			? this.selected
			: new Map<unknown, any>(toRaw(store.states.selection).map((row: any) => [toRaw(row), row]));
		let changed = false;

		rows.forEach((row) => {
			const key = getKey(row);
			if (selected.has(key) === value) return;
			value ? selected.set(key, row) : selected.delete(key);
			changed = true;
		});
		if (!changed) return false;

		if (isControlled) {
			this.syncRows();
			store.table.emit('update:selectedValues', this.getValues()!);
		} else {
			this.write([...selected.values()]);
		}
		return true;
	}

	clear() {
		const { states, table } = this.store;
		const changed = this.isControlled ? this.selected.size > 0 : states.selection.length > 0;

		states.isAllSelected = false;
		if (!changed) return;
		this.selected.clear();
		this.write([]);
		this.isControlled && table.emit('update:selectedValues', []);
		this.emitChange();
	}

	clean() {
		if (this.isControlled) return this.syncRows();
		const { primaryKey } = this.store.table.props;
		const { selection = [] } = this.store.states;
		if (!selection.length) return;
		let deleted: any;
		if (primaryKey) {
			deleted = [];
			const selectedMap = getValuesMap(selection, primaryKey);
			// 含树形子行，避免把仍存在的已选子行当作已删除
			const dataMap = getValuesMap(this.store.flatData.value, primaryKey);
			for (const key in selectedMap) {
				if (hasOwn(selectedMap, key) && !dataMap[key]) {
					deleted.push(selectedMap[key].row);
				}
			}
		} else {
			deleted = selection.filter((item: any) => {
				return !this.store.flatData.value.includes(item);
			});
		}

		if (deleted.length) {
			this.write(selection.filter((item: any) => !deleted.includes(item)));
			this.emitChange();
		}
	}

	toggle(row: any, selected?: any, emitChange = true) {
		const isSelected = this.isControlled
			? this.selected.has(this.store.tree.getKey(row))
			: this.isSelected(row);
		const value = typeof selected === 'boolean' ? selected : !isSelected;
		if (!this.setRows([row], value)) return;

		const selection = this.getRows();
		// 调用 API 修改选中值，不触发 select 事件
		if (emitChange) {
			this.store.table.emit('select', { row, selected: value, selection } satisfies TableSelectPayload);
		}
		this.emitChange(selection);
	}

	/**
	 * 批量选中（程序触发，不 emit select），变化时 emit 一次 selection-change
	 * @param rows 待选中的行
	 */
	add(rows: any[]) {
		this.setRows(rows, true) && this.emitChange();
	}

	toggleAll = debounce(() => {
		const { indeterminate } = this.store.table.props;
		const { selection, isAllSelected, selectable } = this.store.states;

		// 当只选择某些行(但不是全部)时，根据 indeterminate 的值选择或取消选择所有行
		const value = indeterminate
			? !isAllSelected
			: !(isAllSelected || selection.length);

		this.store.states.isAllSelected = value;

		const rows = this.store.flatData.value.filter((row: any, index: number) => {
			return !selectable || selectable.call(null, row, index);
		});
		const changed = this.setRows(rows, value);
		const selection$ = this.getRows();
		changed && this.emitChange(selection$);
		this.store.table.emit('select-all', { selected: value, selection: selection$ } satisfies TableSelectAllPayload);
	}, 10);

	updateByRowKey() {
		const { primaryKey } = this.store.table.props;
		const { selection } = this.store.states;
		const selectedMap = getValuesMap(selection, primaryKey);
		// TODO：这里的代码可以优化
		this.write(this.store.flatData.value.reduce((prev: any[], row: any) => {
			const rowId = getRowValue(row, primaryKey);
			const rowInfo = selectedMap[rowId];
			if (rowInfo) {
				prev.push(row);
			}
			return prev;
		}, []));
	}

	updateAllSelected() {
		const { selectable, data = [] } = this.store.states;

		if (data.length === 0) {
			this.store.states.isAllSelected = false;
			return;
		}

		let isAllSelected = true;
		let selectedCount = 0;

		// 逐行用 selection.includes 判断时，全选后的开销随行数的平方增长
		const selected = new Set(this.store.states.selection.map(toRaw));
		const temp = this.store.flatData.value;
		for (let i = 0, j = temp.length; i < j; i++) {
			const row = temp[i];
			const isRowSelectable = selectable && selectable.call(null, row, i);
			if (!selected.has(toRaw(row))) {
				if (!selectable || isRowSelectable) {
					isAllSelected = false;
					break;
				}
			} else {
				selectedCount++;
			}
		}

		if (selectedCount === 0) isAllSelected = false;
		this.store.states.isAllSelected = isAllSelected;
	}

	rowChanged(row: any) {
		this.toggle(row);
		this.updateAllSelected();
	}
}
