/** @jsxImportSource vue */

import { computed, inject, ref, watch } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { useAttrs } from '@deot/vc-hooks';
import type { Props } from '../color-picker-props';
import { Color } from '../color';
import { ColorPickerView } from '../color-picker-view';
import { Popover } from '../../popover';
import { Icon } from '../../icon';
import { Input } from '../../input';
import { Button } from '../../button';
import { useLocale } from '../../locale';
import { useColorInput } from './use-color-input';
import { defineEvents } from '../../_internal/events';

export type Slots = SlotsType<{
	default?: (e: { value: string | null; color: string }) => any;
}>;

interface Events {
	'update:modelValue': [value: string | null];
	'change': [value: string | null];
	'color-change': [value: string];
	'visible-change': [visible: boolean];
	'clear': [];
	'ready': [];
	'close': [];
}

export const emits = defineEvents<Events>({
	'update:modelValue': null,
	'change': null,
	'color-change': null,
	'visible-change': null,
	'clear': null,
	'ready': null,
	'close': null
});

// 打开浮层的按键
const OPEN_KEYS = ['Enter', ' ', 'ArrowDown'];

const toDraft = (value: unknown) => (typeof value === 'string' ? value : '');

/**
 * ColorPicker 的状态与渲染
 * @param props ~
 * @param context ~
 * @param context.emit ~
 * @param context.slots ~
 * @param context.attrs ~
 * @returns render
 */
export const useColorPicker = (props: Props, { emit, slots, attrs }: SetupContext<typeof emits, Slots>) => {
	const { t } = useLocale();
	const its = useAttrs({ merge: false });
	const formItem = inject<any>('vc-form-item', {});
	const isActive = ref(false);
	const isHover = ref(false);
	// 浮层内的当前色值：confirm 时是未提交的草稿，否则与 v-model 一致
	const draft = ref(toDraft(props.modelValue));
	// 浮层底部的色值输入框：失焦或回车时按当前输出格式解析，无法解析时恢复
	const input = useColorInput(props, {
		getValue: () => draft.value,
		commit: value => handleChange(value)
	});

	watch(
		() => props.modelValue,
		(v) => {
			draft.value = toDraft(v);
			input.reset();
		}
	);

	// 触发器显示的颜色：打开时跟随草稿预览，开始收起即回到已提交值；hsv 等 CSS 不支持的格式也能显示
	const css = computed(() => {
		const value = isActive.value ? draft.value : toDraft(props.modelValue);
		return (value && Color.parse(value, { alpha: props.alpha })?.toCss()) || '';
	});
	const showClear = computed(() => props.clearable && !props.disabled && isHover.value && !!toDraft(props.modelValue));

	const classes = computed(() => [
		'vc-color-picker',
		`is-${props.size}`,
		{
			'is-disabled': props.disabled
		}
	]);

	// 只在值真正变化时提交
	const commit = (value: string | null) => {
		if (value === props.modelValue) return;

		emit('update:modelValue', value);
		emit('change', value);
		formItem?.change?.(value);
	};

	const handleChange = (value: string) => {
		draft.value = value;
		input.reset();
		emit('color-change', value);
		!props.confirm && commit(value);
	};

	const handleOK = () => {
		commit(draft.value || new Color({ alpha: props.alpha, format: props.format }).states.output);
		isActive.value = false;
	};

	const handleClear = (e: MouseEvent) => {
		if (!showClear.value) return;

		// 不打开浮层
		e.stopPropagation();
		draft.value = '';
		isActive.value = false;
		commit(props.nullValue);
		emit('clear');
	};

	const handleKeydown = (e: KeyboardEvent) => {
		if (props.disabled) return;

		if (OPEN_KEYS.includes(e.key) && !isActive.value) {
			e.preventDefault();
			isActive.value = true;
		} else if (e.key === 'Escape' && isActive.value) {
			isActive.value = false;
		}
	};

	const handleVisibleChange = (value: boolean) => {
		isActive.value = value;
		emit('visible-change', value);
	};

	// 离场完成：未确认的修改作废
	const handleClose = () => {
		draft.value = toDraft(props.modelValue);
		input.reset();
		emit('close');
	};

	const renderTrigger = () => {
		if (slots.default) return slots.default({ value: props.modelValue, color: css.value });

		return (
			<div
				class={['vc-color-picker__trigger', { 'is-focus': isActive.value, 'is-disabled': props.disabled }]}
				role="button"
				tabindex={props.disabled ? -1 : 0}
				aria-haspopup="dialog"
				aria-expanded={isActive.value}
				aria-disabled={props.disabled}
				onKeydown={handleKeydown}
				onMouseenter={() => (isHover.value = true)}
				onMouseleave={() => (isHover.value = false)}
			>
				<span class={['vc-color-picker__swatch', { 'is-empty': !css.value }]}>
					<span style={css.value ? { backgroundColor: css.value } : undefined} />
				</span>
				<span class={['vc-color-picker__suffix', { 'is-clear': showClear.value }]}>
					<Icon
						type={showClear.value ? 'close-circle-fill' : (isActive.value ? 'up' : 'down')}
						onClick={handleClear}
					/>
				</span>
			</div>
		);
	};

	const renderContent = () => {
		return (
			<div class="vc-color-picker__picker">
				<ColorPickerView
					class="vc-color-picker__view"
					modelValue={draft.value}
					colors={props.colors}
					hue={props.hue}
					alpha={props.alpha}
					panel={props.panel}
					format={props.format}
					onChange={handleChange}
				/>
				<div class="vc-color-picker__footer">
					{
						props.editable
							? (
									<Input
										class="vc-color-picker__value"
										modelValue={input.getText()}
										allowDispatch={false}
										onInput={input.handleInput}
										onBlur={input.handleCommit}
										onEnter={input.handleCommit}
									/>
								)
							: <span class="vc-color-picker__value">{draft.value}</span>
					}
					{
						props.confirm && (
							<Button type="primary" size="small" onClick={handleOK}>
								{t('vc.ColorPicker.confirmText')}
							</Button>
						)
					}
				</div>
			</div>
		);
	};

	return () => {
		if (props.plaintext) {
			return (<span class="vc-color-picker-plaintext" {...attrs}>{ toDraft(props.modelValue) || props.extra }</span>);
		}
		return (
			<Popover
				{...its.value.attrs}
				modelValue={isActive.value}
				trigger={props.trigger}
				arrow={props.arrow}
				portalClass={['is-padding-none', 'vc-color-picker-wrapper', props.portalClass]}
				disabled={props.disabled}
				tag="div"
				class={[classes.value, its.value.class]}
				style={its.value.style}
				animation="y"
				onReady={() => emit('ready')}
				onClose={handleClose}
				onVisibleChange={handleVisibleChange}
				onUpdate:modelValue={(value: boolean) => (isActive.value = value)}
			>
				{{
					default: renderTrigger,
					content: renderContent
				}}
			</Popover>
		);
	};
};
