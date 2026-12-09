import type { Store } from '../store';
import type { TableExpandChangePayload } from '../../types';

/**
 * 展开行（type="expand" 列）：
 * 展开状态按行记录在 store.states.expandMap（key 见 Row#getKey），
 * 未记录的行取 defaultExpandAll，数据刷新后状态自然保留
 */
export class Expand {
	store: Store;

	constructor(store: Store) {
		this.store = store;
	}

	isExpanded(row: any) {
		const { expandMap } = this.store.states;
		const key = this.store.row.getKey(row);
		return expandMap.has(key) ? !!expandMap.get(key) : !!this.store.table.props.defaultExpandAll;
	}

	// 当前已展开的行，按渲染顺序
	getRows() {
		return this.store.states.renderData.filter((row: any) => this.isExpanded(row));
	}

	/**
	 * 切换行的展开状态
	 * @param row 行数据
	 * @param expanded 指定展开与否，省略时切换
	 */
	toggle(row: any, expanded?: boolean) {
		const current = this.isExpanded(row);
		const value = typeof expanded === 'boolean' ? expanded : !current;
		if (value === current) return;

		this.store.states.expandMap.set(this.store.row.getKey(row), value);
		this.store.table.emit('expand-change', {
			type: 'expand',
			row,
			expanded: value,
			expandedRows: this.getRows()
		} satisfies TableExpandChangePayload);
		this.store.scheduleLayout();
	}

	/**
	 * 设置展开的行（expanded-values，需要 primaryKey），其余行取 defaultExpandAll
	 * @param values 展开行的行值
	 */
	reset(values: any[]) {
		const { expandMap } = this.store.states;
		expandMap.clear();
		values.forEach(value => expandMap.set(`${value}`, true));
	}
}
