/** @jsxImportSource vue */

import { computed, defineComponent, inject, nextTick, onMounted, ref, toRaw, watch } from 'vue';
import type { SlotsType } from 'vue';
import { MIcon } from '../../icon/index.m';
import { MInputSearch } from '../../input/index.m';
import { MSpin } from '../../spin/index.m';
import { MCustomer } from '../../customer/index.m';
import { useEmpty } from '../../customer/use-empty';
import { MRecycleList } from '../../recycle-list/index.m';
import {
	flattenData,
	getSearchMatch,
	getLabel,
	getSelectRows,
	isMaxReached,
	isMultiple,
	toCurrentValue,
	toModelValue
} from '../utils';
import { renderHighlight } from '../select-search/highlight';
import { useSearchRegex } from '../hooks/use-search-regex';
import { SelectList } from '../select-list';
import type { SelectListExposed } from '../select-list';
import { MSelectSummary } from './select-summary';
import { useRemoteSearch } from './use-remote-search';
import { useSelectedCache } from '../hooks/use-select';
import { props as selectViewProps } from './select-view-props';
import type { OptionLabelSlotProps, SelectRow, TreeData, TreeValue } from '../utils';
import { defineEvents } from '../../_internal/events';

export type Slots = SlotsType<{
	label?: (e: OptionLabelSlotProps) => any;
	empty?: () => any;
}>;

interface Events {
	'update:modelValue': [value: any, labels: string[]];
	'change': [value: any, labels: string[]];
	'select': [payload: MSelectSelectPayload];
	'clear': [];
}

const emits = defineEvents<Events>({ 'update:modelValue': null, 'change': null, 'select': null, 'clear': null });

const COMPONENT_NAME = 'vcm-select-view';

/**
 * select 事件的参数：每次点选一项时触发
 */
export interface MSelectSelectPayload {
	row: TreeData;
	value: TreeValue;
	// 点选后该项是否为选中
	selected: boolean;
}

export const MSelectView = defineComponent({
	name: COMPONENT_NAME,
	props: selectViewProps,
	emits,
	slots: Object as Slots,
	setup(props, { emit, slots, expose }) {
		const formItem = inject<any>('vc-form-item', {});

		// 选中的值
		const values = ref<TreeValue[]>([]);
		const keyword = ref('');
		// 行列表：滚动、定位与行的位置都经它
		const selectList = ref<SelectListExposed>();

		const multiple = computed(() => isMultiple(props.max));
		const selected = computed(() => new Set(values.value));
		const isFull = computed(() => isMaxReached(props.max, values.value.length));

		// 远程搜索：数据为 loadData 的结果，见 useRemoteSearch
		const remote = useRemoteSearch(props, keyword);
		const data = computed(() => remote.getData() as TreeData[]);

		// 本地按文字过滤，远程搜索时同样生效（同桌面端；跳过过滤的选项设 filterable: false）
		const regex = useSearchRegex(() => (props.searchable ? keyword.value : ''), () => getSearchMatch(props.searchMatch, 'Select'));
		const rows = computed(() => getSelectRows(data.value, regex.value));
		// 分组标题吸顶，到分组之后的第一行（'end'）为止；没有分组时为空
		const sticky = computed(() => {
			const ends = new Set<SelectRow | undefined>();
			rows.value.forEach((row, i) => row.group && ends.add(rows.value[i + row.size! + 1]));
			return ends.size ? ({ row }: { row: SelectRow }) => !!row.group || (ends.has(row) && 'end') : undefined;
		});
		// 铺平的选项（含分组内的），用于查找已选项的文字
		const source = computed(() => flattenData(data.value, { parent: true, cascader: true }));

		const isDisabled = (row: TreeData) => !!row.disabled || (isFull.value && !selected.value.has(row.value));

		// 每次提交都是新数组，回传的值直接解析
		watch(
			() => props.modelValue,
			(v) => {
				values.value = toCurrentValue(v, props);
			},
			{ immediate: true }
		);

		// 已选项的文字：远程搜索的结果里没有时沿用上次查到的；与触发区共用记录表（经 Portal 传入时为响应式代理，取原始对象）
		const getCached = useSelectedCache<string>(
			remote.isRemote,
			props.selectedLabels && (toRaw(props.selectedLabels) as Map<unknown, string>)
		);
		const getLabels = () => {
			const found = getCached(values.value, v => getLabel(source.value, v) as string);
			return values.value.map(v => found.get(v) ?? '');
		};

		const sync = () => {
			// 发出副本：外部持有的数组与视图内的值互不影响
			const value = toModelValue(values.value.slice(), props);
			const labels = getLabels();
			emit('update:modelValue', value, labels);
			emit('change', value, labels);
			props.allowDispatch && formItem?.change?.(value);
		};

		/**
		 * 点选一项：单选时替换（点已选中的项不变）；多选时切换，选满后未选中的项不可点
		 * @param row ~
		 */
		const handleSelect = (row: TreeData) => {
			if (isDisabled(row)) return;
			const has = selected.value.has(row.value);
			if (!multiple.value) {
				if (!has) {
					values.value = [row.value];
					sync();
				}
			} else {
				values.value = has
					? values.value.filter(v => v !== row.value)
					: [...values.value, row.value];
				sync();
			}
			emit('select', { row, value: row.value, selected: multiple.value ? !has : true } as MSelectSelectPayload);
		};

		// 点击列表：按行上的 data-index 找到该项（整个列表一个监听）
		const handleOptionsClick = (e: MouseEvent) => {
			const el = (e.target as Element).closest<HTMLElement>('.vcm-select-view__option');
			const row = el && rows.value[+el.dataset.index!];
			row && !row.group && handleSelect(row.item);
		};

		// 清空：先 clear 再提交空值（同桌面端）
		const clear = () => {
			values.value = [];
			emit('clear');
			sync();
		};

		// 第一个已选项滚到列表中间
		const scrollIntoSelected = () => {
			const index = rows.value.findIndex(row => !row.group && selected.value.has(row.item.value));
			index !== -1 && selectList.value?.scrollToIndex(index, 'center');
		};

		// 搜索词、数据变化后列表回到顶部（不停在原来滚到的位置）
		watch(rows, () => selectList.value?.scrollTo(0), { flush: 'post' });

		onMounted(() => nextTick(scrollIntoSelected));

		expose({
			clear,
			scrollIntoSelected,
			getLabels
		});

		const renderLabel = (row: TreeData, index: number, isSelected: boolean) => {
			const render = slots.label || props.renderLabel;
			if (render) {
				return (<MCustomer render={render} label={row.label} row={row} index={index} selected={isSelected} />);
			}
			return renderHighlight(row.label ?? row.value, regex.value);
		};

		// rowIndex：在 rows 中的位置，点击时据此找到该项；index：在选项中（不含分组标题）的位置
		const renderOption = (row: TreeData, rowIndex: number, index: number) => {
			const isSelected = selected.value.has(row.value);
			return (
				<div
					key={row.value}
					data-index={rowIndex}
					class={[
						'vcm-select-view__option',
						{ 'is-selected': isSelected, 'is-disabled': isDisabled(row) }
					]}
				>
					<div class="vcm-select-view__content">
						<div class="vcm-select-view__label">{ renderLabel(row, index, isSelected) }</div>
						{
							row.description != null && row.description !== '' && (
								<MCustomer class="vcm-select-view__description" wrap render={row.description} />
							)
						}
					</div>
					{ isSelected && (<MIcon class="vcm-select-view__icon" type="check" />) }
				</div>
			);
		};

		// 分组标题或选项
		const renderRow = ({ row, index }: { row: SelectRow; index: number }) => {
			return row.group
				? (
						<div key={`group:${row.item.value}`} data-index={index} class="vcm-select-view__group">
							{ row.item.label ?? row.item.value }
						</div>
					)
				: renderOption(row.item, index, row.index!);
		};

		const getEmpty = useEmpty(props, slots, {
			name: 'Select',
			mobile: true,
			isSearching: () => !!regex.value.highlight
		});

		const renderEmpty = () => (
			<MCustomer
				wrap
				class="vcm-select-view__empty"
				render={getEmpty()}
			/>
		);

		return () => {
			return (
				<div class={['vcm-select-view', { 'is-multiple': multiple.value }]}>
					{
						props.searchable && (
							<div class="vcm-select-view__search">
								<MInputSearch
									// placeholder 由 MInputSearch 透传给输入框
									{...(props.searchPlaceholder ? { placeholder: props.searchPlaceholder } : {})}
									modelValue={keyword.value}
									onUpdate:modelValue={(v: string) => (keyword.value = v)}
								>
									{{
										// 远程搜索加载期间：输入框右侧显示加载图标
										append: remote.loading.value ? () => (<MSpin size={28} class="vcm-select-view__loading" />) : void 0
									}}
								</MInputSearch>
							</div>
						)
					}
					<MSelectSummary
						count={values.value.length}
						max={props.max}
						multiple={multiple.value}
						clearable={props.clearable}
						onClear={clear}
					/>
					<div class="vcm-select-view__options" onClick={handleOptionsClick}>
						{
							rows.value.length
								? (
										<SelectList
											ref={selectList}
											data={rows.value}
											virtualized={props.virtualized}
											sticky={sticky.value}
											mobile
											recycleList={MRecycleList}
										>
											{{ default: renderRow, $stable: true }}
										</SelectList>
									)
								// 等待远程搜索的结果时（含防抖期间）留空，不提示无数据
								: !remote.waiting.value && renderEmpty()
						}
					</div>
				</div>
			);
		};
	}
});
