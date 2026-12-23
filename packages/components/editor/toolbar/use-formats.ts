import { shallowRef, watch } from 'vue';
import type { ShallowRef } from 'vue';
import { isEqual } from 'lodash-es';
import type { EditorHandle } from '../provider/types';
import { listen } from '../utils';
import { isFormatActive } from './utils';
import type { Formats, FormatValue } from './utils';

/**
 * 当前选区的格式与应用格式；供工具栏和 toolbar 插槽使用
 * @param handle 编辑器
 * @param isDisabled 是否禁用
 * @returns ~
 */
export const useFormats = (handle: ShallowRef<EditorHandle | undefined>, isDisabled: () => boolean) => {
	const formats = shallowRef<Formats>({});

	let latest = 0;
	// 失焦时保留最后一次的格式，避免工具栏状态闪烁
	const refresh = () => {
		const id = ++latest;
		const editor = handle.value;
		// 读取选区可能同步引出一次选区变化（Quill 在内容变化后如此），那时已在内层读过格式。
		// 不能为了省去它而延后读取：Quill 靠这次读取记下撤销时恢复的光标
		if (!editor?.getSelection() || id !== latest) return;
		const next = editor.getFormats();
		isEqual(next, formats.value) || (formats.value = next);
	};

	watch(handle, (editor, _, onCleanup) => {
		formats.value = {};
		editor && onCleanup(listen(editor, refresh));
	}, { immediate: true, flush: 'sync' });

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

		const current = editor.getFormats();
		const { direction, align } = current;
		if (name === 'indent') {
			const step = (value === '+1' ? 1 : -1) * (direction === 'rtl' ? -1 : 1);
			editor.format('indent', step > 0 ? '+1' : '-1');
		} else {
			const next = toggle && isFormatActive(current, name, value) ? false : (value ?? true);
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

	return {
		formats,
		refresh,
		format
	};
};
