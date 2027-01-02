/**
 * 拖拽的落点：先按纵坐标定行，再按标签的中线定前后
 * 	- 行尾与下一行行首的 index 相同，isAfter 不同：插入线画在指针所在的那一行
 * @param rects 各标签的位置，按顺序排列、排满后换行
 * @param x 指针横坐标
 * @param y 指针纵坐标
 * @returns index：插到第几个之前；isAfter：插入线贴在前一个标签之后，而不是第 index 个之前。没有标签时为 null
 */
export const getDropPosition = (rects: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>[], x: number, y: number) => {
	if (!rects.length) return null;
	let start = 0;
	let end = 0;
	while (end < rects.length) {
		start = end;
		let { bottom } = rects[start];
		while (end < rects.length && rects[end].top < bottom) {
			bottom = Math.max(bottom, rects[end].bottom);
			end++;
		}
		// 两行之间的空隙归上、下各一半
		if (end === rects.length || y < (bottom + rects[end].top) / 2) break;
	}
	for (let i = start; i < end; i++) {
		if (x < (rects[i].left + rects[i].right) / 2) return { index: i, isAfter: false };
	}
	return { index: end, isAfter: true };
};
