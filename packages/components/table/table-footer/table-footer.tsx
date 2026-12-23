import { defineComponent, inject } from 'vue';
import { useStates } from '../store';
import { resolveCells } from '../store/modules';
import { TableGrid } from '../table-grid';
import { getCellSticky } from '../utils';
import type { TableProvide } from '../types';

export const TableFooter = defineComponent({
	name: 'vc-table-footer',
	setup() {
		const table = inject<TableProvide>('vc-table')!;
		const { layout, summary } = table.store;
		const states = useStates({
			columns: 'columns'
		});

		/**
		 * 与表头 / 表体共用 TableGrid：列宽走表根的 --vc-table-columns，首末列内边距由 is-grid-first/last 补；
		 * 固定列由 layout 写入的 sticky 类名与样式表达（见 getCellSticky）；横向虚拟化时只输出参与渲染的列
		 * @param start 块首行的行号
		 * @param rowCount 块的行数
		 * @returns 合计行 cells
		 */
		const buildCells = (start: number, rowCount: number) => {
			return resolveCells({
				plan: summary.plan.value,
				rowStart: start,
				rowCount,
				columnCount: states.columns.length,
				layout
			}).map((cell) => {
				const { rowIndex, columnIndex, colspan } = cell;
				const column = states.columns[columnIndex].states;
				const { stickyClass, stickyStyle } = getCellSticky(states.columns, columnIndex, colspan);
				return {
					...cell,
					key: `${rowIndex}-${column.id}`,
					// columns 为叶子列，恒为 is-leaf；is-follow 为非首行，与上一行之间只留一条线
					class: [column.realAlign, column.labelClass, stickyClass, 'is-leaf', { 'is-follow': rowIndex > 0 }, 'vc-table__td'],
					style: stickyStyle,
					// 与表体单元格一致，列拖拽的变暗样式据此匹配
					attrs: { 'data-column': columnIndex },
					render: () => (
						<div class={['vc-table__cell', column.labelClass]}>
							{ summary.getValue(rowIndex, columnIndex) }
						</div>
					)
				};
			});
		};

		return () => {
			return (
				<div class="vc-table__footer">
					<div class="vc-table__tbody">
						{
							// 与表体的块一致：无纵向合并时一行一块，纵向合并的若干行为一块
							summary.plan.value.blocks.map(({ start, end }) => (
								<TableGrid
									key={start}
									class={start === end ? 'vc-table__tr' : 'vc-table__tr-group'}
									role={start === end ? 'row' : 'rowgroup'}
									columns={states.columns}
									rowStart={start}
									cells={buildCells(start, end - start + 1)}
								/>
							))
						}
					</div>
				</div>
			);
		};
	},

});
