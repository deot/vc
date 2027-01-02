/**
 * 十进制计算：按小数位对齐为整数后用 BigInt 计算，不产生二进制浮点误差，长度不受限制
 */

const EXPONENT_REGEX = /^([+-]?)(\d*)\.?(\d*)e([+-]?\d+)$/i;
const DECIMAL_REGEX = /^([+-]?)(\d*)\.?(\d*)$/;

/**
 * 指数形式展开为普通小数，其他值原样返回
 * @param value 数字或文字，如 1e-7
 * @returns 展开后的值，如 '0.0000001'
 */
export const expand = <T>(value: T): T | string => {
	const matched = EXPONENT_REGEX.exec(String(value));
	// 超出 Number 范围的指数不展开，避免生成过长的文字
	if (!matched || !Number.isFinite(Number(value))) return value;
	if (Number(value) === 0) return '0';

	const [, sign, integer, fraction, exponent] = matched;
	const digits = integer + fraction;
	const point = integer.length + Number(exponent);
	const text = point > 0
		? `${digits.slice(0, point).padEnd(point, '0')}.${digits.slice(point)}`
		: `0.${'0'.repeat(-point)}${digits}`;

	return (sign === '-' ? '-' : '') + text.replace(/^0+(?=\d)/, '').replace(/\.0*$/, '');
};

/**
 * 处理小数末尾的 0：按小数位数补齐或去掉，不截断已有的小数；不是普通小数时原样返回
 * @param value ~
 * @param precision 小数位数
 * @param trimZeros 是否去掉末尾的 0
 * @returns 处理后的文字，如 10.9 -> '10.90'
 */
export const formatZeros = <T>(value: T, precision: number, trimZeros: boolean): T | string => {
	const matched = /^(-?\d+)(?:\.(\d*))?$/.exec(String(expand(value)));
	if (!matched) return value;

	const [, integer, decimal = ''] = matched;
	const fraction = trimZeros ? decimal.replace(/0+$/, '') : decimal.padEnd(precision, '0');
	return integer + (fraction && `.${fraction}`);
};

interface Decimal {
	// 去掉小数点后的整数
	digits: bigint;
	// 小数位数
	scale: number;
}

const parse = (value: unknown): Decimal | null => {
	const matched = DECIMAL_REGEX.exec(String(expand(value)));
	if (!matched || !(matched[2] || matched[3])) {
		// 空值、带空格的文字等按 Number 的规则转换
		const converted = Number(value);
		return Number.isFinite(converted) ? parse(converted) : null;
	}

	const [, sign, integer, fraction] = matched;
	const digits = BigInt(integer + fraction);
	return { digits: sign === '-' ? -digits : digits, scale: fraction.length };
};

// 对齐到相同的小数位数；有一方是 Infinity 或非数字时为 null
const align = (a: unknown, b: unknown) => {
	const x = parse(a);
	const y = parse(b);
	if (!x || !y) return null;

	const scale = Math.max(x.scale, y.scale);
	const [left, right] = [x, y].map(v => BigInt(v.digits.toString() + '0'.repeat(scale - v.scale)));
	return { left, right, scale };
};

/**
 * 比较大小；有一方是 Infinity 或非数字时按 Number 比较
 * @param a ~
 * @param b ~
 * @returns 大于 0 表示 a 更大，小于 0 表示 b 更大，NaN 表示不能比较
 */
export const compare = (a: unknown, b: unknown): number => {
	// 都是数字时直接相减，符号与精确比较一致
	if (typeof a === 'number' && typeof b === 'number') return a - b;

	const aligned = align(a, b);
	return aligned ? Number(aligned.left - aligned.right) : Number(a) - Number(b);
};

/**
 * 精确相加、相减
 * @param a ~
 * @param b ~
 * @param sign 1 为加，-1 为减
 * @returns 数字；数字存不下时为文字；有一方是 Infinity 或非数字时为 NaN
 */
export const add = (a: unknown, b: unknown, sign: 1 | -1 = 1): number | string => {
	const aligned = align(a, b);
	if (!aligned) return NaN;

	const { left, right, scale } = aligned;
	const sum = left + right * BigInt(sign);
	const negative = sum < 0;
	const digits = (negative ? -sum : sum).toString().padStart(scale + 1, '0');
	const point = digits.length - scale;
	const fraction = digits.slice(point).replace(/0+$/, '');
	const text = (negative ? '-' : '') + digits.slice(0, point) + (fraction && `.${fraction}`);

	return String(expand(Number(text))) === text ? Number(text) : text;
};
