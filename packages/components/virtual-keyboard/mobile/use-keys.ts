import type { Props, VirtualKeyboardConfirm, VirtualKeyboardKey, VirtualKeyboardKeyType, VirtualKeyboardType } from './virtual-keyboard-view-props';

export const BACKSPACE = 'Backspace';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const ROWS = 4;

export interface KeyCell extends VirtualKeyboardKey {
	type: VirtualKeyboardKeyType;
	// 在网格中的位置，从 1 开始
	row: number;
	column: number;
	rowSpan: number;
	columnSpan: number;
}

export interface KeyLayout {
	columns: number;
	cells: KeyCell[];
}

export type LayoutOptions = Pick<Props, 'extraKeys' | 'sideKeys' | 'shuffle' | 'confirm'> & {
	// 是否有收起键（弹出式才有）
	hideable: boolean;
};

/**
 * 「确定」的位置：true 同 'top'
 * @param confirm ~
 * @returns 'top' | 'right' | false
 */
export const getConfirmMode = (confirm: VirtualKeyboardConfirm): 'top' | 'right' | false => {
	if (confirm === 'right') return 'right';
	return confirm ? 'top' : false;
};

// Fisher–Yates，返回新数组
const shuffle = <T>(source: readonly T[]) => {
	const list = source.slice();
	for (let i = list.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[list[i], list[j]] = [list[j], list[i]];
	}
	return list;
};

const normalize = (key: string | VirtualKeyboardKey) => (typeof key === 'object' ? key : { value: `${key}` });

const createCell = (
	key: string | VirtualKeyboardKey,
	[row, column, rowSpan = 1, columnSpan = 1]: number[],
	type: VirtualKeyboardKeyType = 'default'
): KeyCell => ({ ...normalize(key), type, row, column, rowSpan, columnSpan });

/**
 * 数字键盘：1–9 占前三行；最后一行为 0 与两侧的按键；右侧可多一列（删除 + 确定，或 sideKeys）
 * @param options ~
 * @param digits 十个数字，最后一个在末行（乱序时由 createDigits 生成）
 * @returns ~
 */
const getNumberLayout = (options: LayoutOptions, digits: string[]): KeyLayout => {
	const { extraKeys, sideKeys, confirm, hideable } = options;
	const isRight = getConfirmMode(confirm) === 'right';
	const cells = digits.slice(0, 9).map((digit, index) => createCell(digit, [Math.floor(index / 3) + 1, index % 3 + 1]));
	const zero = digits[9];

	if (isRight) {
		const [first, second] = extraKeys;
		if (first !== void 0 && second !== void 0) {
			cells.push(createCell(first, [ROWS, 1]), createCell(zero, [ROWS, 2]), createCell(second, [ROWS, 3]));
		} else if (first !== void 0) {
			cells.push(createCell(zero, [ROWS, 1, 1, 2]), createCell(first, [ROWS, 3]));
		} else if (hideable) {
			cells.push(createCell('', [ROWS, 1], 'hide'), createCell(zero, [ROWS, 2, 1, 2]));
		} else {
			cells.push(createCell(zero, [ROWS, 1, 1, 3]));
		}
		cells.push(createCell(BACKSPACE, [1, 4], 'backspace'), createCell('', [2, 4, ROWS - 1], 'ok'));
		return { columns: 4, cells };
	}

	if (extraKeys[0] !== void 0) {
		cells.push(createCell(extraKeys[0], [ROWS, 1]));
	} else if (hideable) {
		cells.push(createCell('', [ROWS, 1], 'hide'));
	}
	cells.push(createCell(zero, [ROWS, 2]), createCell(BACKSPACE, [ROWS, 3], 'backspace'));

	// 不足 4 个时平分高度，除不尽的部分归最后一个
	const side = sideKeys.slice(0, ROWS);
	const span = Math.floor(ROWS / side.length);
	side.forEach((key, index) => {
		const row = index * span + 1;
		cells.push(createCell(key, [row, 4, index === side.length - 1 ? ROWS - row + 1 : span]));
	});
	return { columns: side.length ? 4 : 3, cells };
};

const LAYOUTS: Record<VirtualKeyboardType, typeof getNumberLayout> = {
	number: getNumberLayout
};

export const createDigits = (isShuffled: boolean) => (isShuffled ? shuffle(DIGITS) : DIGITS);

export const getLayout = (type: VirtualKeyboardType, options: LayoutOptions, digits: string[]) => {
	return (LAYOUTS[type] || getNumberLayout)(options, digits);
};
