import type { ExtractPropTypes, PropType } from 'vue';
import type { MenuKeyValue, MenuOption, MenuPopoverOptions, MenuType, MenuValue } from './types';

export const props = {
	// 选中项；传了就以它为准，没传时由组件记录
	modelValue: [String, Number] as PropType<MenuValue>,
	data: {
		type: Array as PropType<MenuOption[]>,
		default: () => ([])
	},
	type: {
		type: String as PropType<MenuType>,
		default: 'inline',
		validator: (v: string) => /^(inline|popover|horizontal)$/.test(v)
	},
	// 只显示图标，分支改为弹出面板；不传时跟随所在的 LayoutSidebar
	collapsed: {
		type: Boolean,
		default: void 0
	},
	// 展开的分支；传了就以它为准，没传时由组件记录
	expandedValues: Array as PropType<MenuValue[]>,
	defaultExpandAll: {
		type: Boolean,
		default: false
	},
	// 同级只展开一个
	accordion: {
		type: Boolean,
		default: false
	},
	// 为 false 时分支始终展开，标题不可点；选项上的同名字段优先
	collapsible: {
		type: Boolean,
		default: true
	},
	// 下级列表的列数
	columns: {
		type: Number,
		default: 1
	},
	indent: {
		type: Number,
		default: 16
	},
	// 底色贴到两侧边缘：没有四周留白、行间距与圆角
	flush: {
		type: Boolean,
		default: false
	},
	// 原地展开的下级左侧显示引导线；flush 时不显示
	showLine: {
		type: Boolean,
		default: false
	},
	// #extra 何时显示。hover：该行悬停、聚焦、选中，或其中的菜单打开时，平时不占宽度；触屏始终显示
	showExtra: {
		type: String as PropType<'always' | 'hover'>,
		default: 'always',
		validator: (v: string) => /^(always|hover)$/.test(v)
	},
	// 透传给弹出面板的 Popover；选项上的同名字段优先
	popoverOptions: Object as PropType<MenuPopoverOptions>,
	// data 的字段映射
	keyValue: Object as PropType<MenuKeyValue>
};
export type Props = ExtractPropTypes<typeof props>;
