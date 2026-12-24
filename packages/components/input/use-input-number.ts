import { ref, watch, computed } from 'vue';
import type { Ref, SetupContext, SlotsType } from 'vue';
import type { Props } from './input-number-props';
import { useNativeEmitter } from './use-native-emitter';
import { emits as inputEmits } from './use-input';
import { useLocale } from '../locale';
import { defineEvents, forwardEvents } from '../vc/events';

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
	const isTyping = ref(false);

	let rollBackValue: Value;
	let timer: any;

	watch(
		() => props.modelValue,
		(v) => {
			// rollBackValue有值后将不再在此处赋值
			if (!timer && !rollBackValue && !isTyping.value) {
				rollBackValue = v;
			}
			if (props.controllable || v !== currentValue.value) {
				currentValue.value = v;
			}
		},
		{ immediate: true }
	);

	const plusDisabled = computed(() => {
		return props.disabled || (currentValue.value as number) >= props.max;
	});

	const minusDisabled = computed(() => {
		return props.disabled || (currentValue.value as number) <= props.min;
	});

	// 当controllable为true是，由于input-number特殊性是允许输入，但失焦会显示modelValue
	const displayValue = computed(() => {
		return isTyping.value
			? typingValue.value
			: currentValue.value;
	});

	const transformValue = (v: string | number) => {
		if (typeof props.output === 'function') {
			return props.output(v);
		}

		// 默认行为
		if (props.output === 'number') {
			return isNaN(+v) || v === '' ? (props.nullValue) : +v;
		}

		if (props.output === 'string') {
			return isNaN(+v) || v === '' ? '' : `${v}`;
		}
	};

	const sync = (value: string | number, e: any) => {
		if (value === currentValue.value) return;

		// 非受控组件时
		if (!props.controllable) {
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
		if (+value > props.max) {
			$value = props.max;

			emit('tip', {
				type: 'max',
				message: t('vc.InputNumber.maxExceeded', { max: props.max }),
				value,
				tag
			});
		}

		if (+value < props.min) {
			$value = props.min;

			emit('tip', {
				type: 'min',
				message: t('vc.InputNumber.minExceeded', { min: props.min }),
				value,
				tag
			});
		}
		return $value;
	};
	const composeValue = (value: string, tag: 'input' | 'button'): any => {
		// 失焦时，只留一个'-'或为''
		let $value = /^(-|)$/.test(value)
			? ''
			: compareWithBoundary(value, tag);
		$value = props.required && !$value
			? String(props.min)
			: $value;

		return transformValue($value);
	};

	const handleEnter = async (e: KeyboardEvent) => {
		const value = composeValue(typingValue.value as string, 'input');

		const allow = await isAfterAllowChanged(e, value);

		allow && sync(value, e);
		allow && emit('enter', e);
	};

	const handleFocus = (e: FocusEvent) => {
		typingValue.value = currentValue.value;
		emit('focus', e);
	};

	/**
	 * 其他
	 * 1. 无法实时边界值计算, 主要矛盾点考虑加入最小值是100, 无法删除到最小值以下
	 * @param value ~
	 * @param e ~
	 */
	const handleInput = (value: string, e?: Event) => {
		isTyping.value = true;

		value = value.trim();
		if (Number.isNaN(+value)) { // `[A-Za-z]` -> ''
			let hasDoubleDot = false;
			let hasDoubleDash = false;
			value = value
				.replace(/[^0-9\.\-]/g, '')
				.replace(/-/g, function (_, index) {
					if (hasDoubleDash || index !== 0) {
						return '';
					} else {
						hasDoubleDash = true;
						return '-';
					}
				})
				.replace(/\./g, () => {
					if (hasDoubleDot) {
						return '';
					} else {
						hasDoubleDot = true;
						return '.';
					}
				});
		}

		if (value !== '') {
			const regex = props.precision
				? new RegExp(`(.*\\.[\\d]{${props.precision}})[\\d]+`)
				: /(.*)\./;
			value = value
				.replace(regex, '$1')
				.replace(/^[0]{2,}/, '0') // 0002 -> 2,
				.replace(/^\./, `0.`); // '.' -> '0.'
		}

		typingValue.value = value;
		sync(transformValue(value), e);
	};

	const handleBlur = async (e: FocusEvent, _targetValue: string, focusValue: any) => {
		isTyping.value = false;
		const value = composeValue(typingValue.value as string, 'input');
		const allow = await isAfterAllowChanged(e, value);

		allow && sync(value, e);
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

	const handleStepper = async (e: any, base: number) => {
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

		const value: number = +(currentValue.value || 0) + (props.step as number) * base;
		const value$ = transformValue(compareWithBoundary(isNaN(value) ? '' : value, 'button'));

		const before = attrs.onBefore as any;
		// 与 onAfter 一致：返回 false 或拒绝时不步进
		let state = false;
		try {
			state = (await before?.(value$)) !== false;
		} catch { /* empty */ }
		state && sync(value$, {});
		afterDebounce(e, value);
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
		'onUpdate:modelValue': undefined
	};

	return {
		input,
		listeners,
		plusDisabled,
		minusDisabled,
		displayValue,
		handleStepper
	};
};
