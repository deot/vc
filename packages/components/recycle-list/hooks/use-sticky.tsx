/** @jsxImportSource vue */

import { shallowRef, toRaw } from 'vue';
import type { CSSProperties } from 'vue';
import { Utils } from '@deot/vc-shared';
import type { Props } from '../recycle-list-props';
import { RecycleListItemNode } from '../store';
import type { RecycleListItemNodeRaw, Store } from '../store';
import type { Viewport } from '../viewport';
import type { ViewportState } from '../viewport/types';
import type { DirectionKeys } from './use-direction-keys';
import { isSameSize } from '../../scroller/utils';

/**
 * 行内吸顶（sticky）：滚过去的标题行停在吸附线上，下一个标题到来时把它顶出
 *
 * 停住与顶出都由浏览器完成（CSS sticky），滚动时不计算位移：滚动在合成线程进行，用脚本跟随总会慢一帧，标题会抖动。
 * 行会被回收，所在的列又用 transform 定位，标题不能放在列里：舞台上每一组（标题到下一组的开头之间）是一个等长的框，
 * 标题渲染在框里，出了框就被带走；列里原来的位置只留等长的空位
 * @param options ~
 * @param options.props 组件 props
 * @param options.store 数据中枢
 * @param options.viewport 滚动源
 * @param options.keys 主轴相关的属性名
 * @param options.toLength 数字长度按平台换算
 * @returns 是否为吸顶的标题、渲染中的各组、舞台的渲染函数、滚动后的刷新，与定位时要让出的距离
 */
export const useSticky = (options: {
	props: Props;
	store: Store;
	viewport: Viewport;
	keys: DirectionKeys;
	toLength: (value: number | string) => string;
}) => {
	const { props, store, viewport, keys, toLength } = options;

	const stage = shallowRef<HTMLElement>();
	// 外部滚动时舞台在滚动容器之外，与内容隔着首部（header 插槽、inverted 的加载状态）
	const headSize = shallowRef(0);
	// 吸附线在内容的起点之前
	const isBeforeContent = shallowRef(false);

	type Match = (data: any, index: number, span: number) => boolean;
	let unbuilt: RecycleListItemNodeRaw | undefined;

	/**
	 * inverted 从末端往前分批构建，正在看的行所属的一组可能还没构建到开头：从剩余的数据里找到它
	 * @param isStart 是否为一组的开头
	 * @returns 不在列表中的节点，还是同一条数据时沿用；已构建到头、前面没有时为 undefined
	 */
	const findUnbuiltStart = (isStart: Match) => {
		const { local, nodes } = store;
		if (!store.props.inverted || !local.hasMore) return;
		for (let index = local.builtBase - 1; index >= 0; index--) {
			const data = toRaw(local.originalData[index]);
			if (!isStart(data, index, nodes.getSpan(data, index))) continue;
			if (unbuilt?.raw.index !== index || unbuilt.raw.data !== data) {
				unbuilt = RecycleListItemNode.of({ index, data }) as RecycleListItemNodeRaw;
			}
			return unbuilt;
		}
	};

	// 各组的开头，按排版顺序；节点增减、换了数据、列数或 sticky 时才重新筛选
	let starts: RecycleListItemNodeRaw[] = [];
	// 其中吸顶的，其余的（'end'）只结束上一组
	let titles = new Set<RecycleListItemNodeRaw>();
	let version = -1;
	let lastColumns = 0;
	let lastSticky: Props['sticky'];
	const getStarts = () => {
		const { nodes, props: { columns } } = store;
		const { sticky } = props;
		if (version === nodes.version && lastColumns === columns && lastSticky === sticky) return starts;
		version = nodes.version;
		lastColumns = columns;
		lastSticky = sticky;
		// 多列时只有占满整行的才能吸顶
		const isStart: Match = (row, index, span) => span >= columns && !!sticky?.({ row, index });
		starts = nodes.list.filter(({ raw }) => !raw.isPlaceholder && isStart(raw.data, raw.index, raw.span));
		const unbuiltStart = findUnbuiltStart(isStart);
		unbuiltStart && starts.unshift(unbuiltStart);
		titles = new Set(starts.filter(({ raw }) => sticky!({ row: raw.data, index: raw.index }) !== 'end'));
		return starts;
	};

	const isTitle = (node: RecycleListItemNodeRaw) => {
		if (!props.sticky) return false;
		// 数据、sticky 变化后重新筛选
		getStarts();
		return titles.has(node);
	};

	/**
	 * 一组的开头的位置；没有排版的：正序时在末尾，inverted 时在开头（还没构建、正在测量），视作在内容的起点
	 * @param node 一组的开头
	 * @returns 以 content 为原点的位置
	 */
	const getPosition = (node: RecycleListItemNodeRaw) => {
		if (node.raw.column >= 0) return node.raw.position;
		return store.props.inverted ? 0 : Infinity;
	};

	/**
	 * 某个位置所属的一组
	 * @param position 以 content 为原点的位置
	 * @returns 在 starts 中的下标，在第一组之前时为 -1
	 */
	const findStart = (position: number) => {
		const list = getStarts();
		return Utils.bisectLast(list.length, index => getPosition(list[index]) <= position);
	};

	/**
	 * 与可见范围相交、有标题的各组；标题随组渲染，它自己的位置可以在可见范围之外
	 * @returns 标题与所在的框；没有设置 sticky 时为空
	 */
	const getSections = () => {
		const { rebuildData, firstItemIndex, lastItemIndex, contentMaxSize, layoutVersion } = store.states;
		const [first, last] = [rebuildData[firstItemIndex], rebuildData[lastItemIndex]];
		if (!props.sticky || !layoutVersion || !first || !last || first.raw.column < 0) return [];

		const sections: { title: RecycleListItemNodeRaw; start: number; size: number; isHidden: boolean }[] = [];
		for (let i = Math.max(0, findStart(first.raw.position)); i < starts.length; i++) {
			const title = starts[i];
			const start = getPosition(title);
			if (start > last.raw.position) break;
			if (!titles.has(title)) continue;
			const end = i + 1 < starts.length ? Math.min(getPosition(starts[i + 1]), contentMaxSize) : contentMaxSize;
			// 视作在内容起点的标题会盖住第一行：滚过起点才显示
			sections.push({ title, start, size: end - start, isHidden: title.raw.column < 0 && isBeforeContent.value });
		}
		return sections;
	};

	/**
	 * 渲染舞台：内部滚动时在内容的最前面；外部滚动时在内部的滚动容器之外，否则会被它截住
	 * @param renderRow 渲染一行
	 * @returns 舞台；没有设置 sticky 时为空
	 */
	const renderStage = (renderRow: (node: RecycleListItemNodeRaw, style: CSSProperties, className: string) => any) => {
		if (!props.sticky) return;
		const offset = toLength(props.stickyOffset);
		return (
			<div
				ref={stage}
				class="vc-recycle-list__stage"
				style={{ [keys.start]: `${headSize.value}px`, [keys.scrollMarginStart]: offset }}
			>
				{
					getSections().map(({ title, start, size, isHidden }) => (
						<div
							key={title.id}
							class="vc-recycle-list__section"
							style={{ [keys.start]: `${start}px`, [keys.contentSize]: `${size}px`, visibility: isHidden ? 'hidden' : undefined }}
						>
							{ renderRow(title, { [keys.start]: offset }, 'vc-recycle-list__item vc-recycle-list__sticky') }
						</div>
					))
				}
			</div>
		);
	};

	// 吸附线与视口起点的距离（px）。stickyOffset 可以是 var()、calc()：写在舞台的 scroll-margin 上（不影响排版），由浏览器换算
	const getOffset = () => {
		return viewport.paddingStart + (parseFloat(getComputedStyle(stage.value!)[keys.scrollMarginStart]) || 0);
	};

	/**
	 * 滚动、排版、首部的尺寸变化之后刷新
	 * @param known 已取得的几何快照
	 */
	const update = (known?: ViewportState) => {
		if (!stage.value) return;
		const size = props.fill ? 0 : viewport.headSize;
		// 滚动时每次都量：不把浮点误差当成变化，否则每一帧都会重新渲染
		!isSameSize(size, headSize.value) && (headSize.value = size);
		// 只有视作在内容起点的标题需要判断
		const first = store.props.inverted ? getStarts()[0] : undefined;
		if (!first || first.raw.column >= 0) return;
		const state = known || viewport.state();
		state && (isBeforeContent.value = state.viewportStart + getOffset() - state.contentStart < 0.5);
	};

	/**
	 * 定位到某一行时，视口起点一侧要让出的距离：吸附线之前的部分，加上它所属标题的高度；它自己是标题时会顶出上一个，不必让出
	 * @param node 目标行
	 * @returns 距离（px）
	 */
	const getInset = (node: RecycleListItemNodeRaw) => {
		if (!props.sticky || !stage.value) return 0;
		// 先求下标：其间 starts、titles 可能换成新的
		const index = findStart(node.raw.position);
		const title = starts[index];
		return getOffset() + (titles.has(title) && title !== node ? title.raw.size : 0);
	};

	return { isTitle, getSections, renderStage, update, getInset };
};
