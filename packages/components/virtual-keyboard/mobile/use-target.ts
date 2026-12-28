import { onBeforeUnmount, onMounted } from 'vue';
import type { Ref } from 'vue';
import { BACKSPACE } from './use-keys';

type Target = HTMLInputElement | HTMLTextAreaElement;

const TEXT_TYPE = /^(text|tel|search|url|email|password|number)$/;

const isTypable = (el: unknown): el is Target => {
	if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
	return el instanceof HTMLInputElement && TEXT_TYPE.test(el.type) && !el.readOnly && !el.disabled;
};

// 光标前一个字符的长度：emoji 等由两个编码单元组成的字符整个删除
const getPreviousLength = (value: string, index: number) => (/[\uD800-\uDBFF][\uDC00-\uDFFF]$/.test(value.slice(0, index)) ? 2 : 1);

/**
 * 像用户输入一样改动输入框：在光标处插入或删除，并派发 input 事件，之后走输入框自己的逻辑（v-model、格式化、校验）
 * @param el 输入框
 * @param key 输入的内容，Backspace 为删除
 */
const type = (el: Target, key: string) => {
	const isDelete = key === BACKSPACE;
	const { value, maxLength } = el;
	const { selectionStart, selectionEnd } = el;

	// type 为 number、email 的输入框读不到光标，也不能用 setRangeText：由浏览器在光标处编辑（自带 input 事件与长度限制）
	if (selectionStart === null || selectionEnd === null) {
		document.execCommand(isDelete ? 'delete' : 'insertText', false, key);
		return;
	}

	let start = selectionStart;
	let text = '';
	if (isDelete) {
		if (start === selectionEnd) {
			if (!start) return;
			start -= getPreviousLength(value, start);
		}
	} else {
		// setRangeText 不受 maxlength 限制
		const rest = maxLength < 0 ? Infinity : maxLength - (value.length - (selectionEnd - start));
		text = key.slice(0, Math.max(0, rest));
		if (!text) return;
	}

	el.setRangeText(text, start, selectionEnd, 'end');
	el.dispatchEvent(new InputEvent('input', {
		bubbles: true,
		data: isDelete ? null : text,
		inputType: isDelete ? 'deleteContentBackward' : 'insertText'
	}));
};

interface TargetOptions {
	// 默认插槽的包裹元素；没有插槽时为空
	root: Ref<HTMLElement | undefined>;
	// 聚焦到插槽内的输入框（含从一个切换到另一个）
	open: (el: HTMLElement) => void;
	// 焦点离开插槽内的输入框
	close: () => void;
}

/**
 * 键盘作为插槽内输入框的输入法
 * 	- 输入框设 inputmode="none"：聚焦时系统键盘不弹出，光标、选区照常
 * 	- 聚焦时弹出，失焦时收起；在插槽内切换时不收起
 * @param options ~
 * @returns ~
 */
export const useTarget = (options: TargetOptions) => {
	const { root, open, close } = options;
	// 设置前的 inputmode，卸载时还原
	const originals = new Map<Element, string | null>();
	let current: Target | undefined;

	const mute = (el: Element) => {
		const value = el.getAttribute('inputmode');
		if (value === 'none') return;
		originals.set(el, value);
		el.setAttribute('inputmode', 'none');
	};

	const getTargets = () => [...(root.value?.querySelectorAll('input, textarea') || [])].filter(isTypable);

	// 系统键盘弹不弹在聚焦时决定：挂载时设一遍，按下时补上之后才出现的、被重新渲染覆盖的
	const refresh = () => getTargets().forEach(mute);

	const handleFocusin = (e: FocusEvent) => {
		if (!isTypable(e.target)) return;
		current = e.target;
		mute(current);
		open(current);
	};

	const handleFocusout = (e: FocusEvent) => {
		if (e.target !== current) return;
		const next = e.relatedTarget as Node | null;
		if (isTypable(next) && root.value?.contains(next)) return;
		current = undefined;
		close();
	};

	onMounted(refresh);
	onBeforeUnmount(() => {
		originals.forEach((value, el) => {
			value === null ? el.removeAttribute('inputmode') : el.setAttribute('inputmode', value);
		});
		originals.clear();
		current = undefined;
	});

	return {
		getValue: () => current?.value ?? '',
		press: (key: string) => {
			// 弹出后可能变为只读、禁用
			current && isTypable(current) && type(current, key);
		},
		// 失焦后随之收起
		blur: () => current?.blur(),
		// 由 visible 打开时没有焦点：聚焦第一个输入框
		focus: () => !current && getTargets()[0]?.focus({ preventScroll: true }),
		listeners: {
			onPointerdownCapture: refresh,
			onFocusin: handleFocusin,
			onFocusout: handleFocusout
		}
	};
};
