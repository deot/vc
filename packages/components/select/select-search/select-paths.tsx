/** @jsxImportSource vue */

import { defineComponent, computed } from 'vue';
import type { PropType } from 'vue';
import { Scroller } from '../../scroller/index';
import type { CustomerContent } from '../../customer/types';
import { getMatchedPaths, SEARCH_PATH_SEPARATOR } from '../utils';
import type { TreeData, SearchRegex, SelectPath } from '../utils';
import { useNavigate } from '../hooks/use-navigate';
import { LIST_MAX_HEIGHT, SelectEmpty, SelectList } from '../select-list';
import { renderHighlight } from './highlight';
import './select-paths.scss';
import { defineEvents } from '../../_internal/events';

interface Events {
	select: [data: SelectPath];
}

const emits = defineEvents<Events>({ select: null });

const COMPONENT_NAME = 'vc-select-paths';

export type { SelectPath };

/**
 * TreeSelect（级联模式）/ Cascader 的搜索结果：扁平列出命中的节点及其完整路径
 */
export const SelectPaths = defineComponent({
	name: COMPONENT_NAME,
	props: {
		data: {
			type: Array as PropType<TreeData[]>,
			default: () => ([])
		},
		regex: RegExp as PropType<SearchRegex>,
		// 远程搜索时数据已由调用方过滤，本地只高亮
		remote: Boolean,
		// 可作为结果的节点，默认全部
		selectable: Function as PropType<(item: TreeData) => boolean>,
		// 是否已选中
		checked: Function as PropType<(data: SelectPath) => boolean>,
		width: Number,
		// 没有结果时的内容，见 useEmpty；只在没有结果且不在加载时调用
		getEmpty: Function as PropType<() => CustomerContent>,
		// 正在等待远程搜索的结果：没有结果时显示加载图标
		loading: Boolean,
		// 只渲染视口附近的结果，见 SelectList
		virtualized: Boolean
	},
	emits,
	setup(props, { emit, slots, expose }) {
		const results = computed(() => getMatchedPaths(props.data, {
			regex: props.regex,
			remote: props.remote,
			selectable: props.selectable
		}));

		const style = computed(() => {
			return props.width ? { width: `${props.width}px` } : void 0;
		});

		const handleSelect = (data: SelectPath) => {
			!data.item.disabled && emit('select', data);
		};

		// 结果变化后默认高亮第一项，回车即可选中
		const navigate = useNavigate<SelectPath>({
			getList: () => results.value,
			isEnabled: data => !data.item.disabled,
			select: handleSelect,
			source: results
		});

		expose({
			move: navigate.move,
			enter: navigate.enter
		});

		const renderItem = ({ row: data }: { row: SelectPath }) => {
			const { item, labels, values } = data;
			const last = labels.length - 1;
			return (
				<div
					key={values.join(',')}
					class={[{ 'is-checked': props.checked?.(data), 'is-disabled': !!item.disabled }, 'vc-select-paths__item']}
					onClick={() => handleSelect(data)}
				>
					{ slots.prefix?.(data) }
					<span class="vc-select-paths__label" title={labels.join(SEARCH_PATH_SEPARATOR)}>
						{
							labels.map((label, index) => [
								renderHighlight(label, props.regex),
								index !== last ? SEARCH_PATH_SEPARATOR : null
							])
						}
					</span>
				</div>
			);
		};

		return () => {
			return (
				<Scroller
					class="vc-select-paths"
					style={style.value}
					max-height={LIST_MAX_HEIGHT}
				>
					{
						results.value.length
							? (
									<SelectList
										ref={navigate.setList}
										class="is-padded"
										data={results.value}
										virtualized={props.virtualized}
										onHover={navigate.hover}
									>
										{{ default: renderItem, $stable: true }}
									</SelectList>
								)
							: (<SelectEmpty loading={props.loading} getEmpty={props.getEmpty} />)
					}
				</Scroller>
			);
		};
	}
});
