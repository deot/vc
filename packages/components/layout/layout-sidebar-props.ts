import type { ExtractPropTypes, PropType } from 'vue';
import type { Props as ScrollerProps } from '../scroller/scroller-props';

export const props = {
	tag: {
		type: String,
		default: 'aside'
	},
	// 传了就以它为准，没传时由组件记录，初始展开
	collapsed: {
		type: Boolean,
		default: void 0
	},
	// resizable 时为起始值，之后以拖动结果为准，外部再改变时跟随
	width: {
		type: [Number, String] as PropType<number | string>,
		default: 200
	},
	// 为 0 时完全隐藏：内容按原宽裁切、不可聚焦
	collapsedWidth: {
		type: [Number, String] as PropType<number | string>,
		default: 48
	},
	// 所在 Layout 的宽度（px）小于它时自动收起，恢复后展开；只在跨过时触发
	breakpoint: Number,
	// 显示内置的收起按钮，侧栏内侧的边也可以点
	collapsible: {
		type: Boolean,
		default: false
	},
	// 拖动侧栏内侧的边调整宽度；同时可收起时，拖过 minWidth 的一半即收起，收起后向外拖则展开
	resizable: {
		type: Boolean,
		default: false
	},
	// 拖动的范围（px），另受所在 Layout 的宽度限制
	minWidth: {
		type: Number,
		default: 160
	},
	maxWidth: {
		type: Number,
		default: 480
	},
	// 收起或展开的快捷键，如 'mod+b'（写法同 Keyboard.on）；焦点在输入框、编辑器里时不响应
	shortcut: String,
	// 在内容的哪一侧：决定分割线的位置与收起按钮的箭头方向
	placement: {
		type: String as PropType<'left' | 'right'>,
		default: 'left',
		validator: (v: string) => /^(left|right)$/.test(v)
	},
	// 默认插槽由内置的 Scroller 滚动，#header、#footer 固定
	scrollable: {
		type: Boolean,
		default: true
	},
	// 内置 Scroller 的属性
	scrollerOptions: Object as PropType<Partial<ScrollerProps>>
};
export type Props = ExtractPropTypes<typeof props>;
