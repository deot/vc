import { ref, watch, computed } from 'vue';
import type { Ref, SetupContext, SlotsType } from 'vue';
import type { Props } from './input-number-props';
import { useNativeEmitter } from '../hooks/use-native-emitter';
import { emits as inputEmits } from '../hooks/use-input';
import { useLocale } from '../../locale';
import { defineEvents, forwardEvents } from '../../_internal/events';
import { separate } from '../../counter/utils';
import { add, compare, expand, formatZeros } from './decimal';

export type Slots = SlotsType<{
	prepend?: () => any;
	append?: () => any;
}>;

interface Events {
	'update:modelValue': [value: string | number, e?: Event];
	'input': [value: string | number, e?: Event];
	'change': [value: string | number, e?: Event];
	'tip': [payload: { type: 'max' | 'min'; message: string; value?: string | number; tag: 'input' | 'button' }];
}

// Input 的事件（值另接受数字）加上自己的 tip
export const emits = {
	...inputEmits,
	...defineEvents<Events>({ 'update:modelValue': null, 'input': null, 'change': null, 'tip': null })
};

type Value = Props['modelValue'];

export const useInputNumber = (props: Props, context: SetupContext<typeof emits, Slots>) => {
	const { t } = useLocale();
	const { emit, attrs, expose } = context;
	// 内部 Input 组件，原生 focus / blur / click 转发给它
	const input = ref<any>();
	useNativeEmitter(input, expose);
	const typingValue: Ref<Value> = ref('');
	const currentValue: Ref<Value> = ref('');
	// 是否显示输入中的文字：失焦、回车后显示当前值
	const isTyping = ref(false);
	// 聚焦后是否编辑过：没有编辑时不改写末尾的 0
	let edited = false;

	// 聚焦时的值（Input 记录的是分组后的文字）
	let focusValue: Value;
	let rollBackValue: Value;
	let timer: any;
	// 最近一次请求修改的值：受控且没有被接受时，失焦、回车不再重复请求；null 表示没有
	let requested: { value: Value } | null = null;

	// 改为受控时也要回到 modelValue
	watch(
		[() => props.modelValue, () => props.controlled],
		([v]) => {
			requested = null;
			// rollBackValue有值后将不再在此处赋值
			if (!timer && !rollBackValue && !isTyping.value) {
				rollBackValue = v;
			}
			currentValue.value = v;
		},
		{ immediate: true }
	);

	const min = computed(() => expand(props.min));
	// 未设置 max 时，数字输出以安全整数为上限；字符串输出不丢精度，不限制
	const max = computed(() => expand(props.max ?? (props.output === 'string' ? Infinity : Number.MAX_SAFE_INTEGER)));

	// 是否显示步进按钮：0、'0'、false、null 时不显示
	const steppable = computed(() => !!Number(props.step));

	const plusDisabled = computed(() => {
		return props.disabled || compare(currentValue.value, max.value) >= 0;
	});

	const minusDisabled = computed(() => {
		return props.disabled || compare(currentValue.value, min.value) <= 0;
	});

	// 按千分位分组；非数字及输入中的 '-' 原样返回
	const format = (value: Value): Value => {
		const matched = props.separator && /^(-?\d+)(\.\d*)?$/.exec(String(value));
		return matched ? separate(matched[1], props.separator) + (matched[2] || '') : value;
	};

	// 受控时输入过程中仍显示输入的内容，失焦、回车后才显示 modelValue
	const displayValue = computed(() => {
		return format(isTyping.value
			? typingValue.value
			: formatZeros(currentValue.value, props.precision, props.trimZeros));
	});

	// 传给 Input 的长度限制：分隔符、小数末尾的 0 不占长度。数字都是单字节字符，bytes 等同于长度乘 2，在这里换算后不再交给 Input
	const limits = computed(() => {
		const { maxlength, bytes, separator, precision } = props;
		if (!maxlength || !(separator || precision)) return { maxlength, bytes };
		const text = formatZeros(isTyping.value ? typingValue.value : currentValue.value, 0, true);
		const count = String(displayValue.value ?? '').length - String(text ?? '').length;
		return { maxlength: maxlength * (bytes ? 2 : 1) + count, bytes: false };
	});

	/**
	 * 按 output 转换
	 * @param v ~
	 * @param isSettled 是否处理末尾的 0：输入过程中不处理，只用于字符串输出（数字没有末尾的 0，自定义函数自行处理）
	 * @returns 输出的值
	 */
	const transformValue = (v: string | number, isSettled: boolean) => {
		if (typeof props.output === 'function') {
			return props.output(v);
		}

		// 默认行为
		if (props.output === 'number') {
			return isNaN(+v) || v === '' ? (props.nullValue) : +v;
		}

		if (props.output === 'string') {
			return isNaN(+v) || v === ''
				? ''
				: `${isSettled ? formatZeros(v, props.precision, props.trimZeros) : expand(v)}`;
		}
	};

	const sync = (value: string | number, e: any) => {
		if (value === currentValue.value) {
			requested = null;
			return;
		}
		if (requested && requested.value === value) return;
		requested = { value };

		// 受控时等 modelValue 更新
		if (!props.controlled) {
			currentValue.value = value;
		}

		emit('update:modelValue', value, e);
		emit('input', value, e);
		emit('change', value, e);
	};

	const isAfterAllowChanged = async (e: any, value: Value) => {
		const onAfter = attrs.onAfter as any;
		if (!onAfter) return true;
		let allow = false;
		try {
			allow = (await onAfter?.(value)) !== false;
		} catch { /* empty */ }

		if (allow) {
			rollBackValue = value;
		} else {
			// 回滚数值
			sync(rollBackValue as string, e);
		}
		return allow;
	};

	const compareWithBoundary = (value: number | string, tag: 'input' | 'button') => {
		let $value = value;
		if (compare(value, max.value) > 0) {
			$value = max.value;

			emit('tip', {
				type: 'max',
				message: t('vc.InputNumber.maxExceeded', { max: max.value }),
				value,
				tag
			});
		}

		if (compare(value, min.value) < 0) {
			$value = min.value;

			emit('tip', {
				type: 'min',
				message: t('vc.InputNumber.minExceeded', { min: min.value }),
				value,
				tag
			});
		}
		return $value;
	};
	const composeValue = (value: string | null, tag: 'input' | 'button'): any => {
		// 失焦时，只留一个'-'或为''；null 是没有编辑过的空值
		let $value = value === null || /^(-|)$/.test(value)
			? ''
			: compareWithBoundary(value, tag);
		$value = props.required && !$value && $value !== 0
			? String(min.value)
			: $value;

		// 没有编辑过的 null 保持不变
		if (value === null && $value === '') return null;
		return transformValue($value, edited || $value !== value);
	};

	const handleEnter = async (e: KeyboardEvent) => {
		isTyping.value = false;
		const value = composeValue(typingValue.value as string, 'input');

		const allow = await isAfterAllowChanged(e, value);

		allow && sync(value, e);
		allow && emit('enter', e);
	};

	const handleFocus = (e: FocusEvent) => {
		typingValue.value = currentValue.value;
		focusValue = currentValue.value;
		edited = false;
		requested = null;
		emit('focus', e);
	};

	/**
	 * 只保留数字、开头的负号、第一个小数点（分隔符随之去掉），并按 precision 截断
	 * @param value 输入框的文字
	 * @param isPaste 是否为粘贴、拖入：不允许小数时，粘贴的小数部分整个丢弃，手动输入的小数点只是忽略
	 * @returns 未分组的文字
	 */
	const sanitize = (value: string, isPaste: boolean) => {
		value = expand(value.trim().replace(/。/g, '.'));
		// 只留数字、开头的负号、第一个小数点
		value = value
			.replace(/[^\d.-]/g, '')
			.replace(/(?!^)-/g, '')
			.replace(/\./g, (dot, index, text) => (text.indexOf('.') === index ? dot : ''));

		if (value !== '') {
			const regex = props.precision
				? new RegExp(`(.*\\.[\\d]{${props.precision}})[\\d]+`)
				: isPaste ? /(.*)\..*/ : /(.*)\./;
			value = value
				.replace(regex, '$1')
				.replace(/^[0]{2,}/, '0') // 0002 -> 2,
				.replace(/^\./, `0.`); // '.' -> '0.'
		}
		return value;
	};

	// 输入时不校正边界：如最小值是 100 时，会无法删到 100 以下
	const handleInput = (value: string, e?: Event) => {
		const inputType = (e as InputEvent)?.inputType;
		const isPaste = /^insertFrom(Paste|Drop)$/.test(inputType);
		// 清空时是合成对象，没有光标；type="number" 时光标为 null
		const el = e?.target as HTMLInputElement | undefined;
		const caret = el?.selectionStart ?? value.length;
		let head = value.slice(0, caret);
		let tail = value.slice(caret);

		// 只删掉了一个分隔符时，值没有变化、分隔符又会补回，改为删掉它旁边的数字
		if (props.separator && displayValue.value === `${head}${props.separator}${tail}`) {
			if (inputType === 'deleteContentBackward') {
				head = head.slice(0, -1);
			} else if (inputType === 'deleteContentForward') {
				tail = tail.slice(1);
			}
		}

		isTyping.value = true;
		edited = true;
		typingValue.value = sanitize(head + tail, isPaste);

		// 立即写入并还原光标：等渲染时再写，光标会跳到末尾
		const text = String(displayValue.value);
		if (typeof el?.selectionStart === 'number' && el.value !== text) {
			let rest = sanitize(head, isPaste).length;
			let position = 0;
			while (rest > 0 && position < text.length) {
				text[position++] !== props.separator && rest--;
			}
			el.value = text;
			el.setSelectionRange(position, position);
		}

		sync(transformValue(typingValue.value, false), e);
	};

	const handleBlur = async (e: FocusEvent) => {
		isTyping.value = false;
		const value = composeValue(typingValue.value as string, 'input');
		const allow = await isAfterAllowChanged(e, value);

		allow && sync(value, e);
		requested = null;
		allow && emit('blur', e, value, focusValue);
	};

	/**
	 * 为防止在有after的时候多次触发input事件，返回state
	 * 没有after时，返回true，有外面自己发射input
	 * 有after时，根据after的返回值，如果是false，则由内部发射input事件，重新赋值value；
	 * 如果是true，也由外部发射
	 * @param e ~
	 * @param value ~
	 */
	const afterDebounce = (e: any, value: Value) => {
		timer && clearTimeout(timer);
		timer = setTimeout(() => {
			isAfterAllowChanged(e, value);
			timer = null;
		}, 500);
	};

	const handleStepper = async (e: any, base: 1 | -1) => {
		const plus = attrs.onPlus;
		const minus = attrs.onMinus;

		if (base === 1 && typeof plus === 'function') { return plus(); }
		if (base === -1 && typeof minus === 'function') { return minus(); }

		if (base === 1 && plusDisabled.value) {
			emit('tip', {
				type: 'max',
				message: t('vc.InputNumber.cannotIncrease'),
				tag: 'button'
			});
			return;
		} else if (base === -1 && minusDisabled.value) {
			emit('tip', {
				type: 'min',
				message: t('vc.InputNumber.cannotDecrease'),
				tag: 'button'
			});
			return;
		}

		const value = add(currentValue.value || 0, props.step, base);
		const value$ = transformValue(compareWithBoundary(Number.isNaN(value) ? '' : value, 'button'), true);

		const before = attrs.onBefore as any;
		// 与 onAfter 一致：返回 false 或拒绝时不步进
		let state = false;
		try {
			state = (await before?.(value$)) !== false;
		} catch { /* empty */ }
		// 每次点击都是一次新的请求
		requested = null;
		state && sync(value$, {});
		afterDebounce(e, value$);
	};

	// 声明了 emits 后这些监听不再经 attrs 传给 Input，未接管的事件在这里原样转发
	const listeners = {
		...forwardEvents(Object.keys(inputEmits), emit),
		'onEnter': handleEnter,
		'onFocus': handleFocus,
		'onBlur': handleBlur,
		'onInput': handleInput,

		// 防止通过attrs挂在到Input组件上触发事件
		'onChange': undefined,
		'onUpdate:modelValue': undefined,

		// 只由 InputNumber 使用，不落到原生 input 上
		'precision': undefined,
		'trimZeros': undefined,
		'separator': undefined,
		'output': undefined,
		'nullValue': undefined
	};

	return {
		input,
		listeners,
		plusDisabled,
		minusDisabled,
		displayValue,
		limits,
		steppable,
		handleStepper
	};
};
