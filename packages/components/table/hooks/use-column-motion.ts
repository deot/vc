import { nextTick, onBeforeUnmount, watch } from 'vue';
import type { Ref } from 'vue';
import { clamp, groupBy } from 'lodash-es';
import type { Nullable } from '@deot/helper-shared';
import { Utils } from '@deot/vc-shared';
import { prefersReducedMotion } from '../../vc/reduced-motion';
import { flattenColumnNodes, getAllColumnNodes } from '../store/utils';
import { getBodyRange, queryBlocks, queryHeaderCells } from '../utils';
import type { Store } from '../store';
import type { TableColumnNode } from '../table-column/table-column-node';
import type { Props } from '../table-props';

// 整列移动的距离短，用时比行（400ms）少
const DURATION = 200;
// 位移小于它（px）视为没动
const EPSILON = 0.5;

type Options = {
	props: Props;
	store: Store;
	tableWrapper: Ref<Nullable<HTMLElement>>;
	headerWrapper: Ref<Nullable<HTMLElement>>;
	bottomWrapper: Ref<Nullable<HTMLElement>>;
	bodyXWrapper: Ref<Nullable<HTMLElement>>;
};

// 从其他列上面经过的单元格，样式见 table.scss
const COVERING_ATTRIBUTE = 'data-column-covering';

// 表头单元格与它在视口坐标下的横向位置
type Position = { cell: HTMLElement; left: number; width: number };

type Motion = {
	id: string;
	cell: HTMLElement;
	// 没有位移的列为空，只用来判断谁从它上面经过
	keyframes: Nullable<Keyframe[]>;
	// 起止位置（视口坐标）
	start: number;
	end: number;
	width: number;
	// 交错时大的在上：被拖动的列 > 移动得远的 > 没有位移的 > 新出现的
	level: number;
};

/**
 * 移动途中两列是否有重叠。同时开始、缓动相同，相对位置匀速地从一端变到另一端，看两端即可
 * @param a 一列
 * @param b 另一列
 * @returns ~
 */
const isCrossing = (a: Motion, b: Motion) => {
	const [start, end] = [a.start - b.start, a.end - b.end];
	return Math.min(start, end) < b.width - EPSILON && Math.max(start, end) > EPSILON - a.width;
};

type Pending = {
	// 变化之前的叶子列 id，按显示顺序
	leaves: string[];
	// 变化之前表头单元格在屏幕上的位置
	positions: Map<string, Position>;
};

/**
 * 列换位、显隐、固定变化时的过渡（animated）：整列从原处平移到新位置，新出现的列淡入。
 *
 * 	- 只作用于看得见的行里有位移的单元格，与渲染了多少行、多少列无关，也不触发表格重渲染；
 * 	- 位置取自表头单元格，横向滚动、固定列都已计入；播放途中再次变化时从当时的位置继续；
 * 	- 从可见范围之外来、到可见范围之外去的，从边缘开始或在边缘结束，不按真实距离飞入飞出；
 * 	- 拖动列宽不改变列，不播放；整组列都换掉时也不播放
 * @param options 表格 store 与相关元素
 * @returns ~
 */
export const useColumnMotion = (options: Options) => {
	const { props, store, tableWrapper, headerWrapper, bottomWrapper, bodyXWrapper } = options;

	let pending: Nullable<Pending> = null;
	let playing: { cell: Element; animation: Animation }[] = [];
	// 刚被拖动的列（分组连同子列）与松手时跟随块的位置
	let origin: Nullable<{ column: TableColumnNode; left: number }> = null;

	const clear = () => {
		playing.forEach(({ cell, animation }) => {
			animation.cancel();
			cell.removeAttribute(COVERING_ATTRIBUTE);
		});
		playing = [];
	};

	/**
	 * 看得见的块，与合计行
	 * @param body 表体
	 * @param root 表格根节点
	 * @returns 单元格的直接父级
	 */
	const getVisibleRows = (body: HTMLElement, root: HTMLElement) => {
		const { top, bottom } = body.getBoundingClientRect();
		const blocks = queryBlocks(body, root);
		const start = Utils.bisectFirst(blocks.length, i => blocks[i].getBoundingClientRect().bottom > Math.max(top, 0));
		const result: Element[] = [];
		for (let i = start; i < blocks.length; i++) {
			if (blocks[i].getBoundingClientRect().top >= Math.min(bottom, window.innerHeight)) break;
			result.push(blocks[i]);
		}
		return result.concat(...(bottomWrapper.value?.querySelectorAll('.vc-table__tr, .vc-table__tr-group') || []));
	};

	const readPositions = (columns: readonly TableColumnNode[]) => {
		const positions = new Map<string, Position>();
		const byId = new Map(getAllColumnNodes(columns).map(column => [column.states.id, column]));
		queryHeaderCells(headerWrapper.value, byId).forEach(({ column, cell }) => {
			const { left, width } = cell.getBoundingClientRect();
			width && positions.set(column.states.id, { left, width, cell });
		});
		return positions;
	};

	const capture = (columns: readonly TableColumnNode[]) => {
		if (pending) return;
		if (!props.animated || !store.isReady || !tableWrapper.value?.animate || document.hidden || prefersReducedMotion()) return clear();
		const positions = readPositions(columns);
		if (!positions.size) return clear();
		pending = { positions, leaves: flattenColumnNodes(columns).map(column => column.states.id) };
		nextTick(play);
	};

	const play = () => {
		const root = tableWrapper.value;
		const body = bodyXWrapper.value;
		if (!pending || !root || !body) return;
		const { positions, leaves } = pending;
		const dropped = origin && getAllColumnNodes([origin.column]).map(column => column.states.id);
		const shift = origin ? origin.left - (positions.get(origin.column.states.id)?.left ?? origin.left) : 0;
		pending = null;
		origin = null;
		// 先取消再测量：测到的是最终位置
		clear();

		const { originColumns, columns } = store.states;
		if (!columns.some(({ states }) => leaves.includes(states.id))) return;
		const current = readPositions(originColumns);
		const { left: min, right: max } = getBodyRange(body);
		const firstRendered = leaves.findIndex(id => positions.has(id));

		const motions: Motion[] = [];
		getAllColumnNodes(originColumns).forEach((column) => {
			const { id } = column.states;
			const to = current.get(id);
			if (!to) return;
			const { cell, left, width } = to;
			const isVisible = (value: number) => value < max && value + width > min;
			// 最多停在紧挨着可见范围的位置
			const toEdge = (value: number) => clamp(value, min - width, max);
			const isDropped = !!dropped?.includes(id);

			let from = positions.get(id)?.left;
			if (from !== undefined) {
				from += isDropped ? shift : 0;
			} else if (leaves.includes(id)) {
				// 列虚拟化：原来没有渲染的列在可见范围之外
				from = leaves.indexOf(id) < firstRendered ? -Infinity : Infinity;
			}
			if (!isVisible(left) && (from === undefined || !isVisible(from))) return;
			if (from === undefined) {
				motions.push({ id, cell, width, start: left, end: left, level: -1, keyframes: [{ opacity: 0 }, {}] });
				return;
			}
			const [start, end] = [toEdge(from), toEdge(left)];
			const distance = Math.abs(start - end);
			motions.push({
				id,
				cell,
				width,
				start,
				end,
				level: isDropped ? Infinity : distance,
				keyframes: distance < EPSILON ? null : [start, end].map(x => ({ transform: `translateX(${x - left}px)` }))
			});
		});
		if (!motions.some(({ keyframes }) => keyframes)) return;

		// 表体与合计行的单元格按列号找
		const cellIndexes = new Map(columns.map(({ states }, index) => [states.id, index]));
		const cells = groupBy(
			getVisibleRows(body, root).flatMap(row => Array.from(row.children) as HTMLElement[]),
			cell => cell.dataset.column
		);
		motions.forEach((motion, index) => {
			const { id, cell, keyframes, level } = motion;
			if (!keyframes) return;
			const isCovering = motions.some((item, i) => (
				(item.level < level || (item.level === level && i > index)) && isCrossing(motion, item)
			));
			// 分组表头不在 cellIndexes 里
			[cell, ...(cells[cellIndexes.get(id) ?? ''] || [])].forEach((el) => {
				isCovering && el.setAttribute(COVERING_ATTRIBUTE, '');
				playing.push({ cell: el, animation: el.animate(keyframes, { duration: DURATION, easing: 'ease' }) });
			});
		});
		// 同时开始、用时相同，看最后一个即可；被取消时由取消的一方清理
		playing.at(-1)!.animation.finished.then(clear, () => {});
	};

	// 列的任何变化都会重新生成 originColumns；同步触发，此时 DOM 还是变化之前的
	watch(() => store.states.originColumns, (_, columns) => capture(columns), { flush: 'sync' });
	onBeforeUnmount(clear);

	return {
		/**
		 * 列拖拽松手：被拖的列从跟随块的位置开始移动
		 * @param column 被拖动的列
		 * @param left 跟随块的左缘（视口坐标）
		 */
		setOrigin: (column: TableColumnNode, left: number) => {
			origin = { column, left };
		}
	};
};
