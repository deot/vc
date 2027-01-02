import { nextTick, inject, ref, computed, watch, onMounted, onBeforeUnmount, getCurrentInstance } from 'vue';
import type { SetupContext, TextareaHTMLAttributes } from 'vue';
import { Resize } from '@deot/helper-resize';
import { getComputedHeight } from './utils';
import { getFitMaxLength, getFitValue, getBytesLength } from '../input/utils';
import { useNativeEmitter } from '../input/hooks/use-native-emitter';
import type { Props } from './textarea-props';
import { defineEvents } from '../_internal/events';

interface Events {
	// 由代码改值时（插入提及）没有原生事件
	'update:modelValue': [value: string, e?: Event];
	'input': [value: string, e?: Event];
	'change': [value: string, e?: Event];
	'focus': [e: FocusEvent];
	'blur': [e: FocusEvent];
	'paste': [e: ClipboardEvent, text: string];
	'keydown': [e: KeyboardEvent];
	'keypress': [e: KeyboardEvent];
	'keyup': [e: KeyboardEvent];
	'enter': [e: KeyboardEvent];
	'resize': [];
}

// Textarea / MTextarea 声明的 emits（Mention 按它转发）
export const emits = defineEvents<Events>({
	'update:modelValue': null,
	'input': null,
	'change': null,
	'focus': null,
	'blur': null,
	'paste': null,
	'keydown': null,
	'keypress': null,
	'keyup': null,
	'enter': null,
	'resize': null
});

export const useTextarea = (props: Props, context: SetupContext<typeof emits>) => {
	const { emit, attrs, expose } = context;
	// 聚焦时强制刷新输入框的值（$forceUpdate）
	const instance = getCurrentInstance()!;
	const textarea = ref<HTMLTextAreaElement>();
	const formItem = inject<any>('vc-form-item', {});

	const currentValue = ref<any>(props.modelValue);
	const isOnComposition = ref(false);
	const isFocus = ref(false);
	const calcTextareaStyle = ref({});
	const contentStyle = ref({});

	const currentMaxlength = computed(() => {
		const value = currentValue.value;
		const { maxlength, bytes } = props;
		return Array.isArray(value) || !maxlength || !bytes
			? maxlength
			: getFitMaxLength(value, maxlength);
	});

	// 计数：bytes 时按加权长度（与输入限制一致），inverted 时为剩余数；超出 maxlength（如外部直接赋值）时 exceeded 为 true
	const indicator = computed(() => {
		const { maxlength } = props;
		const value = currentValue.value;
		if (!props.indicator || typeof maxlength === 'undefined' || Array.isArray(value)) return;
		const text = value == null ? '' : String(value);
		const length = props.bytes ? getBytesLength(text) : text.length;
		const current = typeof props.indicator === 'object' && props.indicator.inverted
			? maxlength - length
			: length;

		return {
			text: `${current}/${maxlength}`,
			exceeded: length > maxlength
		};
	});

	const sync = (v: string, e: any, force?: boolean) => {
		if (!force && v === currentValue.value) return;
		// 受控时等 modelValue 更新
		if (!props.controlled) {
			currentValue.value = v;
		}

		emit('update:modelValue', v, e);
		emit('input', v, e);
		emit('change', v, e);
	};

	const forceUpdate = () => {
		instance.proxy?.$forceUpdate?.();
	};

	const refresh = () => {
		// plaintext 时没有文本框
		if (!props.autosize || props.plaintext) return;

		const { minRows, maxRows } = props.autosize as any;

		nextTick(() => {
			// 切换 plaintext 的同一轮里，文本框可能已经卸载
			if (!textarea.value) return;
			calcTextareaStyle.value = getComputedHeight({
				el: textarea.value,
				minRows,
				maxRows
			});
		});
	};

	const handleKeydown = (e: any) => {
		emit('keydown', e);
	};

	const handleKeypress = (e: any) => {
		emit('keypress', e);
	};

	const handleKeyup = (e: any) => {
		if (e.keyCode == 13) {
			emit('enter', e);
		}
		emit('keyup', e);
	};

	const handleFocus = (e: any) => {
		isFocus.value = true;
		emit('focus', e);
	};

	const handleBlur = (e: any) => {
		isFocus.value = false;

		emit('blur', e);
		props.allowDispatch && formItem?.blur?.(currentValue.value);
	};

	const handleInput = (e: any) => {
		if (isOnComposition.value) return;
		let value = textarea.value!.value;

		/**
		 * 当bytes为true, 初始值就已经超出maxlength的情况
		 * 1.删除操作时，应不受maxlength的影响(deleteContentBackward)，值会发生改变
		 * 2.如maxlength为2, 此时值为`abc`, currentMaxlength为4.
		 * 	- 不允许输入`abc值`，可以允许输入`abcd`
		 * 3.当粘帖时，文本太多，要计算fitValue
		 */
		if (
			typeof props.maxlength !== 'undefined'
			&& props.bytes
			&& e.inputType !== 'deleteContentBackward'
		) {
			const fitValue = getFitValue(value, props.maxlength) as string;
			if (value !== fitValue) {
				value = fitValue;
			}
		}

		sync(value, e, e.inputType === 'insertFromPaste'); // 粘帖事件，允许触发事件
		forceUpdate();
	};

	const handleComposition = (e: any) => {
		if (e.type === 'compositionstart') {
			isOnComposition.value = true;
		}
		if (e.type === 'compositionend') {
			isOnComposition.value = false;
			handleInput(e);
		}
	};

	const handleResize = () => {
		contentStyle.value = {
			height: `${textarea.value ? textarea.value.offsetHeight : 0}px`
		};

		emit('resize');
	};

	const handlePaste = (e: ClipboardEvent) => {
		emit('paste', e, (e.clipboardData as DataTransfer).getData('text'));
	};

	const classes = computed(() => {
		return {
			'is-focus': isFocus.value,
			'is-disabled': props.disabled,
			'is-error': !!formItem?.message?.value
		};
	});

	const listeners = computed(() => {
		return {
			onKeyup: handleKeyup,
			onKeypress: handleKeypress,
			onKeydown: handleKeydown,
			onFocus: handleFocus,
			onBlur: handleBlur,
			onCompositionstart: handleComposition,
			onCompositionupdate: handleComposition,
			onCompositionend: handleComposition,
			onInput: handleInput,
			// change 与 input 同步触发（同 Input），不转发原生失焦的 change
			onChange: undefined,
			onPaste: handlePaste
		};
	});
	const binds = computed(() => {
		const { autocomplete, spellcheck, placeholder, readonly, name, autofocus } = attrs as TextareaHTMLAttributes;
		return {
			id: props.id,
			autocomplete,
			spellcheck,
			placeholder,
			readonly,
			name,
			autofocus,
			disabled: props.disabled,
			maxlength: props.maxlength,
			rows: props.rows,
			wrap: props.wrap
		};
	});

	// 改为受控时也要回到 modelValue
	watch(
		[() => props.modelValue, () => props.controlled],
		([v]) => {
			currentValue.value = v;
		}
	);

	// 显示的内容变化后（输入、外部更新；受控时为写回后）通知表单并重新计算高度
	watch(
		() => currentValue.value,
		(v) => {
			props.allowDispatch && formItem?.change?.(v);
			refresh();
		}
	);

	// 尺寸监听跟着文本框元素：挂载时绑定；随 plaintext 切换出现或消失时重新绑定或解绑
	let bound: HTMLTextAreaElement | undefined;
	const bind = () => {
		const el = textarea.value;
		if (el === bound) return;
		bound && Resize.off(bound, handleResize);
		bound = el;
		if (!el) return;
		Resize.on(el, handleResize);
		refresh();
	};

	onMounted(bind);
	watch(textarea, bind, { flush: 'post' });

	onBeforeUnmount(() => {
		bound && Resize.off(bound, handleResize);
		bound = undefined;
	});

	const exposed = useNativeEmitter(textarea);
	expose({
		...exposed,
		refresh
	});

	return {
		textarea,
		currentValue,
		isOnComposition,
		isFocus,
		calcTextareaStyle,
		contentStyle,
		classes,
		listeners,
		binds,
		currentMaxlength,
		indicator
	};
};
