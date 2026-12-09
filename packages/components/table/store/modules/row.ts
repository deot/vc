import { toRaw } from 'vue';
import { getRowValue } from '../../utils';
import type { Store } from '../store';
import type { TableCurrentChangePayload } from '../../types';

export class Row {
	store: Store;

	constructor(store: Store) {
		this.store = store;
	}

	/**
	 * 行的标识：有行值（primaryKey）时为字符串化的行值，数据刷新后同一行的状态（展开、拖动调整过的行高）得以保留
	 * @param row 行数据
	 * @returns 行值字符串；缺少行值时为行对象，避免这些行共用同一个 key
	 */
	getKey(row: any) {
		const { primaryKey } = this.store.table.props;
		const value = primaryKey ? getRowValue(row, primaryKey) : void 0;
		return value == null ? toRaw(row) : `${value}`;
	}

	/**
	 * 清理按行记录的状态（展开、拖动调整过的行高）中已不存在的行
	 * @param maps 以 getKey 为 key 的 Map
	 */
	prune(maps: Map<unknown, unknown>[]) {
		const targets = maps.filter(map => map.size);
		if (!targets.length) return;
		const keys = new Set(this.store.tree.rows.map((row: any) => this.getKey(row)));
		// 遍历原始 Map：响应式 Map 的 forEach 会把对象 key 转为代理，与原始行对象比对不上
		targets.forEach(map => toRaw(map).forEach((_, key) => !keys.has(key) && map.delete(key)));
	}

	setHoverIndex(index: any) {
		this.store.states.hoverRowIndex = index;
	}

	// 设置 currentRow；传 null 取消高亮，变化时 emit current-change
	set(row: any) {
		const old = this.store.states.currentRow;
		this.store.states.currentRow = row;
		if (old !== row) {
			this.store.table.emit('current-change', { row, oldRow: old } satisfies TableCurrentChangePayload);
		}
	}

	// v-model currentRowValue 按 primaryKey 同步，不 emit；树形表格含子行
	setById(id?: number | string) {
		const store = this.store;
		const { primaryKey } = store.table.props;
		const currentRow = store.tree.rows.find((item: any) => getRowValue(item, primaryKey) === id);
		store.states.currentRow = currentRow || null;
	}

	update() {
		const store = this.store;
		const { primaryKey } = store.table.props;
		const oldCurrentRow = store.states.currentRow;
		// 树形表格含子行
		const rows = store.tree.rows;

		// 当 currentRow 不在数据中时，按 primaryKey 找回新数据中的同一行
		if (oldCurrentRow && !rows.includes(oldCurrentRow)) {
			const id = primaryKey ? getRowValue(oldCurrentRow, primaryKey) : void 0;
			const newCurrentRow = (primaryKey && rows.find((item: any) => getRowValue(item, primaryKey) === id)) || null;
			store.states.currentRow = newCurrentRow;
			store.table.emit('current-change', { row: newCurrentRow, oldRow: oldCurrentRow } satisfies TableCurrentChangePayload);
		}
	}
}
