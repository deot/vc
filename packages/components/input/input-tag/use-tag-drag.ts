import { watch } from 'vue';
import type { Ref } from 'vue';
import { clamp } from 'lodash-es';
import { createGhost, createIndicator, isInteractive, toRootOffset, useDragDrop } from '../../_internal/drag';
import type { DragDropState } from '../../_internal/drag';
import { getDropPosition } from './utils';

interface Options {
	// 标签所在的元素（position: relative），标签是它的直接子节点
	getRoot: () => HTMLElement | undefined;
	values: Ref<any[]>;
	isEnabled: Ref<boolean>;
	// 移到第 to 个之前（移动前的下标）
	move: (from: number, to: number) => void;
}

interface Source {
	el: HTMLElement;
	index: number;
}

interface Session {
	root: HTMLElement;
	ghost: HTMLElement;
	indicator: HTMLElement;
	// 被拖标签在按下时的位置
	rect: DOMRect;
	// 插到第几个之前；顺序不变时为 null
	drop: number | null;
}

type DragState = DragDropState<Source, Session>;

// 拖拽中挂在标签所在的元素与被拖的标签上
const DRAGGING_CLASS = 'is-dragging';

// 显示的标签，下标与 values 对应；不含折叠标签（+N）与测量层
const getTags = (root: HTMLElement) => {
	return Array.from(root.children).filter((el) => {
		return el.classList.contains('vc-tag') && !el.classList.contains('vc-tags__collapse');
	}) as HTMLElement[];
};

/**
 * 标签的拖拽排序，按下到结束的生命周期见 useDragDrop
 * 	- 竖向插入线标出落点，跟随块随指针移动，都不超出标签区；
 * 	- 有折叠时只在显示的标签之间移动，被折叠的顺序不变；
 * 	- 拖拽中值变化、不可编辑时取消。
 * @param options ~
 * @returns 同 useDragDrop
 */
export const useTagDrag = (options: Options) => {
	const { getRoot, values, isEnabled, move } = options;

	const resolve = (target: HTMLElement) => {
		const root = getRoot();
		if (!root || !isEnabled.value) return null;
		const tags = getTags(root);
		const index = tags.findIndex(el => el.contains(target));
		if (index < 0 || tags.length < 2 || isInteractive(target, tags[index])) return null;
		return { source: { el: tags[index], index }, byHandle: false };
	};

	const updateGhost = (state: DragState, { root, ghost, rect }: Session, offset = toRootOffset(root)) => {
		const { clientWidth, clientHeight } = root;
		const left = rect.left + state.clientX - state.startX - offset.left;
		const top = rect.top + state.clientY - state.startY - offset.top;
		ghost.style.left = `${clamp(left, 0, Math.max(clientWidth - rect.width, 0))}px`;
		ghost.style.top = `${clamp(top, 0, Math.max(clientHeight - rect.height, 0))}px`;
	};

	const activate = (state: DragState) => {
		const root = getRoot();
		const { el } = state.source;
		// 按下之后可能已重新渲染
		if (!root || !el.isConnected) return null;
		const rect = el.getBoundingClientRect();
		const { borderRadius } = getComputedStyle(el);
		const { ghost, clone } = createGhost(root, el, '', 'vc-input-tag__drag-ghost');
		clone.style.margin = '0';
		Object.assign(ghost.style, { width: `${rect.width}px`, borderRadius });
		const indicator = createIndicator(root, 'vc-input-tag__drop-indicator');
		const session: Session = { root, ghost, indicator, rect, drop: null };
		root.classList.add(DRAGGING_CLASS);
		el.classList.add(DRAGGING_CLASS);
		// 立即定位，避免跟随块在下一帧之前出现在默认位置
		updateGhost(state, session);
		return session;
	};

	const update = (state: DragState, session: Session) => {
		const { root, indicator } = session;
		const { index } = state.source;
		// 先读完位置再写样式
		const offset = toRootOffset(root);
		const { clientWidth } = root;
		const rects = getTags(root).map(el => el.getBoundingClientRect());
		const position = getDropPosition(rects, state.clientX, state.clientY);
		updateGhost(state, session, offset);

		if (!position || position.index === index || position.index === index + 1) {
			session.drop = null;
			indicator.style.display = 'none';
			return;
		}
		session.drop = position.index;

		// 插入线贴着的标签，画在它与同一行相邻标签的正中；没有相邻标签时贴边
		const { isAfter } = position;
		const target = isAfter ? position.index - 1 : position.index;
		const rect = rects[target];
		const sibling = rects[isAfter ? target - 1 : target + 1];
		const isSameRow = !!sibling && sibling.top < rect.bottom && sibling.bottom > rect.top;
		const gap = !isSameRow ? 0 : isAfter ? rect.left - sibling.right : sibling.left - rect.right;
		const x = isAfter ? rect.right + gap / 2 : rect.left - gap / 2;
		Object.assign(indicator.style, {
			display: '',
			left: `${clamp(x - offset.left, 1, clientWidth - 1)}px`,
			top: `${rect.top - offset.top}px`,
			height: `${rect.bottom - rect.top}px`
		});
	};

	const finish = (state: DragState, { root, ghost, indicator, drop }: Session, commit: boolean) => {
		ghost.remove();
		indicator.remove();
		state.source.el.classList.remove(DRAGGING_CLASS);
		root.classList.remove(DRAGGING_CLASS);
		commit && drop !== null && move(state.source.index, drop);
	};

	const drag = useDragDrop<Source, Session>({ resolve, activate, start: () => {}, update, finish });

	watch([values, isEnabled], drag.cancel);

	return drag;
};
