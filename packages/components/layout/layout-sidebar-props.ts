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
	// 显示内置的收起按钮
	collapsible: {
		type: Boolean,
		default: false
	},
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
