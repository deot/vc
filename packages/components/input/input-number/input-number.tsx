/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { props as inputNumberProps } from './input-number-props';

import { Icon } from '../../icon/index';
import { Input } from '../input';
import { useInputNumber, emits } from './use-input-number';
import { getPlaintextChildren } from '../utils';
import type { Slots } from './use-input-number';

const COMPONENT_NAME = 'vc-input-number';

export const InputNumber = defineComponent({
	name: COMPONENT_NAME,
	props: inputNumberProps,
	inheritAttrs: false,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		const { slots, attrs } = context;
		const { input, displayValue, limits, listeners, plusDisabled, minusDisabled, steppable, handleStepper } = useInputNumber(props, context);
		return () => {
			// 只读文字：直接输出 span（不再套一层输入框组件），内容同 Input，不带步进按钮
			if (props.plaintext) {
				return (<span class="vc-input-plaintext" {...attrs}>{ getPlaintextChildren(displayValue.value, slots, props.extra) }</span>);
			}
			return (
				<Input
					ref={input}
					{
						...props
					}
					{...limits.value}
					controlled={true}
					modelValue={displayValue.value}
					class={{ 'vc-input-number': !props.styleless }}
					{
						...{
							// 包含所有on*都会被绑定, 且listeners中覆盖将由listener内触发（inheritAttrs: false）
							...attrs,
							...listeners,
						}
					}
				>
					{{
						prepend: slots.prepend && (() => slots.prepend?.()),
						append: slots.append
							? () => slots.append?.()
							: steppable.value
								? () => {
										return (
											<div class="vc-input-number__icon">
												<div
													class="vc-input-number__up"
													disabled={plusDisabled.value ? 'disabled' : void 0}
													onClick={e => handleStepper(e, 1)}
												>
													<Icon type="up" />
												</div>
												<div
													class="vc-input-number__down"
													disabled={minusDisabled.value ? 'disabled' : void 0}
													onClick={e => handleStepper(e, -1)}
												>
													<Icon type="down" />
												</div>
											</div>
										);
									}
								: (void 0)
					}}
				</Input>
			);
		};
	}
});
