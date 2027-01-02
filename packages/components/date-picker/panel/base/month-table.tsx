/** @jsxImportSource vue */

import { defineComponent, computed } from 'vue';
import { useLocale } from '../../../locale';

import { getDateTimestamp, value2Array, isDisabledMonth } from '../../helper/utils';
import { defineEvents } from '../../../_internal/events';

interface Events {
	'pick': [date: Date];
	'range-change': [date: Date];
}

const emits = defineEvents<Events>({ 'pick': null, 'range-change': null });

const COMPONENT_NAME = 'vc-month-table';

export const MonthTable = defineComponent({
	name: COMPONENT_NAME,
	props: {
		value: Array,
		panelDate: Date,
		disabledDate: Function,
		cellClassName: Function,
		rangeState: {
			type: Object,
			default: () => ({
				from: null,
				to: null,
				selecting: false,
				marker: null
			})
		},
	},
	emits,
	setup(props, { emit }) {
		const { t } = useLocale();
		// 各月是否禁用只随年份与 disabledDate 变化：单独缓存，选择、悬停、键入引起的重算不再逐日判断
		const disabledMonths = computed(() => {
			const year = props.panelDate!.getFullYear();
			const disabledDate = props.disabledDate as ((date: Date) => boolean) | undefined;
			return Array.from({ length: 12 }, (_, month) => typeof disabledDate === 'function' && isDisabledMonth(year, month, disabledDate));
		});

		const rows = computed(() => {
			const $rows: any = [[], [], [], []];
			const year = props.panelDate!.getFullYear();
			const selectedMonth = value2Array(props.value);
			const fromTime = getDateTimestamp(props.rangeState.from);
			const toTime = getDateTimestamp(props.rangeState.to);
			for (let i = 0; i < 4; i++) {
				for (let j = 0; j < 3; j++) {
					const cell: any = {};
					cell.month = i * 3 + j;
					cell.date = new Date(year, cell.month, 1);
					const time = cell.date.getTime();
					cell.inRange = time > fromTime && time < toTime;
					cell.start = time === fromTime;
					cell.end = time === toTime;
					cell.disabled = disabledMonths.value[cell.month];
					cell.customClass = typeof props.cellClassName === 'function' && props.cellClassName(cell.month);
					cell.selected = selectedMonth.some((month) => {
						return month && (year === month.getFullYear()) && (cell.month === month.getMonth());
					});
					$rows[i][j] = cell;
				}
			}
			return $rows;
		});

		const getCell = (event: any) => {
			let target = event.target;
			if (target.tagName === 'SPAN') {
				target = target.parentNode.parentNode;
			}
			if (target.tagName === 'DIV') {
				target = target.parentNode;
			}
			if (target.tagName !== 'TD') return {};
			const row = target.parentNode.rowIndex;
			const column = target.cellIndex;
			return {
				cell: rows.value[row][column],
				row,
				column
			};
		};

		const getCellClasses = (cell: any) => {
			const classes: string[] = [];
			if (cell.selected || cell.start || cell.end) { classes.push('is-selected'); }
			if (cell.disabled) { classes.push('is-disabled'); }
			if (cell.empty) { classes.push('is-empty'); }
			if (cell.inRange) { classes.push('is-range'); }

			// TODO 其他情况的样式
			return classes.join(' ');
		};

		const handleClick = (event: any) => {
			const { cell } = getCell(event);
			if (!cell) return;
			if (cell.disabled) return;

			emit('pick', cell.date);
		};

		const handleMouseMove = (event: any) => {
			const { cell } = getCell(event);
			if (!cell) return;

			if (!props.rangeState.selecting || cell.disabled) return;

			emit('range-change', cell.date);
		};

		return () => {
			return (
				<div class="vc-month-table">
					<table
						class="vc-month-table__wrapper"
						cellspacing="0"
						cellpadding="0"
						onClick={handleClick}
						onMousemove={handleMouseMove}
					>
						<tbody>
							{
								rows.value.map((row: any, key: number) => {
									return (
										<tr
											key={key}
											class="vc-month-table__row"
										>
											{
												row.map((cell: any, index: number) => {
													return (
														<td
															key={index}
															class={[getCellClasses(cell), 'vc-month-table__cell']}
														>
															<div>
																<span>{t('vc.DatePicker.month', { value: cell.month + 1 })}</span>
															</div>
														</td>
													);
												})
											}
										</tr>
									);
								})
							}
						</tbody>
					</table>
				</div>
			);
		};
	}
});
