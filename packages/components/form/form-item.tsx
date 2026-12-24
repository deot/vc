/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import type { SlotsType } from 'vue';
import { props as formItemProps } from './form-item-props';
import { useFormItem } from './use-form-item';
import { Customer } from '../customer';
import { TransitionFade } from '../transition';

export type Slots = SlotsType<{
	default?: () => any;
	label?: () => any;
	// styleless 时为 nested，否则为 nest
	error?: (e: { show: boolean; message: string; class: any; style: any; nest?: boolean; nested?: boolean }) => any;
}>;

const COMPONENT_NAME = 'vc-form-item';

export const FormItem = defineComponent({
	name: COMPONENT_NAME,
	props: formItemProps,
	slots: Object as Slots,
	setup(props, context) {
		const { slots } = context;
		const it = useFormItem(props, context);

		const {
			isStyleless,
			isNested,
			classes,
			labelStyle,
			contentStyle,
			errorStyle,
			labelClass,
			contentClass,
			errorClass,
			showError,
			validateMessage,
			isAutoWidth,
			observeLabel
		} = it;

		const errorColorClass = 'vc-form-item__error';
		const renderLabel = () => <Customer wrap tag="label" render={slots.label || props.label} />;
		return () => {
			if (isStyleless.value) return [
				slots.default?.(),
				slots.error?.({
					show: showError.value,
					nested: isNested.value,
					message: validateMessage.value,
					class: [errorColorClass, ...errorClass.value],
					style: errorStyle.value
				})
			];
			return (
				<div class={['vc-form-item', classes.value]}>
					{
						(props.label || slots.label) && (
							<div
								style={labelStyle.value}
								class={['vc-form-item__label', ...labelClass.value]}
								for={props.labelFor}
							>
								{
									isAutoWidth.value
										? <span ref={observeLabel} class="vc-form-item__label-content">{ renderLabel() }</span>
										: renderLabel()
								}
							</div>
						)
					}
					<div class="vc-form-item__wrapper">
						<div class={['vc-form-item__content', ...contentClass.value]} style={contentStyle.value}>
							{ slots.default?.() }
							{
								slots.error
									? slots.error({
											show: showError.value,
											nest: isNested.value,
											message: validateMessage.value,
											class: [errorColorClass, ...errorClass.value],
											style: errorStyle.value
										})
									: (
											<TransitionFade>
												<div
													v-show={showError.value}
													class={[
														'vc-form-item__tip',
														isNested.value ? 'is-nested' : '',
														errorColorClass,
														...errorClass.value
													]}
													style={[errorStyle.value]}
												>
													{ validateMessage.value }
												</div>
											</TransitionFade>
										)
							}
						</div>
					</div>
				</div>
			);
		};
	}
});
