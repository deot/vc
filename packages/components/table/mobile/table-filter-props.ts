import { filterProps } from '../table-header/use-table-filter';

export const props = {
	...filterProps,
	// 弹层的标题，表头传入列的 label
	title: String
};
