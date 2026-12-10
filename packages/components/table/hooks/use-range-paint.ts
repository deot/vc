import { onBeforeUnmount } from 'vue';
import type { Ref } from 'vue';
import type { Nullable } from '@deot/helper-shared';
import type { Store } from '../store';
import { isRangeSelected } from '../store/modules/range';
import type { TableRangeRect } from '../store/modules/range';

// 区域选择挂在单元格上的类名（见 Range#getCellClass）
const RANGE_CLASSES = [
	'is-range',
	'is-range-top',
	'is-range-right',
	'is-range-bottom',
	'is-range-left',
	'is-range-active',
	'is-range-row',
	'is-range-last-row'
];

type Options = {
	store: Store;
	tableWrapper: Ref<Nullable<HTMLElement>>;
};

/**
 * 区域变化时刷新已渲染的单元格（每个 Table 一份）：
 * 	- 块渲染时已按当前区域带上类名（Range#getCellClass），块被回收、滚入视区时自然正确；
 * 	- 区域变化不让块重渲染：只找新旧区域覆盖的行所在的块，逐格对比后增删类名与 aria-selected。
 * 	  拖选时每帧只改动变化了的格子；与悬停高亮（use-row-hover）一样直接改 DOM，
 * 	  块之后重渲染时类名由渲染给出，与这里写入的一致
 * @param options store 与表格根节点
 */
export const useRangePaint = (options: Options) => {
	const { store, tableWrapper } = options;

	/**
	 * 行范围内、已渲染的块（排除嵌套表格与测量池：测量池里的块不带 data-row-start）
	 * @param top 起始行
	 * @param bottom 结束行
	 * @returns 块的 grid
	 */
	const getGrids = (top: number, bottom: number) => {
		const root = tableWrapper.value;
		if (!root) return [];
		const grids = root.querySelectorAll<HTMLElement>('.vc-table__tbody .vc-table__grid[data-row-start]');
		return Array.from(grids).filter((grid) => {
			if (grid.closest('.vc-table') !== root) return false;
			const block = store.drag.getBlockByRowIndex(Number(grid.dataset.rowStart));
			if (!block) return false;
			const start = block.rowStart;
			const end = start + block.rows.length - 1;
			return start <= bottom && end >= top;
		});
	};

	const paintCell = (el: HTMLElement) => {
		const { row, column } = el.dataset;
		if (row == null || column == null) return;
		const rowspan = Number(el.getAttribute('aria-rowspan')) || 1;
		const colspan = Number(el.getAttribute('aria-colspan')) || 1;
		const value = store.range.getCellClass(Number(row), Number(column), rowspan, colspan);
		const names = value ? value.split(' ') : [];
		const { classList } = el;
		RANGE_CLASSES.forEach((name) => {
			const has = names.includes(name);
			classList.contains(name) !== has && classList.toggle(name, has);
		});
		if (isRangeSelected(value)) {
			el.getAttribute('aria-selected') !== 'true' && el.setAttribute('aria-selected', 'true');
		} else {
			el.hasAttribute('aria-selected') && el.removeAttribute('aria-selected');
		}
	};

	/**
	 * 刷新表头格的列高亮（is-range-column）：表头格不多，逐个对比
	 */
	const paintHeader = () => {
		const root = tableWrapper.value;
		if (!root) return;
		root.querySelectorAll<HTMLElement>('.vc-table__header-wrapper .vc-table__th[data-column]').forEach((el) => {
			if (el.closest('.vc-table') !== root) return;
			const colspan = Number(el.getAttribute('aria-colspan')) || 1;
			const has = !!store.range.getHeaderCellClass(Number(el.dataset.column), colspan);
			el.classList.contains('is-range-column') !== has && el.classList.toggle('is-range-column', has);
		});
	};

	/**
	 * 刷新行范围内已渲染的格子与表头
	 * @param rects 新旧区域的矩形
	 */
	const paint = (rects: TableRangeRect[]) => {
		if (!rects.length) return;
		paintHeader();
		let top = Infinity;
		let bottom = -Infinity;
		rects.forEach((rect) => {
			top = Math.min(top, rect.top);
			bottom = Math.max(bottom, rect.bottom);
		});
		getGrids(top, bottom).forEach((grid) => {
			// 单元格是 grid 的直接子节点：不会碰到单元格里嵌套表格的格子
			Array.from(grid.children).forEach(el => paintCell(el as HTMLElement));
		});
	};

	const unsubscribe = store.range.subscribe((previous) => {
		paint([...previous, ...store.range.rects]);
	});

	onBeforeUnmount(unsubscribe);
};
