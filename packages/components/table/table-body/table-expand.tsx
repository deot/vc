/** @jsxImportSource vue */

import { defineComponent, inject } from 'vue';
import type { PropType } from 'vue';
import type { TableProvide } from '../types';
import type { TableColumnStates } from '../table-column/table-column-node';

/**
 * 展开行内容：作为块内 `<TableGrid />` 的兄弟节点渲染，
 * 输出一条全宽内容行（`vc-table__tr is-expanded` + 全宽 cell）。
 * 高度变化由块级 Resize 观察自然回馈到虚拟化布局。
 */
export const TableExpand = defineComponent({
	name: 'vc-table-expand',
	props: {
		row: {
			type: Object as PropType<Record<string, unknown>>,
			required: true
		},
		rowIndex: {
			type: Number,
			required: true
		},
		// expand 列的展开内容渲染函数
		render: {
			type: Function as PropType<NonNullable<TableColumnStates['renderExpand']>>,
			required: true
		}
	},
	setup(props) {
		const table = inject<TableProvide>('vc-table')!;

		return () => (
			<div class="vc-table__tr is-expanded" data-row={props.rowIndex} data-motion-part="">
				<div class="vc-table__td vc-table__expanded-cell">
					{ props.render({ row: props.row, rowIndex: props.rowIndex, store: table.store }) }
				</div>
			</div>
		);
	}
});
