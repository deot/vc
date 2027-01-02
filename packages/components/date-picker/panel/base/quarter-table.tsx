/** @jsxImportSource vue */

import { defineComponent, computed } from 'vue';
import { getDateTimestamp, getDayCountOfMonth, value2Array, isEmpty } from '../../helper/utils';
import { useLocale } from '../../../locale';
import { defineEvents } from '../../../_internal/events';

interface Events {
	'pick': [dates: Date[]];
	'range-change': [dates: Date[]];
}

const emits = defineEvents<Events>({ 'pick': null, 'range-change': null });

const COMPONENT_NAME = 'vc-quarter-table';

/**
 * 获取季度对应的月份范围
 * @param panelDate ~
 * @param quarter ~
 * @returns ~
 */
const getMonthRange = (panelDate: Date, quarter: number) => {
	const year = panelDate.getFullYear();
	const [startMonth, endMonth] = [quarter * 3, quarter * 3 + 2];
	const endDay = getDayCountOfMonth(year, endMonth);
	return [
		new Date(year, startMonth),
		new Date(year, endMonth, endDay)
	];
};

const getQuarterRangeByMonth = (value: Date) => {
	const month = value.getMonth();
	switch (month) {
		case 0:
		case 2:
			return 0;
		case 3:
		case 5:
			return 1;
		case 6:
		case 8:
			return 2;
		case 9:
		case 11:
			return 3;
		default:
			return false;
	}
};
export const QuarterTable = defineComponent({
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
		const quarterKeys = ['first', 'second', 'third', 'fourth'];
		const rows = computed(() => {
			const $rows: any = [[], []];
			const year = props.panelDate!.getFullYear();
			const selectedQuarter = value2Array(props.value);
			const rangeFromTime = getDateTimestamp(props.rangeState.from);
			const rangeToTime = getDateTimestamp(props.rangeState.to);
			for (let i = 0; i < 2; i++) {
				for (let j = 0; j < 2; j++) {
					const cell: any = {};
					cell.quarter = i * 2 + j; // 值为：0，1，2，3
					cell.dates = getMonthRange(props.panelDate!, cell.quarter);
					const time = [cell.dates[0].getTime(), cell.dates[1].getTime()];

					cell.inRange = time[0] > rangeFromTime && time[1] < rangeToTime;
					cell.start = time[0] === rangeFromTime;
					cell.end = time[1] === rangeToTime;
					cell.disabled = typeof props.disabledDate === 'function' && props.disabledDate(cell.quarter);
					cell.customClass = typeof props.cellClassName === 'function' && props.cellClassName(cell.quarter);
					cell.selected = !isEmpty(selectedQuarter) && selectedQuarter.some((quarter) => {
						return (year === quarter.getFullYear()) && getQuarterRangeByMonth(quarter) === cell.quarter;
					});
					$rows[i][j] = cell;
				}
			}
			return $rows;
		});

		const getCellClasses = (cell: any) => {
			const classes: string[] = [];
			if (cell.selected || cell.start || cell.end) { classes.push('is-selected'); }
			if (cell.disabled) { classes.push('is-disabled'); }
			if (cell.empty) { classes.push('is-empty'); }
			if (cell.inRange) { classes.push('is-range'); }

			// TODO 其他情况的样式
			return classes.join(' ');
		};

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

		const handleClick = (event: any) => {
			const { cell } = getCell(event);
			if (!cell) return;
			if (cell.disabled) return;

			emit('pick', cell.dates);
		};

		const handleMouseMove = (event: any) => {
			const { cell } = getCell(event);
			if (!cell) return;

			if (!props.rangeState.selecting || cell.disabled) return;

			emit('range-change', cell.dates);
		};

		return () => {
			return (
				<div class="vc-quarter-table">
					<table
						class="vc-quarter-table__wrapper"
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
											class="vc-quarter-table__row"
										>
											{
												row.map((cell: any, index: number) => {
													return (
														<td
															key={index}
															class={[getCellClasses(cell), 'vc-quarter-table__cell']}
														>
															<div>
																<span>
																	{t(`vc.DatePicker.quarter.${quarterKeys[cell.quarter]}`)}
																</span>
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
