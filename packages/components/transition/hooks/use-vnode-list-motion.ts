import { toRaw, watch } from 'vue';
import type { VNode, WatchSource } from 'vue';
import { Utils } from '@deot/vc-shared';
import { getScale } from '../../scroller/utils';
import { useListMotion } from './use-list-motion';
import type { ListMotionOptions } from './use-list-motion';
import type { RectLike } from '../../vc/virtual-element';

/**
 * vnode 渲染出来的元素：组件的根是 Fragment 时有多个
 * @param vnode 已挂载的 vnode，空行为 null
 * @returns 元素，按 DOM 顺序
 */
const getElements = (vnode?: VNode | null) => {
	const els: HTMLElement[] = [];
	if (!vnode) return els;
	const { el, anchor } = vnode;
	if (el instanceof HTMLElement) return [el];
	for (let node = el as Node | null; node && node !== anchor; node = node.nextSibling) {
		node instanceof HTMLElement && els.push(node);
	}
	return els;
};

/**
 * 全部渲染的列表中与 viewport 相交的项：按布局位置二分，只读少量元素；纵向排列，或从左到右排满后换行
 * @param vnodes 各项的 vnode，按 DOM 顺序
 * @param viewport 可见范围
 * @param container 各项共同的定位祖先之内的内容容器
 * @returns 下标与元素
 */
const getVisibleElements = (vnodes: readonly (VNode | null)[], viewport: RectLike, container: HTMLElement) => {
	const result: { index: number; els: HTMLElement[] }[] = [];
	const [first] = getElements(vnodes[0]);
	if (!first) return result;
	// offsetTop 不受正在播放的位移影响；各项与容器的 offsetParent 相同，或容器自身就是 offsetParent
	const scale = getScale(container);
	const base = first.offsetParent === container ? -container.clientTop : container.offsetTop;
	const start = (viewport.top - container.getBoundingClientRect().top) / scale + base;
	const end = start + viewport.height / scale;
	let index = Utils.bisectFirst(vnodes.length, (i) => {
		const els = getElements(vnodes[i]);
		const last = els[els.length - 1];
		return !!last && last.offsetTop + last.offsetHeight > start - 1;
	});
	for (; index < vnodes.length; index++) {
		const els = getElements(vnodes[index]);
		if (!els.length || els[0].offsetTop > end + 1) break;
		result.push({ index, els });
	}
	return result;
};

/**
 * 全部渲染（不虚拟化）的列表接入 useListMotion：元素从各行的 vnode 上取，不必给每行登记 ref；
 * 离开的行缺省放在各行所在的元素里淡出，行变少时缺省由这个元素过渡高度
 * @param source 数据，变化时播放
 * @param options 见 ListMotionOptions
 * @returns 动画，与逐行渲染的函数
 */
export const useVNodeListMotion = <T>(
	source: WatchSource<readonly T[]>,
	options: Pick<ListMotionOptions, 'isEnabled' | 'getPrimaryKey' | 'getFrame'> & Partial<Pick<ListMotionOptions, 'getContainer'>>
) => {
	// 已渲染的数据与各行的 vnode，下标一一对应；数据是一份副本，原地增删（push / splice）后仍是渲染时的内容
	let rendered: { data: readonly T[]; vnodes: (VNode | null)[] } = { data: [], vnodes: [] };

	const getContainer = () => getElements(rendered.vnodes[0])[0]?.parentElement;
	const motion = useListMotion({
		getContainer,
		getFrame: getContainer,
		...options,
		getItems: (viewport, container) => getVisibleElements(rendered.vnodes, viewport, container)
			.map(({ index, els }) => ({ row: rendered.data[index], els })),
		getList: () => rendered.data
	});

	// 在组件重新渲染之前执行，此时 DOM 还是旧的
	watch(source, () => motion.capture() && motion.settle());

	return {
		motion,
		/**
		 * 逐行渲染，在组件的渲染函数里调用
		 * @param data 数据
		 * @param renderRow 渲染一行，返回带 key 的 vnode
		 * @returns 各行的 vnode
		 */
		renderRows: <R extends VNode | null>(data: readonly T[], renderRow: (row: T, index: number) => R) => {
			const vnodes = data.map(renderRow);
			rendered = { data: toRaw(data).slice(), vnodes };
			return vnodes;
		}
	};
};
