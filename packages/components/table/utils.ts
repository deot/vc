import { get } from 'lodash-es';
import { VcError } from '../vc/index';
import { getRowKey } from '../_internal/row-key';
import { getOuterRange } from '../_internal/drag';
import type { ExternalCarrier } from '../scroller/core/carrier';
import type { Nullable } from '@deot/helper-shared';
import type { TableColumnNode } from './table-column/table-column-node';
/**
 * 数字长度换算成 px 并取整（布局按整数 px 累加，避免固定列之间出现半像素的缝）；字符串原样返回
 * @param v 长度
 * @param unit 1 个单位的 px（store.states.unit）：桌面端为 1，移动端的数字为 750 稿
 * @returns ~
 */
export const scaleLength = <T>(v: T, unit = 1): T => {
	return (typeof v === 'number' && unit !== 1 ? Math.round(v * unit) : v) as T;
};

/**
 * scaleLength 的逆运算：px 换回长度单位并取整（移动端为 750 稿）
 * @param v px
 * @param unit 见 scaleLength
 * @returns ~
 */
export const unscaleLength = <T>(v: T, unit = 1): T => {
	return (typeof v === 'number' && unit !== 1 ? Math.round(v / unit) : v) as T;
};

/**
 * 10px -> 10
 * 10 -> 10
 * @param v ~
 * @param unit 见 scaleLength
 * @returns ~
 */
export const parseHeight = (v?: number | string, unit = 1): null | number => {
	if (typeof v === 'number') {
		return scaleLength(v, unit);
	}
	if (v && typeof v === 'string') {
		if (/^\d+(?:px)?/.test(v)) {
			return parseInt(v, 10);
		}
		throw new VcError('table', 'Invalid Height');
	}
	return null;
};

export type TableRowHeight = string | number | ((data: { row: any; rowIndex: number }) => string | number | undefined);

/**
 * 某一行的行高：固定值直接解析，函数按行调用
 * @param rowHeight table 的 rowHeight
 * @param row 行数据
 * @param rowIndex 行号
 * @param unit 见 scaleLength
 * @returns 行高（px）；null 表示该行由内容撑开
 */
export const getRowHeight = (rowHeight: TableRowHeight | undefined, row: any, rowIndex: number, unit = 1): null | number => {
	return parseHeight(typeof rowHeight === 'function' ? rowHeight({ row, rowIndex }) : rowHeight, unit);
};

export type TableVirtualized = boolean | [boolean, boolean];

/**
 * 规整 boolean | [boolean, boolean] 形式的成对开关（draggable、virtualized、resizable）：boolean 只作用于其中一项
 * @param v 开关
 * @param index boolean 作用的项，缺省为第一项
 * @returns [第一项, 第二项]
 */
export const parseBooleanPair = (v?: boolean | [boolean, boolean], index: 0 | 1 = 0): [boolean, boolean] => {
	if (Array.isArray(v)) return [!!v[0], !!v[1]];
	return index ? [false, !!v] : [!!v, false];
};

/**
 * 事件目标所在的、本表格表体的单元格：排除嵌套表格、展开内容、表头与合计行
 * @param target 事件目标
 * @param root 表格根节点
 * @returns 单元格；不在本表格表体的单元格上时为 null
 */
export const resolveBodyCell = (target: Nullable<Element>, root: Element) => {
	const cell = target?.closest?.<HTMLElement>('.vc-table__td[data-row]');
	return cell && cell.closest('.vc-table') === root ? cell : null;
};

/**
 * 事件目标所在的、本表格表头的单元格：排除嵌套表格与列拖拽的跟随块
 * @param target 事件目标
 * @param root 表格根节点
 * @returns 单元格；不在本表格表头的单元格上时为 null
 */
export const resolveHeaderCell = (target: Nullable<Element>, root: Element) => {
	const cell = target?.closest?.<HTMLElement>('.vc-table__header-wrapper .vc-table__th');
	return cell && cell.closest('.vc-table') === root ? cell : null;
};

/**
 * 本表格已渲染的块根节点：按 DOM 顺序，排除嵌套表格；虚拟列表测量池里的块不带 data-row-start
 * @param body 表体
 * @param root 表格根节点
 * @returns 块根节点
 */
export const queryBlocks = (body: Element, root: Element) => {
	return Array.from(body.querySelectorAll<HTMLElement>('[data-row-start]')).filter(el => el.closest('.vc-table') === root);
};

/**
 * 已渲染的表头单元格与它们的列；横向虚拟化时只有列窗口内的
 * @param header 表头
 * @param columns 列 id -> 列，不在其中的单元格被忽略
 * @returns 按 DOM 顺序
 */
export const queryHeaderCells = <T extends TableColumnNode>(header: Nullable<Element>, columns: Map<string, T>) => {
	const result: { column: T; cell: HTMLElement }[] = [];
	header?.querySelectorAll<HTMLElement>('.vc-table__th').forEach((cell) => {
		const id = Array.from(cell.classList).find(name => columns.has(name));
		id && result.push({ column: columns.get(id)!, cell });
	});
	return result;
};

/**
 * 表体的横向可见范围，不含滚动条
 * @param body 表体
 * @returns 左右边界（视口坐标）
 */
export const getBodyRange = (body: HTMLElement) => {
	const { left } = body.getBoundingClientRect();
	return { left, right: left + body.clientWidth };
};

/**
 * 表头单元格对应的列：单元格带列的 id 类名
 * @param columns 候选列
 * @param cell 表头单元格
 * @returns 列；不在候选列中时为 undefined
 */
export const findColumnByCell = <T extends TableColumnNode>(columns: readonly T[], cell: Element) => {
	return columns.find(column => cell.classList.contains(column.states.id));
};

/**
 * 叶子列的宽度（与 grid 模板一致）
 * @param column 叶子列
 * @returns 宽度（px）
 */
export const getColumnWidth = (column: TableColumnNode) => {
	const { states } = column;
	return states.realWidth || states.width || 80;
};

export const parseWidth = (v?: number | string): null | number => {
	if (typeof v === 'number') {
		return v;
	}

	let v1: any;
	if (typeof v !== 'undefined') {
		v1 = parseInt(v, 10);
		if (isNaN(v1)) {
			v1 = null;
		}
	}
	return v1;
};

export const parseMinWidth = (v?: number | string): null | number => {
	if (typeof v === 'number') {
		return v;
	}
	let v1: any;
	if (typeof v !== 'undefined') {
		v1 = parseWidth(v);
		if (isNaN(v1)) {
			v1 = 80;
		}
	}
	return v1;
};

/**
 * 由叶子列生成 CSS Grid 的 grid-template-columns 值。
 * 表格内的撑满由 Layout 写进 realWidth（撑满列不一定是最后一列，如最后一列为右固定列）；
 * 最后一列的 minmax 只作兜底，供独立使用（没有 Layout）的 TableGrid 在容器更宽时撑满。
 * @param columns 叶子列
 * @returns 模板值
 */
export const computeGridTemplateColumns = (columns: TableColumnNode[] = []) => {
	return columns
		.map((column, index) => {
			const width = getColumnWidth(column);
			return index === columns.length - 1
				? `minmax(${width}px, 1fr)`
				: `${width}px`;
		})
		.join(' ');
};

/**
 * 单元格的字段值：支持 a.b 路径，中间层缺失时为 undefined
 * @param row 行数据
 * @param prop 列的 prop
 * @returns 字段值，没有 prop 时为 undefined
 */
export const getCellValue = (row: any, prop?: string) => {
	if (!prop) return void 0;
	// 每格都要取值：多数 prop 不是路径，直接读取
	return prop.includes('.') || prop.includes('[') ? get(row, prop) : row?.[prop];
};

/**
 * 行 -> 唯一key
 * @param row 表格行数据
 * @param primaryKey 行主键字段名或取值函数
 * @returns 行的唯一标识值
 */
export const getRowValue = (row: any, primaryKey: any) => {
	if (!row) throw new VcError('table', 'row is required when get row identity');
	if (typeof primaryKey === 'string' || typeof primaryKey === 'function') return getRowKey(row, primaryKey);
};

/**
 * ~
 * @param array ~
 * @param primaryKey ~
 * @returns ~
 */
export const getValuesMap = (array: any[] = [], primaryKey: any) => {
	const arrayMap = {};
	array.forEach((row, index) => {
		arrayMap[getRowValue(row, primaryKey)] = { row, index };
	});
	return arrayMap;
};

/**
 * 序号列显示的序号：index 为数字时从它起算，为函数时取它的返回值，缺省从 1 起
 * @param index 序号列的 index
 * @param rowIndex 行号
 * @returns 序号
 */
export const getIndexNumber = (index: unknown, rowIndex: number) => {
	if (typeof index === 'number') return rowIndex + index;
	if (typeof index === 'function') return index(rowIndex);
	return rowIndex + 1;
};

/**
 * 多级表头每个表头格的起始叶子列号（grid 列坐标）：跨行（rowspan）的格子占用后续行的列位
 * @param rows 表头行（states.headerRows），表头格的 states 上已有 rowspan / colspan
 * @returns 与 rows 同形的起始列号
 */
export const getHeaderColumnStarts = (rows: TableColumnNode[][]) => {
	const taken: boolean[][] = rows.map(() => []);
	return rows.map((columns, rowIndex) => {
		let start = 0;
		return columns.map((column) => {
			while (taken[rowIndex][start]) start++;
			const rowspan = column.states.rowspan || 1;
			const colspan = column.states.colspan || 1;
			for (let i = rowIndex; i < rowIndex + rowspan && i < rows.length; i++) {
				for (let j = start; j < start + colspan; j++) {
					taken[i][j] = true;
				}
			}
			const current = start;
			start += colspan;
			return current;
		});
	});
};

/**
 * 格子的固定列类名与样式：横向合并时边缘取它跨过的最后一列——
 * 右侧固定按最后一列的偏移贴边，左侧固定跨到交界列时带上交界阴影类
 * @param columns 叶子列
 * @param columnIndex 起始列号
 * @param colspan 跨列数
 * @returns 类名与样式，非固定列均为 undefined
 */
export const getCellSticky = (columns: TableColumnNode[], columnIndex: number, colspan = 1) => {
	const { stickyClass, stickyStyle } = columns[columnIndex].states;
	if (colspan > 1 && stickyStyle) {
		// 只处理同侧：从左侧固定列跨到右侧固定列时，保持起始列的固定
		const last = columns[columnIndex + colspan - 1].states;
		if (stickyStyle.right && last.stickyStyle?.right) return { stickyClass, stickyStyle: last.stickyStyle };
		if (stickyStyle.left && last.stickyStyle?.left) return { stickyClass: last.stickyClass, stickyStyle };
	}
	return { stickyClass, stickyStyle };
};

/**
 * 表体的可见范围（视口坐标）：纵向为表体视口与外层滚动视口的交集，去掉吸顶表头与吸底 dock；横向为表体视口。
 * clipped 为表体在该方向是否被外层视口遮住（交给外层自动滚动）
 * @param elements 表体（横向滚动的容器）、表头、吸底 dock
 * @param elements.body ~
 * @param elements.header ~
 * @param elements.bottom ~
 * @param outer 外层滚动（页面或外层容器）
 * @returns 可见范围
 */
export const getBodyVisibleRect = (
	elements: { body: HTMLElement; header?: Nullable<HTMLElement>; bottom?: Nullable<HTMLElement> },
	outer: ExternalCarrier
) => {
	const { body, header, bottom: dock } = elements;
	const rect = body.getBoundingClientRect();
	const range = getOuterRange(rect, outer);
	let { top, bottom } = range;
	header && (top = Math.max(top, header.getBoundingClientRect().bottom));
	const dockRect = dock?.getBoundingClientRect();
	// dock 为空（无横向滚动条、无合计行）时高度为 0，不参与计算
	dockRect && dockRect.height > 0 && (bottom = Math.min(bottom, dockRect.top));
	return {
		top,
		bottom: Math.max(top, bottom),
		left: rect.left,
		width: body.clientWidth,
		clippedTop: range.clippedTop,
		clippedBottom: range.clippedBottom
	};
};

export type TableBodyVisibleRect = ReturnType<typeof getBodyVisibleRect>;
