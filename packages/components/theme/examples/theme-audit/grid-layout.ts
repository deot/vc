interface GridItem {
	span: number;
	wide: boolean;
}

interface NarrowItem {
	index: number;
	span: number;
}

/**
 * 宽卡片占两列、排在前面；其余卡片分到各列，使各列总高度接近，列内保留组件顺序
 * @param items 卡片高度与是否为宽卡片
 * @param columns 列数；一列时按原顺序排列
 * @param fixedColumns 沿用上次的分列（从 1 开始），只重排列内位置
 * @returns 每张卡片的行、列（从 1 开始）与跨度
 */
export const balanceGrid = (items: GridItem[], columns: number, fixedColumns?: number[]) => {
	const heights: number[] = Array.from({ length: columns }, () => 0);
	const layout = items.map(item => ({ row: 1, column: 1, span: item.span, width: 1 }));
	const getTop = (column: number, width: number) => Math.max(...heights.slice(column, column + width));
	const place = (index: number, column: number, width: number) => {
		const { span } = items[index];
		const top = getTop(column, width);
		layout[index] = { row: top + 1, column: column + 1, span, width };
		heights.fill(top + span, column, column + width);
	};
	const isWide = (item: GridItem) => item.wide && columns > 1;

	items.forEach((item, index) => {
		if (!isWide(item)) return;
		// 放在最靠上的相邻两列，同高时靠左
		const starts = Array.from({ length: columns - 1 }, (_, column) => column);
		const column = fixedColumns ? fixedColumns[index] - 1 : getExtreme(starts, start => -getTop(start, 2));
		place(index, column, 2);
	});
	const narrow = items.map((item, index) => ({ ...item, index })).filter(item => !isWide(item));
	const assigned = fixedColumns ? undefined : balanceColumns(narrow, heights);
	narrow.forEach(({ index }) => place(index, assigned ? assigned.get(index)! : fixedColumns![index] - 1, 1));
	return layout;
};

// 取值最大的一项，相同时取靠前的
const getExtreme = <T>(list: T[], getValue: (item: T) => number) => (
	list.reduce((chosen, item) => getValue(item) > getValue(chosen) ? item : chosen)
);

const balanceColumns = (narrow: NarrowItem[], bases: number[]) => {
	const columns = bases.map((base, index) => ({ index, base, items: [] as NarrowItem[] }));
	const getHeight = ({ base, items }: typeof columns[number]) => items.reduce((sum, item) => sum + item.span, base);

	// 从高到低依次放进当前最矮的一列，再反复重分最高与最矮的两列
	[...narrow].sort((a, b) => b.span - a.span).forEach((item) => {
		getExtreme(columns, column => -getHeight(column)).items.push(item);
	});
	for (let round = 1; round < columns.length; round++) {
		const tallest = getExtreme(columns, getHeight);
		const shortest = getExtreme(columns, column => -getHeight(column));
		const items = [...tallest.items, ...shortest.items];
		const selected = splitItems(items, shortest.base - tallest.base);
		tallest.items = items.filter(item => selected.has(item));
		shortest.items = items.filter(item => !selected.has(item));
	}

	// 起点相同的列可以互换：组件靠前的在左
	const getFirst = ({ items }: typeof columns[number]) => Math.min(...items.map(item => item.index));
	const assigned = new Map<number, number>();
	for (const base of new Set(bases)) {
		const group = columns.filter(column => column.base === base);
		const positions = group.map(column => column.index);
		[...group].sort((a, b) => getFirst(a) - getFirst(b) || 0).forEach((column, order) => {
			column.items.forEach(item => assigned.set(item.index, positions[order]));
		});
	}
	return assigned;
};

// 选出一部分放到第一列，使两列总高度最接近；offset 为第二列比第一列高出的起点
const splitItems = (items: NarrowItem[], offset: number) => {
	const total = items.reduce((sum, item) => sum + item.span, offset);
	const subsets = new Map<number, NarrowItem[]>([[0, []]]);
	for (const item of items) {
		for (const [sum, selected] of [...subsets]) {
			const next = sum + item.span;
			subsets.has(next) || subsets.set(next, [...selected, item]);
		}
	}
	return new Set(subsets.get(getExtreme([...subsets.keys()], sum => -Math.abs(total - sum * 2))));
};
