/** @jsxImportSource vue */

import { defineComponent, ref, computed, nextTick, provide } from 'vue';
import type { SlotsType } from 'vue';
import { getUid } from '@deot/helper-utils';
import { getItem, flattenData, getSelectRows } from './utils';
import type { TreeData, SelectRow } from './utils';
import { Popover } from '../popover/index';
import { createRowRenderer, OPTION_OWNER_KEY } from './select-option';
import type { OptionOwner, OptionSlotProps, OptionGroupSlotProps } from './select-option';
import { props as selectProps } from './select-props';
import { SelectAll, SelectSearch } from './select-search';
import { SelectTrigger } from './select-trigger';
import { LIST_MAX_HEIGHT, SelectEmpty, SelectList } from './select-list';
import type { SelectTag } from './select-trigger';
import { useSelect, useSelectValue, useSelectedCache, emits } from './hooks/use-select';
import { useNavigate } from './hooks/use-navigate';
import { useLocale } from '../locale';
import { useEmpty } from '../customer/use-empty';

export type Slots = SlotsType<{
	// 未传 data 时放置 Option
	default?: () => any;
	prepend?: () => any;
	option?: (e: OptionSlotProps) => any;
	optionGroup?: (e: OptionGroupSlotProps) => any;
	label?: (e: OptionSlotProps | OptionGroupSlotProps) => any;
	empty?: () => any;
}>;

const COMPONENT_NAME = 'vc-select';

// 选项由 Popover 内置的 Scroller 滚动
const scrollerOptions = { maxHeight: LIST_MAX_HEIGHT, wrapperClass: 'vc-select__options' };

export const Select = defineComponent({
	name: COMPONENT_NAME,
	props: selectProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		const { slots, expose } = context;
		const { t } = useLocale();
		const selectId = ref(getUid('select'));

		const select = useSelect(props, context, { name: 'select', navigator: () => navigate });
		const { its, isActive, searchRegex, searchMode, isSearching, isRemote, isWaiting, close, toggle } = select;
		const { currentValue, multiple, isFull, formatLabels, sync: syncValue, handleClear } = useSelectValue(props, context, { select });

		const source = computed(() => {
			return flattenData(props.data, { parent: true, cascader: true });
		});

		// 已选值对应的选项；远程搜索时，不在当前结果里的沿用上次查到的
		const getSelected = useSelectedCache<TreeData>(isRemote);
		const currentRows = computed(() => {
			if (!props.data.length && !isRemote()) {
				return [];
			}

			const items = getSelected(currentValue.value, v => getItem(source.value, v));
			return currentValue.value.map(v => items.get(v));
		});
		const currentLabel = computed(() => currentRows.value.map(row => row?.label || ''));

		// 单选触发器的文字与 plaintext，见 formatLabels
		const formatLabel = computed(() => formatLabels(currentLabel.value));

		const tags = computed(() => {
			return currentValue.value.map((v, index) => ({
				key: v,
				value: v,
				label: currentLabel.value[index] || '',
				row: currentRows.value[index]
			}));
		});

		// 列表的行：分组标题与选项，按搜索词过滤
		const rows = computed(() => getSelectRows(props.data as TreeData[], searchRegex.value));

		// 搜索结果中可选的值，供全选
		const selectableValues = computed(() => {
			return rows.value.filter(row => !row.group && !row.item.disabled).map(row => row.item.value);
		});
		const showSelectAll = computed(() => {
			return multiple.value && isSearching.value && selectableValues.value.length > 0;
		});
		// 弹层顶部：搜索栏；内联搜索时只在出现全选时显示
		const showHeader = computed(() => {
			return searchMode.value === 'popover' || showSelectAll.value;
		});
		const sync = () => {
			syncValue(currentLabel.value);
		};

		const add = (v: any) => {
			if (isFull.value) return;
			if (!multiple.value) {
				currentValue.value = [v];
				isActive.value = false;
			} else {
				currentValue.value.push(v);
			}

			sync();
		};

		const remove = (v: any) => {
			const index = currentValue.value.findIndex(i => i === v);

			currentValue.value.splice(index, 1);

			sync();
		};

		const handleRemove = (item: SelectTag) => {
			remove(item.value);
		};

		/**
		 * 点击（或回车）一个选项：单选时已选中则关闭，多选时切换（并清空搜索词，见 clearSearchOnSelect）
		 * @param v 选项的值
		 */
		const pick = (v: any) => {
			const isChecked = currentValue.value.includes(v);
			if (!multiple.value) {
				isChecked ? close() : add(v);
				return;
			}
			isChecked ? remove(v) : add(v);
			select.clearSearch();
		};

		// 已选的值：打开时逐项判断是否已选，用 Set 查找
		const selectedValues = computed(() => new Set(currentValue.value));

		// 选项是否禁用：自身禁用，或已选满 max 项时未选中的项
		const isDisabled = (item: TreeData) => !!item.disabled || (isFull.value && !selectedValues.value.has(item.value));

		// 选项的键盘高亮：打开时为首个已选中的一项（弹层就绪后滚动到它，见 scrollIntoSelected）；搜索词、数据变化后选项增减，为第一项
		// 自定义整个选项（option 插槽、renderOption）时不参与
		const navigate = useNavigate<SelectRow>({
			getList: () => rows.value,
			isEnabled: ({ item, group }) => !group && !isDisabled(item) && !slots.option && !props.renderOption,
			prefer: ({ item }) => selectedValues.value.has(item.value),
			select: ({ item }) => pick(item.value),
			// plaintext 时用不到列表，不在挂载时就过滤一遍选项
			source: () => !props.plaintext && rows.value
		});

		// 打开时高亮的即首个已选项；弹层在 ready 之后才显示（此前为 display: none，无法测量）
		const scrollIntoSelected = () => {
			nextTick(navigate.scrollIntoActive);
		};

		provide<OptionOwner>(OPTION_OWNER_KEY, { current: currentValue, multiple, pick });

		expose({
			selectId,
			add,
			remove,
			pick,
			close,
			multiple,
			isFull,
			isActive,
			current: currentValue,
			// for portal
			toggle
		});

		const renderTrigger = () => {
			return (
				<SelectTrigger
					{...select.trigger.value}
					placeholder={its.value.attrs?.placeholder ?? t('vc.Select.placeholder')}
					label={props.label}
					text={(multiple.value ? currentLabel.value[0] : formatLabel.value) || props.extra}
					tags={multiple.value ? tags.value : void 0}
					clearable={props.clearable && currentValue.value.length > 0}
					onClear={handleClear}
					onRemove={handleRemove}
				>
					{{ prepend: slots.prepend }}
				</SelectTrigger>
			);
		};

		const renderHeader = () => {
			return (
				<SelectSearch {...select.search.value} input={searchMode.value === 'popover'}>
					{ showSelectAll.value && (<SelectAll data={selectableValues.value} onChange={select.clearSearch} />) }
				</SelectSearch>
			);
		};

		// 分组标题与选项，见 select-option 的 createRowRenderer
		const renderRow = createRowRenderer({
			slots,
			getRegex: () => searchRegex.value,
			isDisabled,
			getRender: () => props
		});

		const getEmpty = useEmpty(props, slots, {
			name: 'Select',
			isSearching: () => isSearching.value
		});

		// getEmpty 每次新建：slots 不是响应式的，父级换了 empty 插槽时随之更新
		const renderEmpty = () => (<SelectEmpty loading={isWaiting.value} getEmpty={() => getEmpty()} />);

		const renderContent = () => {
			if (!props.data) return slots?.default?.();
			if (!rows.value.length) return renderEmpty();
			return (
				<SelectList
					ref={navigate.setList}
					class={['is-padded', { 'is-custom': !!(slots.option || props.renderOption) }]}
					data={rows.value}
					virtualized={props.virtualized}
					onHover={navigate.hover}
				>
					{{ default: renderRow, $stable: true }}
				</SelectList>
			);
		};

		return () => {
			if (props.plaintext) {
				return (<span class="vc-select-plaintext">{ formatLabel.value || props.extra }</span>);
			}
			return (
				<Popover
					{...select.popover.value}
					scrollerOptions={scrollerOptions}
					onReady={scrollIntoSelected}
				>
					{{
						default: renderTrigger,
						header: showHeader.value ? renderHeader : undefined,
						content: renderContent
					}}
				</Popover>
			);
		};
	}
});
