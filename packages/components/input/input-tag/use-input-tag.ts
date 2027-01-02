import { computed, inject, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import type { Props } from './input-tag-props';
import type { TagsItem } from '../../_internal/tags';
import { createSplitter, toCurrentValue, toModelValue } from '../../select/utils';
import { useNativeEmitter } from '../hooks/use-native-emitter';
import { useTagDrag } from './use-tag-drag';
import { defineEvents } from '../../_internal/events';

export type Slots = SlotsType<{
	prepend?: () => any;
	append?: () => any;
}>;

interface Events {
	'update:modelValue': [value: any];
	'change': [value: any];
	// 实际添加的值，粘贴多个时只触发一次
	'add': [payload: { values: string[] }];
	'remove': [payload: { value: any; index: number }];
	// 输入框里的文字
	'input': [value: string];
	'focus': [e: FocusEvent];
	'blur': [e: FocusEvent];
	'clear': [];
}

export const emits = defineEvents<Events>({
	'update:modelValue': null,
	'change': null,
	'add': null,
	'remove': null,
	'input': null,
	'focus': null,
	'blur': null,
	'clear': null
});

// 粘贴时另按换行拆分
const LINE_BREAKS = ['\r\n', '\r', '\n'];

const isPromise = <T>(v: T | Promise<T>): v is Promise<T> => typeof (v as any)?.then === 'function';

/**
 * InputTag / MInputTag 共用：值、输入框文字、添加与删除、键盘、粘贴、焦点、拖拽排序
 * @param props ~
 * @param context ~
 * @param options ~
 * @param options.mobile 移动端（MInputTag）
 * @returns ~
 */
export const useInputTag = (
	props: Props,
	context: SetupContext<typeof emits, Slots>,
	options: { mobile?: boolean } = {}
) => {
	const { emit, expose } = context;
	const formItem = inject<any>('vc-form-item', {});

	// 输入框（Input）
	const input = ref<any>();
	const { focus } = useNativeEmitter(input, expose);
	// 标签所在的元素或组件
	const content = ref<any>();

	// 只整体替换
	const values = shallowRef<any[]>([]);
	const text = ref('');
	const isFocus = ref(false);
	let isUnmounted = false;

	const isEditable = computed(() => !props.disabled && !props.readonly);
	const isFull = computed(() => props.max > 0 && values.value.length >= props.max);

	const items = computed(() => {
		const keys = new Set<any>();
		return values.value.map((value, index): TagsItem => {
			// 外部传入的值可能重复
			const key = keys.has(value) ? `${value}_${index}` : value;
			keys.add(key);
			return { key, value, label: String(value), index };
		});
	});

	const splitters = computed(() => {
		const list = ([] as string[]).concat(props.splitter);
		Array.isArray(props.modelValue) || list.push(props.separator);
		return { input: createSplitter(list), paste: createSplitter([...list, ...LINE_BREAKS])! };
	});

	const setText = (v: string) => {
		if (v === text.value) return;
		text.value = v;
		emit('input', v);
	};

	const sync = (v: any[]) => {
		values.value = v;
		const modelValue = toModelValue(v, {
			modelValue: props.modelValue,
			max: 0,
			numeric: false,
			separator: props.separator,
			nullValue: props.nullValue
		});
		emit('update:modelValue', modelValue);
		emit('change', modelValue);

		props.allowDispatch && formItem.change?.(v);
	};

	/**
	 * 逐项执行 beforeAdd，都是同步结果时同步完成
	 * @param list 要添加的文字
	 * @returns 通过的值，与是否有没通过的
	 */
	const check = (list: string[]) => {
		const added: string[] = [];
		const keys = new Set(values.value.map(String));
		let isRejected = false;
		const accept = (value: string, result: unknown) => {
			if (result === false) {
				isRejected = true;
				return;
			}
			// 改写后为空时没有可添加的
			const v = typeof result === 'string' ? result.trim() : value;
			if (!v || keys.has(v)) return;
			keys.add(v);
			added.push(v);
		};
		const step = (start: number): void | Promise<void> => {
			for (let i = start; i < list.length; i++) {
				if (isUnmounted) return;
				if (props.max > 0 && values.value.length + added.length >= props.max) return;
				const value = list[i];
				const result = props.beforeAdd?.({ value, values: [...values.value, ...added] });
				if (isPromise(result)) {
					return result
						.then(v => accept(value, v), () => accept(value, false))
						.then(() => step(i + 1));
				}
				accept(value, result);
			}
		};
		const getResult = () => ({ added, isRejected });
		const promise = step(0);
		return promise ? promise.then(getResult) : getResult();
	};

	// 原生的 maxlength 会让拆分符也输不进去，这里只限制单个标签的长度
	const getFit = (v: string) => (props.maxlength ? v.slice(0, props.maxlength) : v);

	// 异步的 beforeAdd 未完成时，之后的添加排在它后面，保证顺序与去重
	let pending: Promise<void> | undefined;

	/**
	 * 添加一批文字；只有一个且没通过时，把它放回输入框，便于修改
	 * 	- 需要等待时先清空，之后输入的文字不会和它拼在一起；期间有新输入则不放回
	 * @param segments 要添加的文字
	 * @param tail 之后留在输入框里的文字
	 */
	const add = (segments: string[], tail = '') => {
		const list = segments.map(i => getFit(i.trim()).trim()).filter(Boolean);
		if (!list.length) {
			setText(tail);
			return;
		}

		const finish = ({ added, isRejected }: { added: string[]; isRejected: boolean }, isWaiting: boolean) => {
			// 等待期间可能已卸载、禁用，或值已由外部改变
			if (isUnmounted || !isEditable.value) return;
			const isReturned = isRejected && list.length === 1;
			if (!isWaiting) {
				setText(isReturned ? list[0] + tail : tail);
			} else if (isReturned && text.value === tail && (isFocus.value || props.addOnBlur)) {
				setText(list[0] + tail);
			}
			const keys = new Set(values.value.map(String));
			const rest = props.max > 0 ? Math.max(props.max - values.value.length, 0) : Infinity;
			const next = added.filter(i => !keys.has(i)).slice(0, rest);
			if (!next.length) return;
			sync([...values.value, ...next]);
			emit('add', { values: next });
		};

		const run = () => check(list);
		const result = pending ? pending.then(run, run) : run();
		// 同步的结果立即添加：失焦时 change 先于 blur
		if (!isPromise(result)) {
			finish(result, false);
			return;
		}
		const current: Promise<void> = result
			.then(v => finish(v, true))
			.finally(() => {
				pending === current && (pending = void 0);
			});
		pending = current;
		setText(tail);
	};

	const remove = (index: number) => {
		if (!isEditable.value || index < 0 || index >= values.value.length) return;
		const value = values.value[index];
		sync(values.value.filter((_, i) => i !== index));
		emit('remove', { value, index });
	};

	const handleRemove = (item: TagsItem) => remove(item.index);

	const move = (from: number, to: number) => {
		const next = values.value.slice();
		const [value] = next.splice(from, 1);
		next.splice(to > from ? to - 1 : to, 0, value);
		sync(next);
	};

	const isDraggable = computed(() => props.draggable && isEditable.value);
	const drag = useTagDrag({
		getRoot: () => content.value?.$el || content.value,
		values,
		isEnabled: isDraggable,
		move
	});

	const handleClear = () => {
		setText('');
		sync([]);
		emit('clear');
		focus({ preventScroll: true });
	};

	const handleInput = (v: string) => {
		const segments = splitters.value.input ? v.split(splitters.value.input) : [v];
		const tail = getFit(segments.pop()!);
		segments.length ? add(segments, tail) : setText(tail);
	};

	// 原生输入框会去掉粘贴内容里的换行，需在写入之前处理
	const handlePaste = (e: ClipboardEvent, pasted: string) => {
		if (!isEditable.value || isFull.value || !splitters.value.paste.test(pasted)) return;
		e.preventDefault();
		const { value, selectionStart, selectionEnd } = e.target as HTMLInputElement;
		const start = selectionStart ?? value.length;
		const end = selectionEnd ?? value.length;
		add(`${value.slice(0, start)}${pasted}${value.slice(end)}`.split(splitters.value.paste));
	};

	const handleKeydown = (e: KeyboardEvent) => {
		// 输入法组合期间的按键由输入法处理；Safari 在组合结束后才派发，只能靠 229 识别
		if (!isEditable.value || e.isComposing || e.keyCode === 229) return;
		if (e.key === 'Enter') {
			if (!text.value.trim()) return;
			// 不触发原生表单的提交
			e.preventDefault();
			add([text.value]);
			return;
		}
		// 输入为空时退格：移除最后一个；长按删除文字时不连带移除
		if (e.key === 'Backspace' && !e.repeat && !text.value) {
			remove(values.value.length - 1);
		}
	};

	const handleFocus = (e: FocusEvent) => {
		isFocus.value = true;
		emit('focus', e);
	};

	const handleBlur = (e: FocusEvent) => {
		isFocus.value = false;
		if (isEditable.value && text.value) {
			props.addOnBlur ? add([text.value]) : setText('');
		}
		emit('blur', e);
		props.allowDispatch && formItem.blur?.(values.value);
	};

	// 点空白处、标签、关闭图标时焦点留在（或移到）输入框，不触发失焦添加
	const handleMousedown = (e: MouseEvent) => {
		drag.handleMousedown(e);
		const target = e.target as HTMLElement;
		if (props.disabled || e.button !== 0 || target.tagName === 'INPUT') return;
		e.preventDefault();
		// 移动端聚焦会弹出键盘：只是删除标签时不聚焦
		if (options.mobile && target.closest('.vc-tag__close')) return;
		focus({ preventScroll: true });
	};

	watch(
		() => props.modelValue,
		(v) => {
			const next = toCurrentValue(v, { numeric: false, separator: props.separator });
			const current = values.value;
			if (next.length === current.length && next.every((it, i) => it === current[i])) return;
			// 复制一份，不受外部原地修改影响
			values.value = [...next];
		},
		{ immediate: true }
	);

	// 选满后输入框为只读，留在里面的文字无法再修改
	watch(isFull, v => v && setText(''));

	onBeforeUnmount(() => {
		isUnmounted = true;
	});

	// 外层的 Input / MInput
	const wrapperBinds = computed(() => {
		return {
			id: props.id,
			class: { 'is-focus': isFocus.value },
			disabled: props.disabled,
			clearable: props.clearable && isEditable.value,
			prepend: props.prepend,
			append: props.append,
			afloat: props.afloat,
			// 只用于判断是否有值（清除图标）
			modelValue: values.value,
			controlled: true,
			allowDispatch: false,
			onClear: handleClear
		};
	});

	// 标签之后的输入框
	const inputBinds = computed(() => {
		return {
			ref: input,
			styleless: true,
			inputId: props.inputId,
			disabled: props.disabled,
			readonly: !isEditable.value || isFull.value,
			placeholder: values.value.length ? void 0 : props.placeholder,
			modelValue: text.value,
			// 拆分后的文字与输入的不同，以 text 为准
			controlled: true,
			allowDispatch: false,
			onInput: handleInput,
			onPaste: handlePaste,
			onKeydown: handleKeydown,
			onFocus: handleFocus,
			onBlur: handleBlur
		};
	});

	// 标签所在的元素
	const contentBinds = computed(() => {
		return {
			ref: content,
			class: ['vc-input-tag__content', { 'is-editable': isEditable.value, 'is-draggable': isDraggable.value }],
			onMousedown: handleMousedown,
			onTouchstartPassive: drag.handleTouchstart
		};
	});

	return {
		values,
		items,
		isEditable,
		wrapperBinds,
		contentBinds,
		inputBinds,
		handleRemove
	};
};
