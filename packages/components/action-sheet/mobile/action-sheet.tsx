/** @jsxImportSource vue */

import { defineComponent, Fragment, onMounted, ref, withModifiers } from 'vue';
import { MCustomer } from '../../customer/index.m';
import { hasCustomerValue } from '../../customer/utils';
import { MPopup } from '../../popup/index.m';
import { MSpin } from '../../spin/index.m';
import { props as actionSheetProps } from './action-sheet-props';
import type { ActionSheetAction, ActionSheetContent } from './action-sheet-props';
import { defineEvents } from '../../_internal/events';

interface Events {
	'ok': [action: ActionSheetAction, index: number];
	'close': [];
	'portal-fulfilled': [result: { value: ActionSheetAction; index: number }];
	'portal-rejected': [];
}

const emits = defineEvents<Events>({ 'ok': null, 'close': null, 'portal-fulfilled': null, 'portal-rejected': null });

const COMPONENT_NAME = 'vcm-action-sheet';

// 函数的内容也放进带 class 的元素；没有内容时不输出
const renderContent = (content: ActionSheetContent | undefined, className: string, loading = false) => {
	return hasCustomerValue(content) && (<MCustomer wrap class={className} render={content} loading={loading} />);
};

export const ActionSheet = defineComponent({
	name: COMPONENT_NAME,
	props: actionSheetProps,
	// ok 为位置参数 (action, index)；open() 的结果即其组成的对象 { value, index }
	emits,
	setup(props, { emit }) {
		const isActive = ref(false);
		const loadingIndex = ref(-1);
		let chosen: { value: ActionSheetAction; index: number } | undefined;

		onMounted(() => {
			isActive.value = true;
		});

		const close = () => {
			loadingIndex.value = -1;
			isActive.value = false;
		};

		const ok = (action: ActionSheetAction, index: number) => {
			chosen = { value: action, index };
			close();
			emit('ok', action, index);
		};

		// 关闭动画结束：选中了操作时兑现，否则（取消、遮罩）拒绝
		const handlePopupFulfilled = () => {
			emit('close');
			chosen ? emit('portal-fulfilled', chosen) : emit('portal-rejected');
		};

		const handleClose = () => {
			if (loadingIndex.value !== -1) return;
			close();
		};

		const handleActionClick = async (action: ActionSheetAction, index: number) => {
			if (action.disabled || loadingIndex.value !== -1) return;

			try {
				if (!action.onClick) {
					ok(action, index);
					return;
				}

				const result = action.onClick(action);
				if (result && typeof result.then === 'function') {
					loadingIndex.value = index;
				}

				const response = await result;
				if (!isActive.value) return;

				if (response !== false) {
					ok(action, index);
				} else {
					loadingIndex.value = -1;
				}
			} catch {
				if (!isActive.value) return;

				loadingIndex.value = -1;
			}
		};

		return () => {
			return (
				<div class={COMPONENT_NAME}>
					<MPopup
						modelValue={isActive.value}
						mask={props.mask}
						maskClosable={props.maskClosable && loadingIndex.value === -1}
						placement="bottom"
						theme="none"
						wrapperClass={[props.wrapperClass, 'vcm-action-sheet__wrapper']}
						wrapperStyle={props.wrapperStyle}
						scrollRegExp={props.scrollRegExp}
						onUpdate:modelValue={(v: boolean) => (isActive.value = v)}
						onPortalFulfilled={handlePopupFulfilled}
					>
						<div class="vcm-action-sheet__container">
							<div class="vcm-action-sheet__group">
								{ renderContent(props.title, 'vcm-action-sheet__title') }
								<div class="vcm-action-sheet__actions vcm-popup-scrollable">
									{
										props.data.map((action, index) => {
											const isLoading = loadingIndex.value === index;

											return (
												<div
													key={index}
													style={action.style}
													class={[
														action.class,
														{
															'is-disabled': action.disabled,
															'is-loading': isLoading
														},
														'vcm-action-sheet__item'
													]}
													onClick={withModifiers(() => handleActionClick(action, index), ['stop'])}
												>
													<Fragment>
														<div class="vcm-action-sheet__item-wrapper">
															{ renderContent(action.content, 'vcm-action-sheet__content', isLoading) }
															{
																isLoading && (
																	<MSpin
																		size={32}
																		class="vcm-action-sheet__loading"
																	/>
																)
															}
														</div>
														{
															renderContent(action.subContent, 'vcm-action-sheet__sub-content', isLoading)
														}
													</Fragment>
												</div>
											);
										})
									}
								</div>
							</div>
							{
								props.cancelText && (
									<Fragment>
										<div class="vcm-action-sheet__gap" />
										<div
											class="vcm-action-sheet__cancel"
											onClick={withModifiers(handleClose, ['stop'])}
										>
											{props.cancelText}
										</div>
									</Fragment>
								)
							}
						</div>
					</MPopup>
				</div>
			);
		};
	}
});
