import { defineComponent, computed, inject } from 'vue';
import type { PropType } from 'vue';
import { useStates } from '../store';
import { TableGrid } from '../table-grid';
import { getSummaryValues } from '../utils';
import type { TableColumnStates } from '../table-column/table-column-node';
import type { TableProvide } from '../types';

export const TableFooter = defineComponent({
	name: 'vc-table-footer',
	props: {
		getSummary: Function as PropType<(data: { columns: TableColumnStates[]; data: Record<string, unknown>[] }) => (string | number)[]>,
		sumText: String
	},
	setup(props) {
		const table = inject<TableProvide>('vc-table')!;
		const states = useStates({
			data: 'data',
			columns: 'columns'
		});

		const sums = computed(() => getSummaryValues({
			columns: states.columns.map(node => node.states),
			data: states.data,
			getSummary: props.getSummary,
			sumText: props.sumText
		}));

		/**
		 * 与表头 / 表体共用 TableGrid：列宽走表根的 --vc-table-columns，首末列内边距由 is-grid-first/last 补；
		 * 固定列由 layout 写入的 stickyClass（含交界阴影类）+ stickyStyle 表达；横向虚拟化时只输出参与渲染的列
		 * @returns 合计行 cells
		 */
		const buildCells = () => {
			return table.store.layout.renderedColumns.value.map((columnIndex) => {
				const column = states.columns[columnIndex].states;
				return {
					key: column.id,
					rowIndex: 0,
					columnIndex,
					// columns 为叶子列，恒为 is-leaf
					class: [column.realAlign, column.labelClass, column.stickyClass, 'is-leaf', 'vc-table__td'],
					style: column.stickyStyle,
					// 与表体单元格一致，列拖拽的变暗样式据此匹配
					attrs: { 'data-column': columnIndex },
					render: () => (
						<div class={['vc-table__cell', column.labelClass]}>
							{ sums.value[columnIndex] }
						</div>
					)
				};
			});
		};

		return () => {
			return (
				<div class="vc-table__footer">
					<div class="vc-table__tbody">
						<TableGrid
							class="vc-table__tr"
							role="row"
							columns={states.columns}
							cells={buildCells()}
						/>
					</div>
				</div>
			);
		};
	},

});
