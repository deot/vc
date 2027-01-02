/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { useAttrs } from '@deot/vc-hooks';
import { props as inputTagProps } from './input-tag-props';

import { Input } from '../input';
import { Tags, INPUT_MIN_WIDTH } from '../../_internal/tags';
import { useInputTag, emits } from './use-input-tag';
import { getPlaintextChildren } from '../utils';
import type { Slots } from './use-input-tag';

const COMPONENT_NAME = 'vc-input-tag';

export const InputTag = defineComponent({
	name: COMPONENT_NAME,
	inheritAttrs: false,
	props: inputTagProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		const { slots, attrs } = context;
		const its = useAttrs({ merge: false });
		const {
			values,
			items,
			isEditable,
			wrapperBinds,
			contentBinds,
			inputBinds,
			handleRemove
		} = useInputTag(props, context);

		const renderInput = () => {
			return (<Input {...its.value.attrs} {...inputBinds.value} class="vc-input-tag__input" />);
		};

		const renderContent = () => {
			return (
				<Tags
					{...contentBinds.value}
					// 原生事件（如 click、keydown）从标签与输入框冒泡到这里
					{...its.value.listeners}
					data={items.value}
					maxTags={props.maxTags}
					maxTagLines={props.maxTagLines}
					options={props.tagOptions}
					closable={isEditable.value}
					reserve={props.maxTagLines > 0 && isEditable.value ? INPUT_MIN_WIDTH : 0}
					onClose={handleRemove}
				>
					{{ default: renderInput }}
				</Tags>
			);
		};

		return () => {
			if (props.plaintext) {
				return (
					<span class="vc-input-plaintext" {...attrs}>
						{ getPlaintextChildren(values.value.join(', '), slots, props.extra) }
					</span>
				);
			}
			return (
				<Input
					{...wrapperBinds.value}
					class={['vc-input-tag', its.value.class]}
					style={its.value.style}
				>
					{{
						prepend: slots.prepend && (() => slots.prepend?.()),
						append: slots.append && (() => slots.append?.()),
						content: renderContent
					}}
				</Input>
			);
		};
	}
});
