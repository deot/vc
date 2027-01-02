import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { PropType } from 'vue';
import type { Portal } from '../../portal';
import { plaintextProps } from '../../input/input-props';
import { defineEvents, forwardEvents } from '../../_internal/events';

/**
 * MPicker、MSelect 等触发组件共有的事件，T 为提交值时的参数
 */
interface PickerEvents<T extends any[]> {
	'update:modelValue': T;
	'change': T;
	'ok': T;
	'visible-change': [visible: boolean];
	'cancel': [];
	'close': [];
}

/**
 * PickerEvents 对应的 emits，各触发组件展开后加上自己的事件
 * @returns emits
 */
/* @__NO_SIDE_EFFECTS__ */
export const definePickerEvents = <T extends any[]>() => defineEvents<PickerEvents<T>>({
	'update:modelValue': null,
	'change': null,
	'ok': null,
	'visible-change': null,
	'cancel': null,
	'close': null
});

interface PickerCoreEvents {
	'update:visible': [visible: boolean];
	'portal-rejected': [];
	'portal-fulfilled': [result: PickerOpenResult];
}

export const pickerCoreEmits = {
	...definePickerEvents<any[]>(),
	...defineEvents<PickerCoreEvents>({ 'update:visible': null, 'portal-rejected': null, 'portal-fulfilled': null })
};

/**
 * await open() 的结果：即 onOk 的参数，组成对象（以后新增字段不影响调用方），如 { value, labels }
 * 确定后关闭动画结束时兑现；没有确定就关闭（取消、遮罩、关闭按钮）时拒绝
 */
export interface PickerOpenResult {
	value: any;
	[key: string]: any;
}

/**
 * 经 Portal 打开的弹层（MPicker、MDatePicker、MCascader、MSelect、MTreeSelect、MColorPicker 的 Core）共用的属性
 * 	- visible：是否显示，打开时为 true
 * 	- onOk / onCancel：传入时代替 ok / cancel 事件（直接调用 open 时使用）
 */
// MSelect / MCascader / MTreeSelect / MPicker / MDatePicker / MColorPicker 的触发区共用
export const pickerTriggerProps = {
	// 只显示值的文字，不渲染 MListItem 与弹层：没有样式，不能交互
	plaintext: plaintextProps.plaintext,
	// 没有值时显示的文字，见 getTriggerExtra
	extra: String
};

/**
 * 触发区没有值时显示的文字：extra；未传时为占位文字，plaintext 时为空
 * @param props ~
 * @param props.extra ~
 * @param props.plaintext ~
 * @param placeholder 占位文字
 * @returns ~
 */
export const getTriggerExtra = (props: { extra?: string; plaintext: boolean }, placeholder: string) => {
	return props.extra ?? (props.plaintext ? '' : placeholder);
};

export const pickerCoreProps = {
	visible: {
		type: Boolean,
		default: true
	},
	onOk: Function as PropType<(...args: any[]) => void>,
	onCancel: Function as PropType<() => void>
};

// 只用到 emit：各组件的 emits 不同，不按 SetupContext 的事件类型约束
interface EmitContext {
	emit: (event: any, ...args: any[]) => void;
}

interface PickerCoreOptions {
	// ok 参数中 value 之后各位置的名称，用于 open() 的结果对象，如 ['labels']
	fields?: string[];
}

interface PickerCoreProps {
	visible: boolean;
	onOk?: (...args: any[]) => void;
	onCancel?: () => void;
}

/**
 * 弹层 Core 的显示状态与提交：
 * 	- ok：关闭并提交（ok，随后 update:modelValue、change）
 * 	- commit：只提交，弹层保持打开（不需要确认时，如滚轮停下）
 * 	- cancel / close：关闭，不提交；close 时确定过则以 ok 的参数兑现 open()（PickerOpenResult），否则拒绝
 * 事件与桌面端一致，均为位置参数 (value, ...)
 * @param props ~
 * @param context ~
 * @param options ~
 * @returns ~
 */
export const usePickerCore = (props: PickerCoreProps, context: EmitContext, options: PickerCoreOptions = {}) => {
	const { emit } = context;
	const isActive = ref(false);
	// 本次打开确定（ok）时的参数
	let confirmed: any[] | undefined;

	watch(
		() => props.visible,
		(v) => {
			isActive.value = v;
		}
	);

	watch(isActive, (v) => {
		emit('visible-change', v);
		emit('update:visible', v);
	});

	onMounted(() => {
		isActive.value = props.visible !== false;
	});

	const commit = (...args: any[]) => {
		emit('update:modelValue', ...args);
		emit('change', ...args);
	};

	const ok = (...args: any[]) => {
		confirmed = args;
		isActive.value = false;
		props.onOk ? props.onOk(...args) : emit('ok', ...args);
		commit(...args);
	};

	const cancel = () => {
		isActive.value = false;
		props.onCancel ? props.onCancel() : emit('cancel');
	};

	const toResult = ([value, ...rest]: any[]) => {
		return (options.fields || []).reduce((pre, key, index) => {
			pre[key] = rest[index];
			return pre;
		}, { value } as PickerOpenResult);
	};

	// 关闭动画结束（MPickerPopup 的 close）
	const close = () => {
		isActive.value = false;
		emit('close');
		confirmed ? emit('portal-fulfilled', toResult(confirmed)) : emit('portal-rejected');
	};

	// 传给 MPickerPopup 的显示状态与事件（ok 由各 Core 处理：提交前要先算出值）
	const getPopupProps = () => ({
		'modelValue': isActive.value,
		'onCancel': cancel,
		'onClose': close,
		'onUpdate:modelValue': (v: boolean) => (isActive.value = v)
	});

	return {
		isActive,
		ok,
		commit,
		cancel,
		close,
		getPopupProps
	};
};

interface PickerTriggerOptions {
	// 弹层的 Portal
	portal: Portal<any>;
	// 弹层提交的值写回触发区，返回发出的 v-model（默认原样）
	accept: (value: any) => any;
	// 原样转发的弹层事件，如 picker-change、select、clear
	forward?: string[];
}

/**
 * 触发区（MPicker、MDatePicker、MCascader、MSelect）打开弹层并同步提交的值
 * 	- 弹层的 change（确定时、或不需要确认时每次停下）：写回触发区并发出 update:modelValue、change，通知表单
 * 	- 弹层的 ok：发出 ok（先于 change）
 * 	- 卸载时销毁打开的弹层
 * @param context ~
 * @param options ~
 * @returns ~
 */
export const usePickerTrigger = (context: EmitContext, options: PickerTriggerOptions) => {
	const { emit } = context;
	const formItem = inject<any>('vc-form-item', {});
	const forward = forwardEvents(options.forward || [], emit);
	// 打开的弹层（Portal 实例）
	let leaf: any;

	onBeforeUnmount(() => {
		leaf?.destroy?.();
	});

	/**
	 * 更新打开的弹层的属性（如远程搜索时调用方更新的 data）；没有打开时不处理
	 * @param props 要更新的属性
	 */
	const update = (props: Record<string, any>) => {
		const propsData = leaf?.propsData;
		propsData && (propsData.value = { ...propsData.value, ...props });
	};

	/**
	 * 打开弹层
	 * @param props 弹层的属性（含 modelValue）
	 * @returns ~
	 */
	const open = (props: Record<string, any>) => {
		leaf = options.portal.popup({
			...props,
			...forward,
			onVisibleChange: (v: boolean) => emit('visible-change', v),
			onClose: () => emit('close'),
			onCancel: () => emit('cancel'),
			onOk: (value: any, ...rest: any[]) => emit('ok', options.accept(value), ...rest),
			onChange: (value: any, ...rest: any[]) => {
				const next = options.accept(value);
				emit('update:modelValue', next, ...rest);
				emit('change', next, ...rest);
				formItem?.change?.(next);
			}
		});
		// 触发区不使用 open() 的结果：取消时的拒绝不作为未处理的错误
		leaf.catch(() => {});
		return leaf;
	};

	return { open, update };
};

/**
 * 直接打开弹层的 open(options)：兼容 value 作为初始值，同时传入时以 modelValue 为准
 * 	- 返回的 Portal 实例可 await：确定后得到 onOk 参数组成的对象（PickerOpenResult），取消时拒绝
 * 	- 只用回调、不 await 时，取消不会产生未处理的拒绝
 * @param portal ~
 * @returns ~
 */
/* @__NO_SIDE_EFFECTS__ */
export const createPickerOpen = (portal: Portal<any>) => {
	return (options: Record<string, any> = {}) => {
		const { value, modelValue, ...rest } = options;
		const hasModelValue = Object.prototype.hasOwnProperty.call(options, 'modelValue');
		const leaf = portal.popup({
			...rest,
			modelValue: hasModelValue ? modelValue : value
		});
		// 给 Portal 内部的 Promise 挂上处理：await 的调用方仍会收到拒绝
		leaf.catch(() => {});
		return leaf;
	};
};
