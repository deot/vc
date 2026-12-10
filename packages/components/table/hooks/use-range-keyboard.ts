import { onBeforeUnmount, ref, watch } from 'vue';
import type { Ref } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import { cloneDeep } from 'lodash-es';
import { useKeyboard } from '@deot/vc-hooks';
import type { Store } from '../store';
import { toHTML, toText } from '../store/modules/range';
import type { TableCellPosition, TableRangeCopyPayload } from '../types';

type Options = {
	store: Store;
	emit: (event: any, ...args: any[]) => void;
	tableWrapper: Ref<Nullable<HTMLElement>>;
	scrollToCell: (position: TableCellPosition) => void;
};

// 方向键：[行方向, 列方向]
const ARROWS: Record<string, [number, number]> = {
	ArrowUp: [-1, 0],
	ArrowDown: [1, 0],
	ArrowLeft: [0, -1],
	ArrowRight: [0, 1]
};

const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/**
 * 焦点或事件目标是否在可编辑元素里（单元格里的输入框等）：键盘与复制让给它
 * @param target 事件目标
 * @returns 是否可编辑
 */
const isEditable = (target: EventTarget | null) => !!(target as Element)?.closest?.(EDITABLE_SELECTOR);

/**
 * 页面上是否有原生的文字选区（含输入框里选中的文字）：有时复制让给浏览器
 * @returns 是否有
 */
const hasTextSelection = () => {
	const el = document.activeElement as HTMLInputElement | null;
	if (el && isEditable(el) && typeof el.selectionStart === 'number' && el.selectionStart !== el.selectionEnd) return true;
	const selection = document.getSelection();
	return !!selection && !selection.isCollapsed && !!selection.toString();
};

/**
 * 区域选择的键盘与复制（rangeSelectable）。鼠标最后一次按在本表内时激活，按在别处时失效；焦点在可编辑元素里时让出：
 * 	- 方向键移动并收成单格，Shift 扩展，Ctrl / Cmd 跳到边缘；Tab / Shift + Tab 横向移动，到行尾换行；
 * 	- Ctrl / Cmd + A 全选，Esc 清空；移动后把落点滚进可见范围；
 * 	- 复制：原生 copy 事件里写入 text/plain（TSV）与 text/html（表格），再发出 range-copy，业务可在监听里用
 * 	  event.clipboardData.setData 覆盖。Ctrl / Cmd + C 由这里经 execCommand('copy') 触发 copy 事件：
 * 	  没有文字选区时部分浏览器（Safari）不派发 copy；页面上有文字选区时让给浏览器
 * @param options store、emit、表格根节点与滚动到格子的方法
 */
export const useRangeKeyboard = (options: Options) => {
	const { store, emit, tableWrapper, scrollToCell } = options;
	const active = ref(false);

	// 按下的位置决定是否激活：捕获阶段，按在表内的交互元素上（阻止了冒泡）也算
	const handleMousedown = (e: MouseEvent) => {
		const root = tableWrapper.value;
		active.value = !!root && root.contains(e.target as Node);
	};

	/**
	 * 写入剪贴板并发出 range-copy：区域为空或有文字选区时不处理（交给浏览器）
	 * @param e 原生 copy 事件
	 */
	const handleCopy = (e: ClipboardEvent) => {
		const { range } = store;
		if (!active.value || !range.enabled || !range.ranges.length || !e.clipboardData || hasTextSelection()) return;
		const data = range.getData();
		e.clipboardData.setData('text/plain', toText(data));
		e.clipboardData.setData('text/html', toHTML(data));
		e.preventDefault();
		emit('range-copy', { ranges: cloneDeep(range.ranges), data, event: e } satisfies TableRangeCopyPayload);
	};

	watch(
		() => store.range.enabled,
		(enabled, _, onCleanup) => {
			if (!enabled || typeof document === 'undefined') {
				active.value = false;
				return;
			}
			document.addEventListener('mousedown', handleMousedown, true);
			document.addEventListener('copy', handleCopy);
			onCleanup(() => {
				active.value = false;
				document.removeEventListener('mousedown', handleMousedown, true);
				document.removeEventListener('copy', handleCopy);
			});
		},
		{ immediate: true }
	);
	onBeforeUnmount(() => (active.value = false));

	/**
	 * Tab：横向移动一格（收成单格），到行尾（行首）换到下一行（上一行）；已在最后（最前）一格时不处理，焦点照常移走
	 * @param direction 1：Tab；-1：Shift + Tab
	 * @returns 落点；不处理时为 null
	 */
	const moveByTab = (direction: 1 | -1) => {
		const { range } = store;
		const from = range.anchor!;
		const to = range.move(0, direction);
		if (to && to.columnIndex !== from.columnIndex) return to;
		const rowIndex = from.rowIndex + direction;
		if (rowIndex < 0 || rowIndex >= range.rowCount) return null;
		const next = { rowIndex, columnIndex: direction > 0 ? 0 : range.columnCount - 1 };
		range.select(next);
		return next;
	};

	/**
	 * 键盘处理
	 * @param e keydown
	 * @returns 已处理时为 true（阻止默认行为）
	 */
	const handleKeydown = (e: KeyboardEvent) => {
		const { range } = store;
		// 订阅随 active 异步退订：这里再判断一次。拖动中（Esc 由拖动自己处理）、可编辑元素里、Alt 组合不处理
		if (!active.value || !range.enabled || store.states.dragging || e.altKey || isEditable(e.target)) return;
		const mod = e.metaKey || e.ctrlKey;
		const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

		if (mod && key === 'a') {
			range.selectAll();
			range.commit();
			return true;
		}
		if (!range.ranges.length || !range.anchor) return;
		if (mod && key === 'c') {
			if (hasTextSelection()) return;
			// 由这里触发 copy 事件（handleCopy 写入）；不支持时交给浏览器
			return document.execCommand?.('copy') || void 0;
		}
		if (key === 'Escape') {
			range.clear();
			range.commit();
			return true;
		}

		let to: Nullable<TableCellPosition> = null;
		if (ARROWS[key]) {
			const [rowDelta, columnDelta] = ARROWS[key];
			to = range.move(rowDelta, columnDelta, { extend: e.shiftKey, jump: mod });
		} else if (key === 'Tab' && !mod) {
			to = moveByTab(e.shiftKey ? -1 : 1);
		}
		if (!to) return;
		range.commit();
		scrollToCell(to);
		return true;
	};

	useKeyboard({ enabled: () => active.value, handler: handleKeydown });
};
