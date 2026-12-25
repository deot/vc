import { isEmpty } from '../customer/utils';
import { VcInstance } from '../vc/instance';
import type { Props } from './tag-props';

// 自动取色的顺序不要调整，否则已有编码的颜色会变
const PALETTE = ['blue', 'cyan', 'green', 'lime', 'yellow', 'orange', 'red', 'pink', 'purple'];

// 预设颜色：输出类名 is-<名称>；除 default（中性灰，即基础样式）外，style.scss 的 $colors 都有对应的颜色
export const PRESETS = new Set(['default', 'primary', 'success', 'warning', 'error', 'white', ...PALETTE]);

// 同一编码始终得到同一颜色
const getAutoName = (value: Props['value']) => {
	if (isEmpty(value)) return 'default';
	const text = String(value);
	let hash = 0;
	for (let i = 0; i < text.length; i++) {
		hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
	}
	return PALETTE[hash % PALETTE.length];
};

/**
 * 颜色名称：直接指定的 color 优先，否则由 options 按 value 匹配，匹配不到时为 default
 * @param props ~
 * @returns 名称，也用于在 label、icon、color 的对象中取值
 */
const getColorName = (props: Pick<Props, 'color' | 'options' | 'value'>): string => {
	const { color, options, value } = props;
	let name = 'default';
	if (typeof color === 'string' && color && color !== 'default') {
		name = color;
	} else if (typeof options === 'function') {
		name = options(value) || name;
	} else if (options && !isEmpty(value)) {
		// 接口返回的状态可能是数字也可能是字符串，视为相同
		const text = String(value);
		name = Object.keys(options).find(key => options[key]?.some(i => String(i) === text)) || name;
	}
	return name === 'auto' ? getAutoName(value) : name;
};

export interface ResolvedColor {
	name: string;
	// 样式类 is-<preset>；为空时颜色写在 style 中
	preset?: string;
	style?: Record<string, string>;
	icon?: string;
}

/**
 * 颜色优先级：color > VcInstance 的 Tag.colors > 预设 > 当作 CSS 颜色
 * @param props ~
 * @returns ~
 */
export const resolveColor = (props: Pick<Props, 'color' | 'options' | 'value'>): ResolvedColor => {
	const { color } = props;
	const name = getColorName(props);
	const own = Array.isArray(color)
		? color
		: (color && typeof color === 'object' ? color[name] : void 0);
	const current = own || VcInstance.options.Tag?.colors?.[name] || name;

	if (typeof current === 'string') {
		return PRESETS.has(current)
			? { name, preset: current }
			: { name, style: { '--vc-tag-color': current } };
	}

	const [background, text, icon] = current;
	const style: Record<string, string> = {};
	if (background) style['--vc-tag-background'] = background;
	if (text) {
		style['--vc-tag-color'] = text;
		style['--vc-tag-text-color'] = text;
	}
	return { name, style, icon };
};
