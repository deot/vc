import { nextTick, ref, shallowRef, watch } from 'vue';
import type { Ref, ShallowRef } from 'vue';
import { isEqual } from 'lodash-es';
import { listen } from '../utils';
import type { EditorHandle } from '../provider/types';

type DockStyle = { left: string; width: string; bottom: string };

// 光标被工具栏挡住时，滚动页面留出的间距（px）
const REVEAL_GAP = 8;

// 停靠位置：按 visualViewport 计算（键盘弹出时可视区缩小，布局视口不变），底边距 = innerHeight - (offsetTop + height)
const getDockStyle = (): DockStyle => {
	const viewport = window.visualViewport;
	const offsetTop = viewport?.offsetTop ?? 0;
	const viewportHeight = viewport?.height ?? window.innerHeight;
	return {
		left: `${viewport?.offsetLeft ?? 0}px`,
		width: `${viewport?.width ?? window.innerWidth}px`,
		bottom: `${Math.max(0, window.innerHeight - offsetTop - viewportHeight)}px`
	};
};

/**
 * 工具栏停靠在虚拟键盘上方（toolbarPlacement: 'keyboard'）
 * - 停靠时工具栏改为 fixed 并移到弹层挂载点（见 use-editor），位置按 visualViewport 计算；位置没变时不替换 style（不引起渲染）
 * - 原位置由占位保持高度，内容不跳动；停靠与归位时节点被移动，横向滚动会被浏览器清零，移动后还原
 * - 光标被工具栏挡住时滚动页面，让光标停在工具栏上方；可视区变化、内容与选区变化时下一帧检查。
 *   用户自己滚动后不再跟随光标，否则页面会被拉回来；直到再次输入或移动光标
 * @param options ~
 * @param options.active 是否停靠
 * @param options.holder 工具栏的占位容器（停靠时保持原高度）
 * @param options.editor 编辑器
 * @param options.getToolbar 工具栏节点
 * @returns 占位高度与工具栏的定位样式
 */
export const useKeyboardDock = (options: {
	active: Ref<boolean>;
	holder: Ref<HTMLElement | undefined>;
	editor: ShallowRef<EditorHandle | undefined>;
	getToolbar: () => HTMLElement | undefined;
}) => {
	const { active, holder, editor, getToolbar } = options;
	const height = ref(0);
	const style = shallowRef<DockStyle>();

	const update = () => {
		const next = getDockStyle();
		isEqual(style.value, next) || (style.value = next);
	};

	// 光标底边超过工具栏上沿时滚动页面
	const reveal = () => {
		const range = editor.value?.getSelection();
		const toolbar = getToolbar();
		const bounds = range && editor.value!.getBounds(range);
		if (!bounds || !toolbar) return;
		const caretBottom = bounds.top + bounds.height;
		const limit = toolbar.getBoundingClientRect().top;
		caretBottom > limit && window.scrollBy(0, caretBottom - limit + REVEAL_GAP);
	};

	let frame = 0;
	let isFollowing = true;
	const refresh = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => {
			if (!active.value) return;
			update();
			isFollowing && reveal();
		});
	};
	const follow = () => {
		isFollowing = true;
		refresh();
	};
	const unfollow = () => {
		isFollowing = false;
	};
	// 在移动节点前（渲染前的 watch 中）调用
	const keepScroll = () => {
		const tools = getToolbar()?.firstElementChild;
		const left = tools?.scrollLeft;
		left && nextTick(() => (tools.scrollLeft = left));
	};
	const listenerOptions = { capture: true, passive: true };

	watch(active, (value, _, onCleanup) => {
		keepScroll();
		if (!value) return;
		const viewport = window.visualViewport;
		height.value = holder.value?.offsetHeight || 0;
		update();
		viewport?.addEventListener('resize', refresh);
		viewport?.addEventListener('scroll', refresh);
		window.addEventListener('resize', refresh);
		window.addEventListener('touchmove', unfollow, listenerOptions);
		window.addEventListener('wheel', unfollow, listenerOptions);
		const off = editor.value && listen(editor.value, follow);
		follow();
		onCleanup(() => {
			viewport?.removeEventListener('resize', refresh);
			viewport?.removeEventListener('scroll', refresh);
			window.removeEventListener('resize', refresh);
			window.removeEventListener('touchmove', unfollow, listenerOptions);
			window.removeEventListener('wheel', unfollow, listenerOptions);
			off?.();
			cancelAnimationFrame(frame);
			style.value = undefined;
		});
	});

	return {
		height,
		style
	};
};
