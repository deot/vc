type SeparatedOptions = {
	separator: string;
	decimal: string;
};
export const separated2value = (value: string | number, options: SeparatedOptions) => {
	if (typeof value === 'number' || typeof value !== 'string') return value;
	const escapeRegExp = (s: string) => s.replace(/([.,'  ])/g, '\\$1');
	const sep = escapeRegExp(options.separator);
	const dec = escapeRegExp(options.decimal);
	const num = (value || '').replace(new RegExp(sep, 'g'), '').replace(new RegExp(dec, 'g'), '.');
	return parseFloat(num);
};

/**
 * 整数部分按千分位分组（Counter / InputNumber 共用）
 * @param integer 整数部分，可带开头的负号，不含小数
 * @param separator 分隔符，空字符串时不分组
 * @returns 分组后的文字
 */
export const separate = (integer: string, separator: string) => {
	return separator ? integer.replace(/\B(?=(\d{3})+$)/g, () => separator) : integer;
};

type ValueOptions = {
	precision: number;
	decimal: string;
	separator: string;
	zeroless?: boolean;
	numerals?: string[];
};
export const value2separated = (value: string | number, options: ValueOptions) => {
	const num = typeof value === 'number' ? value : parseFloat(value);
	if (value === '' || Number.isNaN(num)) {
		return {
			negative: '',
			integer: '',
			decimal: '',
			separated: '',
			float: '',
			value: ''
		};
	};
	const negative = (num < 0) ? '-' : '';

	let [integer, decimal = ''] = `${Math.abs(num)}`.split('.');
	let separated = separate(integer, options.separator);

	const precision$ = options.zeroless ? Math.min(options.precision, decimal.length) : options.precision;
	if (precision$) {
		decimal = decimal.slice(0, precision$).padEnd(precision$, '0');
	} else {
		decimal = '';
	}

	if (options?.numerals?.length) {
		separated = separated.replace(/[0-9]/g, w => options.numerals![+w]);
		decimal = decimal.replace(/[0-9]/g, w => options.numerals![+w]);
	}

	const _decimal = decimal ? options.decimal + decimal : '';
	return {
		negative,
		integer,
		decimal,
		separated,
		float: `${negative}${integer}${_decimal}`,
		value: `${negative}${separated}${_decimal}`
	};
};
