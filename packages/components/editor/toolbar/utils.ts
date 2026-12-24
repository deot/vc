import type { PickerType } from '../../upload-picker/types';
import type { IconName } from '../../icon/icon-names';
import { defaults, toolbarDefaultsMap } from '../default-options';

export type FormatValue = string | number | boolean;

// 选区的格式：格式名 → 取值，见 EditorHandle.getFormats
export type Formats = Record<string, any>;

// 弹出输入框的工具：链接、嵌入视频地址、公式
export type PromptMode = 'link' | 'video' | 'formula';

export type ToolbarItem
	= | { type: 'button'; name: string; value?: FormatValue }
		| { type: 'select'; name: string; options: FormatValue[] }
		| { type: 'color'; name: 'color' | 'background'; options: FormatValue[] }
		| { type: 'upload'; value: PickerType }
		| { type: 'prompt'; name: PromptMode }
		| { type: 'action'; name: 'undo' | 'redo' };

const PROMPTS = ['link', 'video', 'formula'];
const ACTIONS = ['undo', 'redo'];
const COLORS = ['color', 'background'];

/**
 * 选择项的取值：'selected' 与空值表示默认（清除该格式），统一为 false
 * @param values 配置的取值
 * @returns ~
 */
const toOptions = (values: any[]): FormatValue[] => values.map(value => (value === 'selected' || !value ? false : value));

const toItem = (item: any): ToolbarItem | undefined => {
	if (typeof item === 'string') {
		if (item.startsWith('upload/')) return { type: 'upload', value: item.split('/')[1] as PickerType };
		if (ACTIONS.includes(item)) return { type: 'action', name: item as any };
		if (PROMPTS.includes(item)) return { type: 'prompt', name: item as PromptMode };
		// 内置图片按钮走上传，不插入 base64
		if (item === 'image') return { type: 'upload', value: 'image' };
		if (!toolbarDefaultsMap[item]) return { type: 'button', name: item };
		item = { [item]: toolbarDefaultsMap[item] };
	}
	if (!item || typeof item !== 'object') return;
	const [name, value] = Object.entries<any>(item)[0] || [];
	if (!name) return;
	if (Array.isArray(value)) {
		const options = toOptions(value.length ? value : (toolbarDefaultsMap[name] || []));
		return COLORS.includes(name)
			? { type: 'color', name: name as any, options }
			: { type: 'select', name, options };
	}
	return { type: 'button', name, value };
};

/**
 * 解析 options.toolbar：数组或 { container: [...] }；
 * 顶层的数组为一组，相邻的散项合成一组
 * @param toolbar ~
 * @returns 分组后的工具
 */
export const parseToolbar = (toolbar: any): ToolbarItem[][] => {
	const source = Array.isArray(toolbar)
		? toolbar
		: Array.isArray(toolbar?.container) ? toolbar.container : defaults.toolbar;
	const groups: ToolbarItem[][] = [];
	let loose: ToolbarItem[] | undefined;
	source.forEach((entry: any) => {
		if (Array.isArray(entry)) {
			loose = undefined;
			const group = entry.flat(Infinity).map(toItem).filter(Boolean) as ToolbarItem[];
			group.length && groups.push(group);
			return;
		}
		const item = toItem(entry);
		if (!item) return;
		if (!loose) groups.push(loose = []);
		loose.push(item);
	});
	return groups;
};

/**
 * 去掉编辑器不支持的工具；选择项去掉不支持的取值。撤销、重做是句柄必须实现的，不询问
 * @param groups 分组后的工具
 * @param supports 见 EditorHandle；不提供时全部保留
 * @returns ~
 */
export const filterToolbar = (groups: ToolbarItem[][], supports?: (name: string, value?: any) => boolean): ToolbarItem[][] => {
	if (!supports) return groups;
	const filter = (item: ToolbarItem): ToolbarItem | undefined => {
		switch (item.type) {
			case 'upload':
				return supports(`upload/${item.value}`) ? item : undefined;
			case 'button':
				return supports(item.name, item.value) ? item : undefined;
			case 'select':
			case 'color': {
				if (!supports(item.name)) return;
				const options = item.options.filter(option => option === false || supports(item.name, option));
				return options.some(Boolean) ? { ...item, options } : undefined;
			}
			case 'prompt':
				return supports(item.name) ? item : undefined;
			default:
				return item;
		}
	};
	return groups
		.map(group => group.map(filter).filter(Boolean) as ToolbarItem[])
		.filter(group => group.length);
};

/**
 * 格式是否处于某个取值；不带取值时只看有没有（如代码块的取值为语言名 plain）
 * @param formats 选区的格式
 * @param name 格式名
 * @param value 取值
 * @returns ~
 */
export const isFormatActive = (formats: Formats, name: string, value?: FormatValue) => (
	value === undefined ? !!formats[name] : String(formats[name]) === String(value)
);

// 图标：格式名 → 图标类型；带取值的按钮按取值区分
const ICONS: Record<string, IconName | Record<string, IconName>> = {
	'bold': 'bold',
	'italic': 'italic',
	'underline': 'underline',
	'strike': 'strike',
	'blockquote': 'blockquote',
	'code': 'code',
	'code-block': 'code-block',
	'header': { 1: 'header-1', 2: 'header-2' },
	'list': { ordered: 'list-order', bullet: 'list-bullet', check: 'list-check' },
	'script': { sub: 'subscript', super: 'superscript' },
	'indent': { '+1': 'indent', '-1': 'outdent' },
	'direction': { rtl: 'right-to-left' },
	'align': { false: 'align-left', center: 'align-center', right: 'align-right', justify: 'align-justify' },
	'clean': 'clear-format',
	'link': 'link',
	'video': 'video',
	'formula': 'formula',
	'undo': 'undo',
	'redo': 'redo',
	'color': 'font-color',
	'background': 'background-color'
};

export const UPLOAD_ICONS: Record<string, IconName> = {
	image: 'image',
	video: 'video',
	file: 'file',
	audio: 'file'
};

export const getIcon = (name: string, value?: FormatValue) => {
	const icon = ICONS[name];
	return typeof icon === 'object' ? icon[String(value ?? false)] : icon;
};
