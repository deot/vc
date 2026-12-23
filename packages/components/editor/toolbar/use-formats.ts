import { shallowRef, watch, onBeforeUnmount } from 'vue';
import type { ShallowRef } from 'vue';
import type { EditorHandle } from '../provider/types';
import type { FormatValue } from './utils';

export type Formats = Record<string, any>;

const isSame = (a: Formats, b: Formats) => {
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every(key => String(a[key]) === String(b[key]));
};

/**
 * 当前选区的格式与应用格式；供工具栏和 toolbar 插槽使用
 * @param handle 编辑器
 * @param isDisabled 是否禁用
 * @returns ~
 */
export const useFormats = (handle: ShallowRef<EditorHandle | undefined>, isDisabled: () => boolean) => {
	const formats = shallowRef<Formats>({});

	// 失焦时保留最后一次的格式，避免工具栏状态闪烁
	const refresh = () => {
		const editor = handle.value;
		if (!editor?.getSelection()) return;
		const next = editor.getFormats();
		isSame(next, formats.value) || (formats.value = next);
	};

	let offs: Array<() => void> = [];
	const unbind = () => {
		offs.forEach(off => off());
		offs = [];
	};
	watch(handle, (editor) => {
		unbind();
		formats.value = {};
		if (!editor) return;
		offs = [editor.on('change', refresh), editor.on('selection', refresh)];
	}, { immediate: true, flush: 'sync' });
	onBeforeUnmount(unbind);

	/**
	 * 应用格式
	 * - 按钮（toggle 为 true）：与当前取值相同则清除，否则设置
	 * - 选择项：false 表示清除
	 * @param name 格式名
	 * @param value 取值；按钮不带取值时为开关
	 * @param toggle 是否按按钮切换
	 */
	const format = (name: string, value?: FormatValue, toggle = false) => {
		const editor = handle.value;
		if (!editor || isDisabled()) return;
		editor.focus();

		if (name === 'clean') {
			editor.clearFormat();
			refresh();
			return;
		}

		const { [name]: current, direction, align } = editor.getFormats();
		if (name === 'indent') {
			const step = (value === '+1' ? 1 : -1) * (direction === 'rtl' ? -1 : 1);
			editor.format('indent', step > 0 ? '+1' : '-1');
		} else {
			let next: any = value ?? true;
			if (toggle) {
				// 不带取值的按钮是开关：如代码块当前取值为语言名（plain），也应清除
				next = (value === undefined ? current : String(current) === String(next)) ? false : next;
			}
			// 从左到右切到从右到左时一并右对齐，反向时取消
			if (name === 'direction') {
				if (next === 'rtl' && !align) {
					editor.format('align', 'right');
				} else if (!next && align === 'right') {
					editor.format('align', false);
				}
			}
			editor.format(name, next);
		}
		refresh();
	};

	/**
	 * 按钮是否处于激活状态
	 * @param name 格式名
	 * @param value 按钮取值
	 * @returns ~
	 */
	const isActive = (name: string, value?: FormatValue) => {
		const current = formats.value[name];
		return value === undefined ? !!current : String(current) === String(value);
	};

	return {
		formats,
		refresh,
		format,
		isActive
	};
};
