import { findLast } from 'lodash-es';
import { EDITABLE_SELECTOR } from '@deot/vc-shared';
import { getAreaNode, getPopup, getTrigger } from '../popover/utils';

export const FOCUSABLE_SELECTOR = [
	EDITABLE_SELECTOR, 'button', 'a[href]', 'iframe', 'summary', 'audio[controls]', 'video[controls]', '[tabindex]'
].join(', ');

const isFocusable = (node: HTMLElement) => {
	return node.tabIndex >= 0
		&& !node.matches(':disabled')
		&& !node.closest('[inert]')
		&& node.getClientRects().length > 0
		&& getComputedStyle(node).visibility !== 'hidden';
};

// 同名的单选框只有一个能用 Tab 到达：当前聚焦的，其次是选中的；都没有时不排除
const isSkippedRadio = (node: HTMLElement, nodes: HTMLElement[]) => {
	const { type, name, form } = node as HTMLInputElement;
	if (type !== 'radio' || !name) return false;
	const group = (nodes as HTMLInputElement[]).filter(it => it.type === 'radio' && it.name === name && it.form === form);
	const current = group.find(it => it === document.activeElement) || group.find(it => it.checked && isFocusable(it));
	return !!current && current !== node;
};

/**
 * 区域内（含自身）能用 Tab 到达的第一个节点，按文档顺序；找到即停，不逐个判断是否可见
 * @param area 区域节点
 * @param isBackward 从后往前找
 * @param filter 只在符合的节点中找
 * @returns 节点，没有时为 undefined
 */
export const findFocusable = (area: Element, isBackward = false, filter?: (node: HTMLElement) => boolean) => {
	const nodes = [area as HTMLElement, ...area.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
	const isMatched = (it: HTMLElement) => (!filter || filter(it)) && isFocusable(it) && !isSkippedRadio(it, nodes);
	return isBackward ? findLast(nodes, isMatched) : nodes.find(isMatched);
};

/**
 * 记录当前焦点，返回恢复函数
 * 原焦点已移除时，若它在弹层内则回到该弹层的触发节点，否则执行 fallback
 * @param fallback 原焦点不可用时的回退
 * @returns 恢复焦点的函数
 */
export const saveFocus = (fallback?: () => void) => {
	const element = document.activeElement as HTMLElement | null;
	const popup = getPopup(element);
	const trigger = popup && getTrigger(popup);
	return () => {
		const target = element?.isConnected ? element : trigger?.isConnected ? findFocusable(trigger) : undefined;
		target ? target.focus({ preventScroll: true }) : fallback?.();
	};
};

/**
 * 能不能由组件移动焦点：焦点在区域内（含从中打开的弹层），或已丢失（原来的节点被移除）；已在别处时不抢
 * @param area 不传时只看是否已丢失
 * @returns ~
 */
export const canMoveFocus = (area?: Element | null) => {
	const active = document.activeElement;
	return !active || active === document.body || (!!area && !!getAreaNode(active, area));
};

/**
 * 在一组节点中按上下键、Home、End 移动焦点，首尾相接
 * @param items ~
 * @param key 按键
 * @returns 是否已处理；焦点不在其中时不处理
 */
export const moveFocus = (items: HTMLElement[], key: string) => {
	const index = items.indexOf(document.activeElement as HTMLElement);
	const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: -1 }[key];
	if (index === -1 || next === void 0) return false;
	items[(next + items.length) % items.length].focus();
	return true;
};

/**
 * 从 node 沿 Tab 的方向，在区域内找下一个
 * @param area 区域节点
 * @param node 起点；isTrigger 时起点为子弹层的触发节点，子弹层视为紧跟在它后面
 * @param isBackward Shift + Tab
 * @param isTrigger ~
 * @returns 下一个节点，没有时为 undefined
 */
export const findAdjacent = (area: Element, node: Node, isBackward: boolean, isTrigger = false) => {
	const compare = (it: Node) => node.compareDocumentPosition(it);
	return findFocusable(area, isBackward, isBackward
		? it => !!(compare(it) & Node.DOCUMENT_POSITION_PRECEDING) || (isTrigger && node.contains(it))
		: it => !!(compare(it) & Node.DOCUMENT_POSITION_FOLLOWING) && !(isTrigger && node.contains(it)));
};

/**
 * 让 Tab 只在 areas 内循环，由 keydown 调用
 * 	- 同一区域内的移动交给浏览器，只在走到边缘时处理
 * 	- 从 areas 内打开的弹层（挂 body，可多层）视为紧跟在触发节点后面：先走完弹层，再到触发节点之后的节点
 * 	- 焦点在更晚挂到页面上的其他弹层（如第三方组件的）内时不处理
 * @param e Tab 键事件
 * @param areas 依次经过的区域，至少一个；都没有可聚焦的节点时聚焦第一个区域
 * @returns 是否已处理
 */
export const trapFocus = (e: KeyboardEvent, areas: HTMLElement[]) => {
	const isBackward = e.shiftKey;
	const active = (document.activeElement || document.body) as HTMLElement;
	const focus = (target: HTMLElement) => {
		target.focus({ preventScroll: true });
		return true;
	};
	// 从 start 起沿 Tab 的方向绕一圈，到第一个有可聚焦节点的区域
	const wrap = (start: number) => {
		const count = areas.length;
		for (let i = 0; i < count; i++) {
			const target = findFocusable(areas[(start + (isBackward ? count - i : i)) % count], isBackward);
			if (target) return focus(target);
		}
		return focus(areas[0]);
	};
	const index = areas.findIndex(area => getAreaNode(active, area));

	if (index === -1) {
		const isLater = active !== document.body
			&& !!(areas[0].compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING);
		return !isLater && wrap(isBackward ? areas.length - 1 : 0);
	}

	// 由内到外：焦点所在的弹层 → 它的触发节点所在的弹层 → 区域
	let node: Element | undefined = active;
	while (node) {
		const isTrigger = node !== active;
		const popup = areas[index].contains(node) ? undefined : getPopup(node);
		const next = findAdjacent(popup || areas[index], node, isBackward, isTrigger);
		if (next) return isTrigger && focus(next);
		node = popup && getTrigger(popup);
	}

	// 可编辑区域（如富文本）可能用 Tab 缩进：不抢，离开后的下一次 Tab 再回到区域内
	if (active.isContentEditable) return false;

	// 走到边缘：到下一个区域，最后回到开头
	return wrap(index + (isBackward ? areas.length - 1 : 1));
};
