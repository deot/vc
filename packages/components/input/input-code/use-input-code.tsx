/** @jsxImportSource vue */

import { computed, inject, mergeProps, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { useAttrs } from '@deot/vc-hooks';
import type { Props } from './input-code-props';
import { useNativeEmitter } from '../hooks/use-native-emitter';
import type { InputEvents } from '../hooks/use-input';
import { hasContent } from '../../fragment/utils';
import { defineEvents } from '../../vc/events';
import { prefersReducedMotion } from '../../vc/reduced-motion';
// 两端共用：由这里引入，不从 style.scss 里 @use（按需引入时各自都能带上）
import './input-code.scss';

export type Slots = SlotsType<{
	// 显示在第 index 格之后，最后一格之后不调用；返回空时不占位
	separator?: (e: { index: number }) => any;
}>;

interface Events extends Omit<InputEvents, 'clear'> {
	// 由用户输入填满时触发
	complete: [value: string];
}

export const emits = defineEvents<Events>({
	'update:modelValue': null,
	'input': null,
	'change': null,
	'complete': null,
	'focus': null,
	'blur': null,
	'paste': null,
	'keydown': null,
	'keypress': null,
	'keyup': null,
	'enter': null
});

interface Range {
	start: number;
	end: number;
}

// 一次填入多个字符时，相邻格子进入动画的间隔（ms）
const STAGGER = 30;
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * InputCode 与 MInputCode 共用
 *
 * 只有一个原生输入框，透明地盖在格子上：聚焦、粘贴、短信自动填充、读屏都由它完成，格子按它的值与选区绘制。
 * 选区始终规整为「选中一位」（再输入即替换）或「停在末尾的空格子」；用户全选时保留多位的选区
 * @param props ~
 * @param context ~
 * @param context.slots ~
 * @param context.emit ~
 * @param context.expose ~
 * @param options ~
 * @param options.mobile 移动端（MInputCode）：根节点加标记类 vcm-input-code，尺寸由 mobile/input-code.scss 覆盖局部变量
 * @returns render
 */
export const useInputCode = (
	props: Props,
	{ slots, emit, expose }: SetupContext<typeof emits, Slots>,
	options: { mobile?: boolean } = {}
) => {
	const name = options.mobile ? 'vc-input-code vcm-input-code' : 'vc-input-code';
	const it = useAttrs({ merge: false });
	const formItem = inject<any>('vc-form-item', {});

	const root = shallowRef<HTMLElement>();
	const input = shallowRef<HTMLInputElement>();
	useNativeEmitter(input, expose);

	const toText = (v: unknown) => `${v ?? ''}`.slice(0, props.maxlength);
	const currentValue = ref(toText(props.modelValue));
	// 聚焦时的选区，失焦为 null
	const selection = shallowRef<Range | null>(null);
	// 由用户输入的格子才播放进入动画：id 作 key，同一格再次输入时重新播放
	const entries = shallowRef<Array<{ id: number; delay: number } | undefined>>([]);
	let entryId = 0;

	const isError = computed(() => props.error || !!formItem.message?.value);
	const isShaking = ref(false);
	watch(isError, v => (isShaking.value = v && !prefersReducedMotion()));

	const inputmode = computed(() => {
		const { pattern } = props;
		return pattern instanceof RegExp && ![...LETTERS].some(letter => letter.search(pattern) > -1) ? 'numeric' : 'text';
	});

	const isAllowed = (value: string, index: number) => {
		const { pattern } = props;
		// search 不受 g / y 标志的 lastIndex 影响
		return pattern instanceof RegExp ? value.search(pattern) > -1 : !!pattern({ value, index });
	};

	// 把 text 从第 start 格起逐个放入，不允许的字符跳过，放满为止
	const filter = (text: string, start: number) => {
		let result = '';
		for (const char of text) {
			const index = start + result.length;
			if (index >= props.maxlength) break;
			// 一格一个编码单元：emoji 等占两个的不接受
			if (char.length === 1 && isAllowed(char, index)) result += char;
		}
		return result;
	};

	// 停在第 index 位：已有字符时选中它，否则为末尾的空格子
	const getRange = (index: number): Range => {
		const { length } = currentValue.value;
		const start = Math.max(0, Math.min(index, length, props.maxlength - 1));
		return { start, end: start < length ? start + 1 : start };
	};

	const select = (range: Range) => {
		const el = input.value;
		selection.value = range;
		if (!el || (el.selectionStart === range.start && el.selectionEnd === range.end)) return;
		el.setSelectionRange(range.start, range.end);
	};

	const sync = (value: string, e?: Event) => {
		if (value === currentValue.value) return;
		currentValue.value = value;
		emit('update:modelValue', value, e);
		emit('input', value, e);
		emit('change', value, e);
		formItem.change?.(value);
	};

	watch(
		() => [props.modelValue, props.maxlength],
		() => {
			const value = toText(props.modelValue);
			if (value === currentValue.value) return;
			// 由代码改值（清空、回填）不播放；长度不变时是改写了刚输入的字符（如转大写），保留
			if (value.length !== currentValue.value.length) entries.value = [];
			currentValue.value = value;
		}
	);

	// 输入法组合前的值与选区；组合期间不改写输入框的值、不移动光标，否则组合会被打断
	let composing: { value: string; range: Range } | undefined;

	// 改写输入框的值后光标会跑到末尾：渲染后放回原位
	watch(
		currentValue,
		() => {
			if (!selection.value || composing) return;
			const { start, end } = selection.value;
			select(end - start > 1 && end <= currentValue.value.length ? selection.value : getRange(start));
		},
		{ flush: 'post' }
	);

	/**
	 * 从选区起填入文字，覆盖原有的字符
	 * @param text 要填入的文字
	 * @param base 填入前的值与选区
	 * @param base.value ~
	 * @param base.range ~
	 * @param e 触发的事件
	 * @returns 是否有字符被接受
	 */
	const insert = (text: string, base: { value: string; range: Range }, e?: Event) => {
		const { value, range } = base;
		const accepted = filter(text, range.start);
		if (!accepted) return false;

		const caret = range.start + accepted.length;
		const next = value.slice(0, range.start) + accepted + value.slice(Math.max(range.end, caret));
		const isChanged = next !== currentValue.value;

		const list = entries.value.slice();
		for (let i = range.start; i < caret; i++) {
			// 组合期间会反复填入同样的内容，只播放新的
			if (composing && next[i] === currentValue.value[i]) continue;
			list[i] = { id: ++entryId, delay: (i - range.start) * STAGGER };
		}
		entries.value = list;

		sync(next, e);
		// 没填满时回到第一个空格子接着输入；填满时移到下一格，可以从中间起重新输入
		if (selection.value) selection.value = getRange(next.length < props.maxlength ? next.length : caret);
		isChanged && next.length === props.maxlength && emit('complete', next);
		return true;
	};

	// 输入框恢复为当前值，光标放回规整后的位置
	const restore = () => {
		const el = input.value;
		if (!el) return;
		if (el.value !== currentValue.value) el.value = currentValue.value;
		selection.value && select(selection.value);
	};

	// 改动前的选区：浏览器改动输入框之后才派发 input
	let before: Range | undefined;
	const readRange = (): Range => ({ start: input.value!.selectionStart ?? 0, end: input.value!.selectionEnd ?? 0 });

	const handleBeforeinput = () => {
		before = readRange();
	};

	const handleInput = (e: Event) => {
		const el = input.value!;
		const { inputType = '' } = e as InputEvent;
		const raw = el.value;
		const caret = el.selectionStart ?? raw.length;
		const value = currentValue.value;
		const range = composing?.range || before || selection.value;
		const base = composing || { value, range: range! };
		before = undefined;

		if (composing) {
			const tail = base.value.length - base.range.end;
			const text = raw.slice(base.range.start, raw.length - tail);
			if (!text) {
				sync(raw, e);
				if (selection.value) selection.value = getRange(base.range.start);
				return;
			}
			// 字符全部可用时先显示出来（安卓的输入法逐个字母组合），否则等组合结束
			if (filter(text, base.range.start) === text) {
				insert(text, base, e);
				// 已填满：不再等组合结束
				if (currentValue.value.length === props.maxlength) {
					composing = undefined;
					restore();
				}
			}
			return;
		}

		if (/^delete/.test(inputType)) {
			// 只能从末尾删：删掉中间的，后面的字符会前移、对不上原来的格子
			if (range ? range.end >= value.length : value.startsWith(raw)) {
				sync(raw, e);
				if (selection.value) selection.value = getRange(raw.length);
			} else if (selection.value) {
				selection.value = range!;
			}
			restore();
			return;
		}

		// 在选区处填入；对不上时（自动填充、撤销等）按整个值重新填入
		const isPartial = range
			&& caret >= range.start
			&& raw.slice(0, range.start) === value.slice(0, range.start)
			&& raw.slice(caret) === value.slice(range.end);
		if (!isPartial) {
			insert(raw, { value: '', range: { start: 0, end: 0 } }, e) || (!raw && sync('', e));
		} else {
			insert(raw.slice(range.start, caret), base, e);
		}
		restore();
	};

	const handleCompositionstart = () => {
		composing = { value: currentValue.value, range: selection.value || readRange() };
	};

	const handleCompositionend = (e: CompositionEvent) => {
		if (!composing) {
			restore();
			return;
		}
		const base = composing;
		composing = undefined;
		const raw = input.value!.value;
		const text = raw.slice(base.range.start, raw.length - (base.value.length - base.range.end));
		if (!insert(text, base, e)) {
			// 没有可用的字符：回到组合前
			sync(text ? base.value : raw, e);
			if (selection.value) selection.value = getRange(base.range.start);
		}
		restore();
	};

	const handlePaste = (e: ClipboardEvent) => {
		const text = e.clipboardData?.getData('text') || '';
		emit('paste', e, text);
		if (props.readonly || props.disabled || e.defaultPrevented) return;
		// 自行填入：由浏览器粘贴的话，拿不到过滤前的完整内容
		e.preventDefault();
		// 当前格之后的旧内容不保留
		const { start } = readRange();
		insert(text, { value: currentValue.value.slice(0, start), range: { start, end: start } }, e);
		restore();
	};

	// 方向键：逐格移动，带修饰键的（选择、跳转）保留原生行为
	const handleKeydown = (e: KeyboardEvent) => {
		emit('keydown', e);
		if (e.defaultPrevented || composing || e.isComposing || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;

		const { start, end } = readRange();
		const isMultiple = end - start > 1;
		let index: number;
		switch (e.key) {
			case 'ArrowLeft': index = isMultiple ? start : start - 1; break;
			case 'ArrowRight': index = isMultiple ? end : start + 1; break;
			case 'Home': index = 0; break;
			case 'End': index = props.maxlength; break;
			default: return;
		}
		e.preventDefault();
		select(getRange(index));
	};

	const handleKeyup = (e: KeyboardEvent) => {
		e.key === 'Enter' && emit('enter', e);
		emit('keyup', e);
	};

	// 选区由浏览器改变时（触屏拖动光标、撤销、全选）规整并重绘
	const handleSelectionchange = () => {
		const el = input.value;
		if (!el || !selection.value || composing) return;
		const range = readRange();
		const next = range.start === range.end ? getRange(range.start) : range;
		if (next.start === selection.value.start && next.end === selection.value.end && range.end === next.end) return;
		select(next);
	};

	// 横坐标对应的格子：间距与分隔内容归最近的格子
	const getIndexByX = (x: number) => {
		const cells = root.value!.querySelectorAll('.vc-input-code__cell');
		let index = 0;
		let distance = Infinity;
		cells.forEach((cell, i) => {
			const { left, right } = cell.getBoundingClientRect();
			const current = Math.max(left - x, x - right, 0);
			if (current < distance) {
				distance = current;
				index = i;
			}
		});
		return index;
	};

	let pointerType = '';
	const handlePointerdown = (e: PointerEvent) => {
		pointerType = e.pointerType;
	};

	// 鼠标按下时直接定位，不经过浏览器按透明文字的位置放光标；触屏留给浏览器（长按菜单），点按后在 click 里定位
	const handleMousedown = (e: MouseEvent) => {
		if (pointerType !== 'mouse' || e.button !== 0 || e.shiftKey || props.disabled) return;
		e.preventDefault();
		input.value!.focus({ preventScroll: true });
		select(getRange(getIndexByX(e.clientX)));
	};
	const handleClick = (e: MouseEvent) => {
		// 读屏、代码触发的 click 没有坐标
		if (!selection.value || !e.detail || e.shiftKey) return;
		select(getRange(getIndexByX(e.clientX)));
	};

	let focusValue = '';
	let focusTimer: ReturnType<typeof setTimeout> | undefined;
	const stop = () => {
		clearTimeout(focusTimer);
		document.removeEventListener('selectionchange', handleSelectionchange);
	};

	const handleFocus = (e: FocusEvent) => {
		focusValue = currentValue.value;
		stop();
		select(getRange(currentValue.value.length));
		// Tab 聚焦时浏览器随后会全选：放回末尾后再开始跟随选区
		focusTimer = setTimeout(() => {
			selection.value && !composing && select(selection.value);
			document.addEventListener('selectionchange', handleSelectionchange);
		}, 0);
		emit('focus', e, currentValue.value);
	};

	const handleBlur = (e: FocusEvent) => {
		stop();
		composing = undefined;
		before = undefined;
		selection.value = null;
		restore();
		emit('blur', e, currentValue.value, focusValue);
		formItem.blur?.(currentValue.value);
	};

	onBeforeUnmount(stop);

	const listeners = {
		onBeforeinput: handleBeforeinput,
		onInput: handleInput,
		onCompositionstart: handleCompositionstart,
		onCompositionend: handleCompositionend,
		onPaste: handlePaste,
		onKeydown: handleKeydown,
		onKeypress: (e: KeyboardEvent) => emit('keypress', e),
		onKeyup: handleKeyup,
		onPointerdown: handlePointerdown,
		onMousedown: handleMousedown,
		onClick: handleClick,
		onFocus: handleFocus,
		onBlur: handleBlur
	};

	const handleAnimationend = (e: AnimationEvent) => {
		// 格子里的动画会冒泡上来
		if (e.target === e.currentTarget) isShaking.value = false;
	};

	const renderCell = (index: number) => {
		const char = currentValue.value[index];
		const range = selection.value;
		const isEmpty = char === undefined;
		const isCaret = !!range && range.start === range.end && range.start === index;
		const isActive = isCaret || (!!range && index >= range.start && index < range.end);
		const entry = entries.value[index];
		const placeholder = props.placeholder && (props.placeholder.length === 1 ? props.placeholder : props.placeholder[index]);

		return (
			<span key={index} class={['vc-input-code__cell', { 'is-active': isActive, 'is-filled': !isEmpty }]}>
				{
					!isEmpty && (
						<span
							key={entry?.id || 'char'}
							class={['vc-input-code__char', { 'is-enter': entry }]}
							style={entry?.delay ? { animationDelay: `${entry.delay}ms` } : undefined}
						>
							{ props.type === 'password' ? (<i class="vc-input-code__dot" />) : char }
						</span>
					)
				}
				{ isEmpty && !isCaret && placeholder && (<span class="vc-input-code__placeholder">{ placeholder }</span>) }
				{ isCaret && !props.readonly && (<i class="vc-input-code__caret" />) }
			</span>
		);
	};

	const renderSeparator = (index: number) => {
		if (!slots.separator || index >= props.maxlength - 1) return null;
		const content = slots.separator({ index });
		return hasContent(content) && (<span key={`separator-${index}`} class="vc-input-code__separator">{ content }</span>);
	};

	return () => (
		<div
			ref={root}
			id={props.id}
			class={[
				name,
				`is-${props.size}`,
				`is-${props.theme}`,
				{
					'is-focus': selection.value,
					'is-error': isError.value,
					'is-shake': isShaking.value,
					'is-disabled': props.disabled,
					'is-readonly': props.readonly
				},
				it.value.class
			]}
			style={it.value.style}
			onAnimationend={handleAnimationend}
		>
			<div class="vc-input-code__cells" aria-hidden="true">
				{ Array.from({ length: props.maxlength }, (_, index) => [renderCell(index), renderSeparator(index)]) }
			</div>
			<input
				ref={input}
				{...mergeProps(
					{
						class: 'vc-input-code__input',
						autocomplete: 'one-time-code',
						autocapitalize: 'off',
						autocorrect: 'off',
						spellcheck: false,
						inputmode: inputmode.value
					},
					it.value.attrs!,
					it.value.listeners!,
					listeners
				)}
				type={props.type}
				id={props.inputId}
				disabled={props.disabled}
				readonly={props.readonly}
				aria-invalid={isError.value || undefined}
				value={composing ? input.value?.value : currentValue.value}
			/>
		</div>
	);
};
