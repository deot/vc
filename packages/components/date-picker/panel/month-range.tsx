/** @jsxImportSource vue */

import { defineComponent, ref } from 'vue';
import { dayjs } from '../helper/dayjs';
import { props as dateProps } from './base-date-props';
import { useRangeValue } from './use-range-value';
import { value2Array } from '../helper/utils';
import { Confirm, ShortcutsSelect, MonthTable, DateHeader } from './base';

const COMPONENT_NAME = 'vc-monthrange-panel';

export const MonthRangePanel = defineComponent({
	name: COMPONENT_NAME,
	props: {
		...dateProps,
		confirm: {
			type: Boolean,
			default: false
		},
		splitPanels: {
			type: Boolean,
			default: true
		},
	},
	emits: [
		'pick',
		'clear',
		'ok'
	],
	setup(props, { emit }) {
		const { dates, leftPanelDate, rightPanelDate, rangeState, setValue } = useRangeValue(props, { unit: 'year' });
		const currentView = ref('monthrange');

		const handlePanelChange = (panelDate: Date, type: string, position: string) => {
			position === 'left'
				? (leftPanelDate.value = panelDate)
				: (rightPanelDate.value = panelDate);

			if (props.splitPanels) { // 左右面板不联动
				const panelYear = panelDate.getFullYear();
				const leftPanelYear = leftPanelDate.value.getFullYear();
				const rightPanelYear = rightPanelDate.value.getFullYear();
				switch (type) {
					case 'prev-year':
					case 'next-year':
						if (position === 'left' && panelYear >= rightPanelYear) {
							rightPanelDate.value = dayjs(rightPanelDate.value).add(1, 'year').toDate();
						} else if (position === 'right' && panelYear <= leftPanelYear) {
							leftPanelDate.value = dayjs(leftPanelDate.value).subtract(1, 'year').toDate();
						}
						break;
					default:
						break;
				}
			} else {
				switch (type) {
					case 'prev-year':
						rightPanelDate.value = dayjs(rightPanelDate.value).subtract(1, 'year').toDate();
						break;
					case 'next-year':
						leftPanelDate.value = dayjs(leftPanelDate.value).add(1, 'year').toDate();
						break;
					default:
						break;
				}
			}
		};
		// 重新选择日期范围后需要重新选择时间范围
		const handlePick = (value: any) => {
			const { selecting, from, marker } = rangeState.value;
			if (!selecting) {
				dates.value = [];
				rangeState.value = {
					from: value,
					to: null,
					selecting: true,
					marker: value
				};
			} else {
				rangeState.value = {
					from: value < marker ? value : from,
					to: value < marker ? marker : value,
					selecting: false,
					marker
				};
			}

			if (rangeState.value.from && rangeState.value.to) {
				// from && to 都已选择，对外发送事件
				const leftDate = rangeState.value.from;
				const rightDate = rangeState.value.to;
				dates.value = [leftDate, rightDate];
				emit('pick', dates.value);
			}
		};

		const handleRangeChange = (value: Date) => {
			const { from, marker } = rangeState.value;
			if (rangeState.value.selecting && value.getTime() != from.getTime()) {
				rangeState.value = {
					from: value < marker ? value : marker,
					to: value < marker ? marker : value,
					selecting: true,
					marker
				};
			}
		};

		const handleClear = () => {
			emit('clear');
		};

		const handleOK = () => {
			emit('ok', dates.value);
		};

		// 快捷项直接给出起止：写入并定位左右面板，发出选择（是否提交、关闭由 picker 按 confirm 决定）；给出单个日期时起止相同
		const handleShortcutPick = (value: Date | Date[]) => {
			const [start, end = start] = value2Array(value);
			setValue([start, end]);
			emit('pick', dates.value);
		};

		return () => {
			return (
				<div class="vc-monthrange-panel">
					{
						props.shortcuts && props.shortcuts.length > 0 && (
							<ShortcutsSelect
								config={props.shortcuts}
								disabledDate={props.disabledDate}
								onPick={handleShortcutPick}
							/>
						)
					}
					<div class="vc-monthrange-panel__body">
						<div class="vc-monthrange-panel__table">
							<div class="vc-monthrange-panel__content is-left">
								<DateHeader
									currentView={currentView.value}
									panelDate={leftPanelDate.value}
									showNext={props.splitPanels}
									onChange={(panelDate, type) => handlePanelChange(panelDate, type, 'left')}
								/>
								<MonthTable
									value={dates.value}
									panelDate={leftPanelDate.value}
									disabledDate={props.disabledDate}
									rangeState={rangeState.value}
									onPick={value => handlePick(value)}
									// @ts-ignore
									onRangeChange={handleRangeChange}
								/>
							</div>
							<div class="vc-monthrange-panel__content is-right">
								<DateHeader
									currentView={currentView.value}
									panelDate={rightPanelDate.value}
									showNext={props.splitPanels}
									onChange={(panelDate, type) => handlePanelChange(panelDate, type, 'right')}
								/>
								<MonthTable
									value={dates.value}
									panelDate={rightPanelDate.value}
									disabledDate={props.disabledDate}
									rangeState={rangeState.value}
									onPick={value => handlePick(value)}
									// @ts-ignore
									onRangeChange={handleRangeChange}
								/>
							</div>
						</div>
						{
							props.confirm && (
								<Confirm
									showTime={false}
									currentView={currentView.value}
									// @ts-ignore
									onClear={handleClear}
									onOk={handleOK}
								/>
							)
						}
					</div>
				</div>
			);
		};
	}
});
