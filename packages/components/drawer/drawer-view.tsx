/** @jsxImportSource vue */

import { defineComponent, computed, ref, shallowRef, watch, Fragment } from 'vue';
import { useScrollbar } from '@deot/vc-hooks';
import { toPx } from '@deot/vc-shared';
import { Button } from '../button';
import { Icon } from '../icon';
import { Customer } from '../customer';
import { hasCustomerValue } from '../customer/utils';
import { Scroller } from '../scroller';
import { TransitionFade, TransitionSlide } from '../transition';
import { useDialog } from '../_internal/use-dialog';
import { useLocale } from '../locale';
import { props as drawerProps } from './drawer-view-props';
import { useDrawer, emits } from './use-drawer';
import type { Slots } from './use-drawer';

const COMPONENT_NAME = 'vc-drawer';

export const DrawerView = defineComponent({
	name: COMPONENT_NAME,
	props: drawerProps,
	emits,
	slots: Object as Slots,
	setup(props, context) {
		const { slots } = context;
		const {
			isActive,
			okText,
			cancelText,
			hasFooter,
			handleOk,
			handleCancel,
			handleBefore,
			handleClose,
			handleRemove
		} = useDrawer(props, context);

		const classes = computed(() => {
			return {
				[`is-${props.placement}`]: true,
			};
		});
		const style = computed(() => {
			return props.placement === 'top' || props.placement === 'bottom'
				? { height: toPx(props.height) }
				: { width: toPx(props.width) };
		});

		const wrapper = shallowRef<HTMLElement>();
		// 从打开到滑出结束：之后才恢复页面滚动，滚动条在关闭第一帧就占回位置时，抽屉会跟着横跳
		const isPresent = ref(false);
		watch(isActive, v => v && (isPresent.value = true), { flush: 'sync', immediate: true });
		useScrollbar(isPresent);
		const { t } = useLocale();
		const dialog = useDialog({ isActive, element: wrapper, isModal: () => props.mask });

		const handleAfterLeave = () => {
			isPresent.value = false;
			handleRemove();
		};

		const renderContent = () => {
			return (
				<Fragment>
					<Customer render={props.content} />
					{ slots.default?.() }
				</Fragment>
			);
		};

		const renderHeader = (attrs: { id?: string }) => {
			if (!slots.header && !hasCustomerValue(props.title) && !props.closable) return;
			return (
				<div class="vc-drawer__header" {...attrs}>
					<Customer class="vc-drawer__title" render={slots.header || props.title} />
					{
						props.closable && (
							<button
								type="button"
								aria-label={t('vc.Modal.close')}
								class="vc-drawer__close"
								onClick={e => handleClose(e, true)}
							>
								<Icon type="close" />
							</button>
						)
					}
				</div>
			);
		};

		const renderFooter = () => {
			if (!hasFooter.value) return;
			return (
				<div class="vc-drawer__footer">
					{ slots['footer-extra']?.() }
					{
						!slots.footer
							? (
									<Fragment>
										{
											cancelText.value && (
												<Button
													class="vc-drawer__cancel"
													disabled={props.cancelDisabled}
													onClick={e => handleBefore(e, handleCancel)}
												>
													{ cancelText.value }
												</Button>
											)
										}
										{
											okText.value && (
												<Button
													type="primary"
													disabled={props.okDisabled}
													onClick={e => handleBefore(e, handleOk)}
												>
													{ okText.value }
												</Button>
											)
										}
									</Fragment>
								)
							: slots.footer?.()
					}
				</div>
			);
		};

		return () => {
			const attrs = dialog.getAttrs(props.title, slots.header);
			return (
				<div class={[classes.value, 'vc-drawer']}>
					<TransitionFade delay={50}>
						<div
							v-show={props.mask && isActive.value}
							style={props.maskStyle}
							class="vc-drawer__mask"
							onClick={e => handleClose(e, props.maskClosable)}
						/>
					</TransitionFade>

					<TransitionSlide
						mode={props.placement}
						onAfterLeave={handleAfterLeave}
					>
						<div
							ref={wrapper}
							v-show={isActive.value}
							{...attrs.panel}
							class={[props.wrapperClass, 'vc-drawer__wrapper']}
							style={[style.value, props.wrapperStyle]}
						>
							<div class="vc-drawer__container">
								{ renderHeader(attrs.header) }
								<div class="vc-drawer__content-container">
									{
										props.scrollable
											? (
													<Scroller
														native={false}
														{...props.scrollerOptions}
														contentClass={[props.contentClass, 'vc-drawer__content']}
														contentStyle={props.contentStyle}
													>
														{renderContent()}
													</Scroller>
												)
											: (
													<div
														class={[props.contentClass, 'vc-drawer__content', 'is-unscrollable']}
														style={props.contentStyle}
													>
														{renderContent()}
													</div>
												)
									}
								</div>
								{ renderFooter() }
							</div>
						</div>
					</TransitionSlide>
				</div>
			);
		};
	}
});
