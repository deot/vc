export const GROUPS = [
	{
		id: 'general',
		label: '通用',
		names: ['Button', 'FloatButton', 'Icon', 'Scroller', 'Text']
	},
	{
		id: 'layout',
		label: '布局',
		names: ['Affix', 'Divider', 'Grid', 'Layout', 'Splitter']
	},
	{
		id: 'navigation',
		label: '导航',
		names: ['BackTop', 'Breadcrumb', 'Dropdown', 'IndexBar', 'Menu', 'NavBar', 'Pagination', 'Steps', 'TabBar', 'Tabs', 'Tour']
	},
	{
		id: 'entry',
		label: '数据录入',
		names: [
			'Artboard', 'AutoComplete', 'Cascader', 'Checkbox', 'ColorPicker', 'DatePicker', 'Editor', 'Form', 'ImageCrop', 'Input',
			'Mention', 'Picker', 'Radio', 'Rate', 'Select', 'Slider', 'SortList', 'Switch', 'Textarea', 'TimePicker', 'Upload', 'UploadPicker',
			'VirtualKeyboard'
		]
	},
	{
		id: 'display',
		label: '数据展示',
		names: [
			'Badge', 'Calendar', 'Card', 'Carousel', 'Chart', 'Collapse', 'Countdown', 'Counter', 'Descriptions', 'FilePreview', 'Image',
			'ImageProcessor', 'List', 'Marquee', 'Popover', 'Progress', 'RecycleList', 'Table', 'Tag', 'Timeline', 'Tree'
		]
	},
	{
		id: 'feedback',
		label: '反馈',
		names: [
			'ActionSheet', 'Alert', 'Drawer', 'Message', 'Modal', 'Notice', 'Popconfirm', 'Result', 'Skeleton', 'Spin', 'SwipeAction',
			'Toast', 'Watermark'
		]
	},
	{
		id: 'utilities',
		label: '辅助',
		names: [
			'Clipboard', 'Customer', 'Debounce', 'Defer', 'Expand', 'Fragment', 'Gesture', 'Intersection', 'Popup', 'Portal',
			'Print', 'Resizer', 'Snapshot', 'Transition'
		]
	}
] as const;

export type AuditComponentName = typeof GROUPS[number]['names'][number] | 'Theme';
export const COMPONENT_COUNT = GROUPS.reduce((total, group) => total + group.names.length, 1);
export const MOBILE_COMPONENTS = new Set<AuditComponentName>([
	'Input', 'Textarea', 'Checkbox', 'Radio', 'Switch',
	'Picker', 'DatePicker', 'Form', 'List', 'Tabs', 'Carousel', 'UploadPicker',
	'SortList', 'Modal', 'ActionSheet', 'Toast', 'SwipeAction', 'NavBar', 'TabBar', 'AutoComplete', 'Mention', 'Calendar', 'Menu',
	'VirtualKeyboard'
]);

export const MOBILE_ONLY = new Set<AuditComponentName>([
	'Picker', 'List', 'ActionSheet', 'Toast', 'SwipeAction', 'NavBar', 'TabBar', 'VirtualKeyboard'
]);

// 内容较宽的卡片占两列
export const WIDE_COMPONENTS = new Set<AuditComponentName>(['Button', 'Tabs', 'Table', 'Calendar', 'Editor', 'Layout']);

// 两列宽的卡片里桌面端与移动端左右并排；Calendar 的桌面端需要整个宽度，仍上下排列
export const SPLIT_COMPONENTS = new Set<AuditComponentName>(['Tabs']);
