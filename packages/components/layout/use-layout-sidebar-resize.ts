import { ref, shallowRef, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { useDrag } from '@deot/vc-hooks';
import { toPx } from '@deot/vc-shared';
import type { Props } from './layout-sidebar-props';
import type { LayoutSidebarCollapseSource } from './types';

// 方向键每次调整的像素
const STEP = 10;
// 移动不超过它时算点击
const THRESHOLD = 3;

interface Session {
	// 按下时的指针位置、侧栏的宽度与收起状态
	x: number;
	from: number;
	collapsed: boolean;
	max: number;
	// 指针对应的宽度，已限制在范围内；没有移动过时为 undefined
	size?: number;
}

interface Options {
	root: Ref<HTMLElement | undefined>;
	collapsed: ComputedRef<boolean>;
	isZero: ComputedRef<boolean>;
	change: (collapsed: boolean, source: LayoutSidebarCollapseSource) => void;
	onChange: (width: number) => void;
}

/**
 * LayoutSidebar 的宽度：传入的 width 为起始值，之后以拖动结果为准，外部再改变时跟随（同 Splitter 的 size）
 * 拖动中直接写根节点的样式，松开后才回写并重绘，侧栏内容不随每次移动重新渲染
 * @param props ~
 * @param options ~
 * @param options.root 侧栏的根节点
 * @param options.collapsed 当前是否收起
 * @param options.isZero 收起后是否完全隐藏
 * @param options.change 请求收起或展开：collapsible 时，拖过 minWidth 的一半
 * @param options.onChange 调整完成
 * @returns ~
 */
export const useLayoutSidebarResize = (props: Props, { root, collapsed, isZero, change, onChange }: Options) => {
	const width = shallowRef(props.width);
	watch(() => props.width, v => (width.value = v));

	const dragging = ref(false);
	let session: Session | undefined;

	const getMax = () => Math.max(props.minWidth, Math.min(props.maxWidth, root.value!.parentElement?.offsetWidth || Infinity));
	const clamp = (size: number, max: number) => Math.round(Math.min(Math.max(size, props.minWidth), max));

	// 向右移动时，宽度增加为 1，减少为 -1
	const getSign = () => (props.placement === 'right' ? -1 : 1);

	const getStyle = () => {
		const expanded = toPx(session?.size ?? width.value);
		return {
			width: collapsed.value ? toPx(props.collapsedWidth) : expanded,
			// 完全隐藏时内容保持原宽；其它情况用不到，不让全部下级在每次移动时重算样式
			...(isZero.value && { '--vc-layout-sidebar-width': expanded })
		};
	};

	// 分隔条的 aria-valuenow；百分比等长度需要实测，挂载前没有
	const getValue = () => {
		if (session?.size) return session.size;
		const current = collapsed.value ? props.collapsedWidth : width.value;
		return typeof current === 'number' ? current : root.value?.offsetWidth;
	};

	const commit = (size: number) => {
		if (size === width.value) return;
		width.value = size;
		onChange(size);
	};

	const { listeners } = useDrag({
		selectable: false,
		// 没有移动过时由边上的 click 收起或展开
		suppressClick: THRESHOLD,
		start: (_, { clientX }) => {
			session = { x: clientX, from: root.value!.offsetWidth, collapsed: collapsed.value, max: getMax() };
		},
		move: (_, { clientX }) => {
			const { x, from, max } = session!;
			const offset = (clientX - x) * getSign();
			if (!dragging.value && Math.abs(offset) <= THRESHOLD) return;
			dragging.value = true;
			session!.size = clamp(from + offset, max);
			props.collapsible && change(from + offset < props.minWidth / 2, 'resize');

			const { style } = root.value!;
			Object.entries(getStyle()).forEach(([key, value]) => style.setProperty(key, value));
		},
		end: () => {
			const { size } = session!;
			session = void 0;
			dragging.value = false;
			// 收起时保留原来的宽度，展开后恢复
			size !== void 0 && !collapsed.value && commit(size);
		},
		// 手势被打断：恢复拖动前的状态
		cancel: () => {
			const { collapsed: isCollapsed, size } = session!;
			session = void 0;
			dragging.value = false;
			size !== void 0 && change(isCollapsed, 'resize');
		}
	});

	const handleKeydown = (e: KeyboardEvent) => {
		if (e.key === 'Enter' && props.collapsible) {
			e.preventDefault();
			change(!collapsed.value, 'trigger');
			return;
		}
		if (collapsed.value) return;
		const max = getMax();
		const size = root.value!.offsetWidth;
		const step = STEP * getSign();
		const next = {
			ArrowLeft: size - step,
			ArrowRight: size + step,
			Home: props.minWidth,
			End: max
		}[e.key];
		if (next === void 0) return;
		e.preventDefault();
		commit(clamp(next, max));
	};

	return { dragging, listeners, getStyle, getValue, handleKeydown };
};
