/** @jsxImportSource vue */

import {
	ref,
	watch,
	computed,
	defineComponent,
	getCurrentInstance,
	Fragment
} from 'vue';
import type { SlotsType } from 'vue';
import { useScrollbar, useScrollContain } from '@deot/vc-hooks';

import { MTransitionZoom, MTransitionFade } from '../../transition/index.m';
import { MCustomer } from '../../customer/index.m';
import { useLocale } from '../../locale';
import { useDialog } from '../../_internal/use-dialog';

import { props as modalProps } from './modal-view-props';
import { toRem, Utils } from '@deot/vc-shared';
import { defineEvents } from '../../_internal/events';

export type Slots = SlotsType<{
	default?: () => any;
	header?: () => any;
	footer?: () => any;
}>;

interface Events {
	'update:modelValue': [visible: false];
	'close': [];
	'portal-fulfilled': [];
	'ok': [e: MouseEvent];
	'cancel': [e: MouseEvent];
}

const emits = defineEvents<Events>({ 'update:modelValue': null, 'close': null, 'portal-fulfilled': null, 'ok': null, 'cancel': null });

const COMPONENT_NAME = 'vcm-modal';

export const MModalView = defineComponent({
	name: COMPONENT_NAME,
	emits,
	slots: Object as Slots,
	props: modalProps,
	setup(props, { slots, emit, expose }) {
		const instance = getCurrentInstance()!;
		const { t } = useLocale();

		const isActive = ref(false);
		const root = ref<HTMLElement>();
		const container = ref<HTMLElement>();
		const okText = computed(() => {
			return typeof props.okText === 'undefined'
				? t('vc.Modal.okButtonText')
				: props.okText;
		});
		const cancelText = computed(() => {
			return typeof props.cancelText === 'undefined'
				? t('vc.Modal.cancelButtonText')
				: props.cancelText;
		});

		const handleBefore = (e: any, hook: any) => {
			if (!isActive.value) return;

			// 规则与 Modal 相同：同步返回假值或 true 关闭，Promise 兑现后关闭，拒绝时保持打开
			return Utils.runGuard(hook && hook(e), () => (isActive.value = false));
		};

		// 用户点击确定的回调 兼容portal设计
		const handleOk = (...rest: any[]) => {
			const ok = instance.vnode.props?.onOk || props.onOk || (() => {});

			return ok(...rest);
		};

		// 用户点击取消按钮时为取消 兼容portal设计
		const handleCancel = (...rest: any[]) => {
			const cancel = instance.vnode.props?.onCancel || props.onCancel || (() => {});

			return cancel(...rest);
		};

		// 关闭事件
		const handleClose = (e: any, closable: boolean) => {
			if (!closable) return;
			// 用户主要取消与关闭事件关联
			if (props.closeWithCancel) {
				handleBefore(e, handleCancel);
			} else {
				isActive.value = false;
			}
		};
		/**
		 * 动画执行后关闭, 关闭事件都会被执行
		 * 同时portal-fulfilled兼容portal设计
		 */
		const handleRemove = () => {
			!instance.isUnmounted && (
				emit('close'),
				emit('portal-fulfilled'),
				emit('update:modelValue', false)
			);
		};

		const currentData = computed(() => {
			return props.data || [
				{
					content: cancelText.value,
					onClick: handleCancel
				},
				{
					content: okText.value,
					onClick: handleOk
				}
			];
		});

		const basicStyle = computed(() => {
			return {
				width: props.width ? toRem(props.width) : undefined,
				// 高度上限：视口减去上下各 20 单位（750 稿）的留白。wrapper 铺满视口，百分比即相对视口，随窗口变化
				maxHeight: 'calc(100% - var(--vc-rem) * 40)',
			};
		});

		// 有 header 插槽时同样算作有标题；插槽不是响应式的，每次渲染时读取
		const getContentClass = () => [
			'vcm-modal__content',
			{ 'vcm-modal__no-title': !(props.title || slots.header) },
			props.contentClass
		];

		const footerClasses = computed(() => {
			const len = currentData.value.filter((i: any) => i.content).length;
			return {
				'is-column': len >= 3,
				'is-alone': len === 1,
			};
		});

		useScrollbar(isActive);
		const dialog = useDialog({ isActive, element: container, isModal: () => props.mask });
		// 触摸滚动不外溢：内容区照常滚动，滚到边界或在遮罩上拖动时页面不随之滚动
		const { listeners } = useScrollContain({ root, panel: container, enabled: () => isActive.value });
		watch(
			() => props.modelValue,
			(v) => {
				isActive.value = v;
			},
			{ immediate: true }
		);

		expose({
			isActive, // for portal
			toggle(v?: boolean) {
				v = typeof v === 'boolean' ? v : !isActive.value;
				isActive.value = v;
			},
		});
		// 底部与操作列表两种布局共用
		// disabled 的按钮置灰，点击既不触发回调也不关闭
		const renderButtons = () => currentData.value.map((item: any, index) => {
			if (!item.content) return null;
			return (
				<button
					key={index}
					type="button"
					disabled={item.disabled}
					style={item.style}
					class={['vcm-modal__button', { 'is-disabled': item.disabled }]}
					onClick={(e: any) => handleBefore(e, item.onClick)}
				>
					<MCustomer tag="span" render={item.content} />
				</button>
			);
		});

		return () => {
			const attrs = dialog.getAttrs(props.title, slots.header, props.mode === 'alert');
			return (
				<div ref={root} class="vcm-modal" {...listeners}>
					<MTransitionFade duration={{ enter: 300, leave: 150 }}>
						<div
							v-show={props.mask && isActive.value}
							class="vcm-modal__mask"
							onClick={e => handleClose(e, props.maskClosable)}
						/>
					</MTransitionFade>
					<div
						style={props.wrapperStyle as any}
						class={['vcm-modal__wrapper', props.wrapperClass]}
					>
						{/* 进入时从 0.5 倍放大并回弹，离开时缩小淡出，关键帧见 ./style.scss 的 vcm-modal-zoom */}
						<MTransitionZoom
							mode="none"
							prefix="vcm-modal-zoom"
							duration={{ enter: 450, leave: 150 }}
							onAfterLeave={handleRemove}
						>
							<div
								ref={container}
								{...attrs.panel}
								v-show={isActive.value}
								style={[basicStyle.value]}
								class="vcm-modal__container"
							>
								{
									props.mode === 'alert'
										? (
												<Fragment>
													{
														(props.title || slots.header) && (
															<div
																{...attrs.header}
																class={['vcm-modal__header', { 'is-alone': !(props.content || slots.default) }]}
															>
																<MCustomer class="vcm-modal__title" render={slots.header || props.title} />
															</div>
														)
													}

													{
														(props.content || slots.default) && (
															<div
																class={getContentClass()}
																style={props.contentStyle as any}
															>
																{
																	(typeof props.content !== 'function' || slots.default)
																		? (
																				<div class="vcm-modal__html">
																					{
																						typeof props.content !== 'function'
																						&& (<MCustomer render={props.content} />)
																					}
																					{ slots.default?.() }
																				</div>
																			)
																		: (<MCustomer render={props.content} />)
																}
															</div>
														)
													}
													{
														(props.footer || slots.footer) && (
															<div class={[footerClasses.value, 'vcm-modal__footer']}>
																{ slots.footer?.() || renderButtons() }
															</div>
														)
													}
												</Fragment>
											)
										: props.mode === 'operation'
											? (
													<div class="vcm-modal__operation">
														{ renderButtons() }
													</div>
												)
											: null
								}
							</div>
						</MTransitionZoom>
					</div>
				</div>
			);
		};
	}
});
