/** @jsxImportSource vue */

import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { value2Array } from '../../helper/utils';
import { Scroller } from '../../../scroller';
import { defineEvents } from '../../../_internal/events';

interface Events {
	pick: [value: any];
}

const emits = defineEvents<Events>({ pick: null });

const COMPONENT_NAME = 'vc-shortcuts-select';

export const ShortcutsSelect = defineComponent({
	name: COMPONENT_NAME,
	props: {
		config: {
			type: Array as PropType<any[]>,
			default: () => ([])
		},
		disabledDate: Function
	},
	emits,
	setup(props, { emit }) {
		// 快捷项给出的日期有一个被禁用，该项即禁用（只有 onClick 的项不禁用）
		const disabled = computed(() => {
			const disabledDate = props.disabledDate as ((date: Date) => boolean) | undefined;
			return props.config.map((item) => {
				if (typeof item.value !== 'function' || typeof disabledDate !== 'function') return false;
				return value2Array(item.value()).some((date: Date) => disabledDate(date));
			});
		});

		const handleSelect = (item: any, index: number) => {
			const { value, onClick } = item;
			if (typeof value != 'function' && !onClick) {
				throw Error('【vc-date-picker】: shortcuts 的 value 需要是一个方法（或提供 onClick）');
			}
			if (disabled.value[index]) return;
			if (value) {
				emit('pick', value());
			}
			onClick && onClick();
		};

		return () => {
			return (
				<div class="vc-date-shortcuts">
					<Scroller class="vc-date-shortcuts__list">
						<ul class="vc-date-shortcuts__ul">
							{
								props.config.map((item: any, index: number) => {
									return (
										<li
											key={index}
											class={['vc-date-shortcuts__li', { 'is-disabled': disabled.value[index] }]}
											onClick={() => handleSelect(item, index)}
										>
											{ item.text }
										</li>
									);
								})
							}
						</ul>
					</Scroller>
				</div>
			);
		};
	}
});
