export type AuditMode = 'light' | 'dark' | 'system';
export type ParameterKind = 'color' | 'shadow' | 'dimension';
export interface ThemeParameter {
	name: string;
	mode: 'shared' | 'paired';
	kind: ParameterKind;
	light: string;
	dark: string;
	rules: { light?: ThemeRule; dark?: ThemeRule };
}
export interface ThemeChanges {
	shared: Record<string, string>;
	light: Record<string, string>;
	dark: Record<string, string>;
}
export const STORAGE_KEY = 'vc:theme-audit:v2';
export const createChanges = (): ThemeChanges => ({
	shared: {},
	light: {},
	dark: {}
});

// 派生规则（$theme-derived）：由输入变量按占比与另一个颜色混合，占比 1 即输入本身
export interface ThemeRule {
	input: string;
	percent: number;
	color: string;
	// color 引用另一个参数时
	reference?: ThemeParameter;
}

const INPUT_PREFIX = 'theme-';

// 主题输入的名称，按展示顺序
export const INPUT_LABELS: Record<string, string> = {
	'theme-primary': '主色',
	'theme-success': '成功色',
	'theme-warning': '警告色',
	'theme-error': '错误色',
	'theme-black': '暗色底色'
};

// 主题输入变量（--vc-theme-*）：同样按参数编辑，默认值为空即不设置
export const INPUTS = Object.keys(INPUT_LABELS).map((name): ThemeParameter => ({
	name, mode: 'shared', kind: 'color', light: '', dark: '', rules: {}
}));

// 改动存放的位置：共用的参数不分亮暗
export const getBucket = (parameter: ThemeParameter, mode: 'light' | 'dark') => parameter.mode === 'shared' ? 'shared' : mode;

const readRule = (value?: string): ThemeRule | undefined => {
	if (!value) return;
	const [input, percent, color = ''] = value.split(/,\s*/);
	return { input: `${INPUT_PREFIX}${input}`, percent: parseFloat(percent) / 100, color };
};

export const readParameters = (exports: Record<string, string>): ThemeParameter[] => {
	const parameters = Object.keys(exports).filter(key => key.endsWith('__mode')).map((key): ThemeParameter => {
		const name = key.slice(0, -6);
		return {
			name,
			mode: exports[key] as ThemeParameter['mode'],
			kind: exports[`${name}__kind`] as ParameterKind,
			light: exports[`${name}__light`],
			dark: exports[`${name}__dark`],
			rules: {
				light: readRule(exports[`${name}__light-rule`]),
				dark: readRule(exports[`${name}__dark-rule`])
			}
		};
	});
	for (const rule of parameters.flatMap(({ rules }) => [rules.light, rules.dark])) {
		const name = rule?.color.match(/^var\(--vc-(.+)\)$/)?.[1];
		if (name) rule!.reference = parameters.find(parameter => parameter.name === name);
	}
	return parameters;
};

let colorContext: CanvasRenderingContext2D | null | undefined;

// 具名色等交给浏览器规范化为 hex / rgba；没有 DOM 时原样返回
const normalizeName = (value: string) => {
	if (typeof document === 'undefined') return value;
	colorContext ??= document.createElement('canvas').getContext('2d');
	if (!colorContext) return value;
	colorContext.fillStyle = '#000';
	colorContext.fillStyle = value;
	return colorContext.fillStyle;
};

type Channels = [red: number, green: number, blue: number, alpha: number];

const parseChannels = (value: string): Channels | undefined => {
	const hex = value.match(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i)?.[1];
	if (hex) {
		const bytes = (hex.length < 6 ? hex.replace(/./g, '$&$&') : hex).match(/../g)!.map(byte => parseInt(byte, 16));
		return [bytes[0], bytes[1], bytes[2], (bytes[3] ?? 255) / 255];
	}
	const parts = value.match(/^rgba?\(([\d.%\s,/]+)\)$/i)?.[1].split(/[\s,/]+/).filter(Boolean);
	if (!parts || parts.length < 3) return;
	const channel = (part: string, max: number) => part.endsWith('%') ? parseFloat(part) / 100 * max : parseFloat(part);
	return [channel(parts[0], 255), channel(parts[1], 255), channel(parts[2], 255), channel(parts[3] ?? '1', 1)];
};

const toChannels = (value: string): Channels => {
	if (value === 'transparent') return [0, 0, 0, 0];
	return parseChannels(value) || parseChannels(normalizeName(value)) || [0, 0, 0, 1];
};

const formatChannels = ([red, green, blue, alpha]: Channels) => {
	const bytes = [red, green, blue].map(Math.round);
	return alpha < 1
		? `rgba(${bytes.join(', ')}, ${Math.round(alpha * 100) / 100})`
		: `#${bytes.map(byte => byte.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

// 不透明为 hex，半透明为 rgba()；空值不处理
export const formatColor = (value: string) => value && formatChannels(toChannels(value));

// 与 CSS 的 color-mix(in srgb, …) 相同：按透明度预乘后混合
export const mixColor = (value: string, percent: number, other: string) => {
	const a = toChannels(value);
	const b = toChannels(other);
	const alpha = a[3] * percent + b[3] * (1 - percent);
	const [red, green, blue] = [0, 1, 2].map(index => alpha
		? (a[index] * a[3] * percent + b[index] * b[3] * (1 - percent)) / alpha
		: 0);
	return formatChannels([red, green, blue, alpha]);
};

export const parameterProperty = ({ name, kind }: ThemeParameter) => {
	if (kind === 'color') return 'color';
	if (kind === 'shadow') return 'box-shadow';
	if (name.startsWith('font-size')) return 'font-size';
	if (name.startsWith('line-height')) return 'line-height';
	return 'border-radius';
};

export const validValue = (
	parameter: ThemeParameter,
	value: string,
	supports: (property: string, value: string) => boolean = CSS.supports.bind(CSS)
) => {
	// 默认为空的（主题输入）可以清空
	if (!value.trim()) return !parameter.light;
	// 导出的是具体 Sass 值，不接受样式注入或依赖其他变量的表达式。
	return !/[;{}]|\/\*|\*\//.test(value)
		&& !/\b(var|url|color-mix)\s*\(|^(inherit|initial|unset|revert|currentcolor)$/i.test(value.trim())
		&& supports(parameterProperty(parameter),
			value.trim());
};

// 没有单独设置时的值：设置了输入变量则为派生的结果，否则为默认值
const inheritedValue = (parameter: ThemeParameter, changes: ThemeChanges, mode: 'light' | 'dark'): string => {
	const rule = parameter.rules[mode];
	const input = rule && changes.shared[rule.input];
	if (!input) return parameter[mode];
	return rule.percent === 1
		? input
		: mixColor(input, rule.percent, rule.reference ? parameterValue(rule.reference, changes, mode) : rule.color);
};

export const isOverridden = (parameter: ThemeParameter, changes: ThemeChanges, mode: 'light' | 'dark') => {
	return parameter.name in changes[getBucket(parameter, mode)];
};

export const parameterValue = (parameter: ThemeParameter, changes: ThemeChanges, mode: 'light' | 'dark'): string => {
	return changes[getBucket(parameter, mode)][parameter.name] ?? inheritedValue(parameter, changes, mode);
};

export const setParameter = (parameter: ThemeParameter, changes: ThemeChanges, mode: 'light' | 'dark', value: string) => {
	const bucket = getBucket(parameter, mode);
	const normalized = value.trim();
	if (normalized === inheritedValue(parameter, changes, mode)) delete changes[bucket][parameter.name];
	else changes[bucket][parameter.name] = normalized;
};

export const restoreParameter = (parameter: ThemeParameter, changes: ThemeChanges) => {
	delete changes.shared[parameter.name];
	delete changes.light[parameter.name];
	delete changes.dark[parameter.name];
};

export const readSaved = (
	raw: string | null,
	parameters: ThemeParameter[],
	supports: (property: string, value: string) => boolean
) => {
	const changes = createChanges();
	let mode: AuditMode = 'light';
	try {
		const saved = JSON.parse(raw || '{}');
		if (['light', 'dark', 'system'].includes(saved.mode)) mode = saved.mode;
		// 先读输入变量：其余参数是否单独设置，要与派生的结果比较
		for (const parameter of [...INPUTS, ...parameters]) {
			const buckets = parameter.mode === 'shared' ? ['shared'] as const : ['light', 'dark'] as const;
			for (const bucket of buckets) {
				const value = saved.changes?.[bucket]?.[parameter.name];
				if (typeof value === 'string' && validValue(parameter,
					value,
					supports)) {
					setParameter(parameter,
						changes,
						bucket === 'shared' ? 'light' : bucket,
						value);
				}
			}
		}
	} catch {
		// 本地存储损坏时恢复默认，保留 demo 的可用性。
	}
	return {
		mode,
		changes
	};
};

// 完整的 $theme：设置了输入变量时写入派生后的具体值，不再依赖 --vc-theme-*
export const exportScss = (parameters: ThemeParameter[], changes: ThemeChanges) => {
	const rows = parameters.map((parameter) => {
		const light = parameterValue(parameter,
			changes,
			'light');
		const dark = parameterValue(parameter,
			changes,
			'dark');
		// 多层阴影以逗号分隔，在 map 里要加括号
		const wrap = (value: string) => parameter.kind === 'shadow' ? `(${value})` : value;
		return `\t${parameter.name}: ${light === dark ? wrap(light) : `(light: ${wrap(light)}, dark: ${wrap(dark)})`},`;
	});
	return `$theme: (\n${rows.join('\n')}\n) !default;`;
};

/**
 * 只输出改动：输入变量写在 html 上，由组件库派生；单独设置的参数覆盖派生的结果
 * @param parameters 全部参数
 * @param changes 改动
 * @param scope 限定的范围，预览时使用；不传为全局
 * @returns CSS，没有改动时为空字符串
 */
export const exportCss = (parameters: ThemeParameter[], changes: ThemeChanges, scope = '') => {
	const system = scope ? `${scope}:not([data-vc-theme])` : ':root';
	const forced = (mode = '') => `${scope}[data-vc-theme${mode && `="${mode}"`}]`;
	const block = (selector: string, items: ThemeParameter[], bucket: keyof ThemeChanges, media = '') => {
		const indent = media && '\t';
		const rows = items
			.filter(({ name }) => name in changes[bucket])
			.map(({ name }) => `${indent}\t--vc-${name}: ${changes[bucket][name]};\n`);
		if (!rows.length) return '';
		const rule = `${indent}${selector} {\n${rows.join('')}${indent}}`;
		return media ? `@media (prefers-color-scheme: ${media}) {\n${rule}\n}` : rule;
	};
	return [
		block('html', INPUTS, 'shared'),
		block(`${system},\n${forced()}`, parameters, 'shared'),
		block(system, parameters, 'light', 'light'),
		block(system, parameters, 'dark', 'dark'),
		block(forced('light'), parameters, 'light'),
		block(forced('dark'), parameters, 'dark')
	].filter(Boolean).join('\n\n');
};
