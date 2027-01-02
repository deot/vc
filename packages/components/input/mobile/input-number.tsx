/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { props as inputNumberProps } from './input-number-props';

import { MInput } from './input';
import { useInputNumber, emits } from '../input-number/use-input-number';
import { getPlaintextChildren } from '../utils';
import type { Slots } from '../input-number/use-input-number';

const COMPONENT_NAME = 'vcm-input-number';

export const MInputNumber = defineComponent({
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
				return (<span class="vcm-input-plaintext" {...attrs}>{ getPlaintextChildren(displayValue.value, slots, props.extra) }</span>);
			}
			const { theme, shape, ...inputProps } = props;
			return (
				<MInput
					ref={input}
					{
						...inputProps
					}
					{...limits.value}
					controlled={true}
					modelValue={displayValue.value}
					// 有步进按钮时为紧凑的步进器（is-stepper）；没有时与 MInput 的样式一致
					class={[
						{ 'vcm-input-number': !props.styleless, 'is-stepper': steppable.value, 'is-disabled': props.disabled && steppable.value },
						steppable.value && [`is-${theme}`, `is-${shape}`]
					]}
					{
						...{
							// 移动端键盘：不允许负数时弹出数字键盘（有小数位时带小数点）；iOS 的数字键盘没有负号，允许负数时保持文本键盘；可由 attrs 覆盖
							inputmode: Number(props.min) >= 0 ? (props.precision ? 'decimal' : 'numeric') : undefined,
							// 包含所有on*都会被绑定, 且listeners中覆盖将由listener内触发（inheritAttrs: false）
							...attrs,
							...listeners,
						}
					}
				>
					{{
						prepend: steppable.value
							? () => slots.prepend?.() || (
									<span
										class="vcm-input-number__minus"
										disabled={minusDisabled.value ? 'disabled' : undefined}
										onClick={e => handleStepper(e, -1)}
									/>
								)
							: undefined,
						append: steppable.value
							? () => slots.append?.() || (
									<span
										class="vcm-input-number__plus"
										disabled={plusDisabled.value ? 'disabled' : undefined}
										onClick={e => handleStepper(e, 1)}
									/>
								)
							: undefined
					}}
				</MInput>
			);
		};
	}
});
