/** @jsxImportSource vue */

import { defineComponent, ref } from 'vue';
import { props as inputSearchProps, emits } from './input-search-props';

import { Icon } from '../../icon/index';
import { Input } from '../input';
import { useNativeEmitter } from '../hooks/use-native-emitter';
import { forwardEvents } from '../../_internal/events';
import type { Slots } from './input-search-props';

const COMPONENT_NAME = 'vc-input-search';

export const InputSearch = defineComponent({
	name: COMPONENT_NAME,
	props: inputSearchProps,
	emits,
	slots: Object as Slots,
	inheritAttrs: false,
	setup(props, { emit, slots, expose, attrs }) {
		const input = ref<HTMLElement>();

		// 声明了 emits 后监听不再经 attrs 传给 Input，在这里原样转发
		const listeners = forwardEvents(Object.keys(emits), emit);

		useNativeEmitter(input, expose);

		return () => {
			return (
				<Input
					ref={input}
					{
						...props
					}
					class={{ 'vc-input-search': !props.styleless }}
					{
						...attrs
					}
					{
						...listeners
					}
				>
					{{
						prepend: slots.prepend && (() => slots.prepend?.()),
						append: () => slots.append?.() || (
							<div
								class={['vc-input-search__content', { 'is-disabled': props.disabled }]}
								onClick={e => emit('enter', e)}
							>
								{
									props.enterText === true
										? <Icon type={props.append || 'search'} />
										: props.enterText
								}
							</div>
						)
					}}
				</Input>
			);
		};
	}
});
