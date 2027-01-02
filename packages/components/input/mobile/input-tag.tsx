/** @jsxImportSource vue */

import { computed, defineComponent } from 'vue';
import { useAttrs } from '@deot/vc-hooks';
import { commonProps as inputTagProps } from '../input-tag/input-tag-props';

import { MInput } from './input';
import { MTag } from '../../tag/index.m';
import { getTagProps } from '../../_internal/tags/get-tag-props';
import { useInputTag, emits } from '../input-tag/use-input-tag';
import { getPlaintextChildren } from '../utils';
import type { Slots } from '../input-tag/use-input-tag';

const COMPONENT_NAME = 'vcm-input-tag';

/**
 * 移动端标签输入：属性、事件、插槽与 InputTag 相同；标签只换行、不折叠（没有 maxTags / maxTagLines）
 */
export const MInputTag = defineComponent({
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
		} = useInputTag(props, context, { mobile: true });

		const tags = computed(() => items.value.map(item => ({ item, tagProps: getTagProps(item, props.tagOptions) })));

		const renderContent = () => {
			return (
				<div {...contentBinds.value} {...its.value.listeners} class="vcm-input-tag__content">
					{
						tags.value.map(({ item, tagProps }) => (
							<MTag
								{...tagProps}
								key={item.key}
								size="large"
								label={item.label}
								closable={isEditable.value}
								onClose={() => handleRemove(item)}
							/>
						))
					}
					<MInput {...{ enterkeyhint: 'done', ...its.value.attrs }} {...inputBinds.value} class="vcm-input-tag__input" />
				</div>
			);
		};

		return () => {
			if (props.plaintext) {
				return (
					<span class="vcm-input-plaintext" {...attrs}>
						{ getPlaintextChildren(values.value.join(', '), slots, props.extra) }
					</span>
				);
			}
			return (
				<MInput
					{...wrapperBinds.value}
					class={['vcm-input-tag', its.value.class]}
					style={its.value.style}
				>
					{{
						prepend: slots.prepend && (() => slots.prepend?.()),
						append: slots.append && (() => slots.append?.()),
						content: renderContent
					}}
				</MInput>
			);
		};
	}
});
