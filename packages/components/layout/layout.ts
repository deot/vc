import { defineComponent, h } from 'vue';
import { props as layoutProps } from './layout-props';
import type { DefaultSlots } from '../_internal/slots';

// 只有标签可配的分区：排列、分割线由样式处理
const createSection = (name: string, tag: string) => defineComponent({
	name,
	props: {
		tag: {
			type: String,
			default: tag
		}
	},
	slots: Object as DefaultSlots,
	setup(props, { slots }) {
		return () => h(props.tag, { class: name }, slots.default?.());
	}
});

/**
 * 直接子级有 LayoutSidebar 时左右排列，否则上下排列（样式用 :has() 判断，服务端首屏即为最终结果）
 */
export const Layout = /* @__PURE__ */ defineComponent({
	name: 'vc-layout',
	props: layoutProps,
	slots: Object as DefaultSlots,
	setup(props, { slots }) {
		return () => {
			const { tag, type, fullscreen } = props;
			return h(tag, { class: ['vc-layout', { [`is-${type}`]: type !== 'default', 'is-fullscreen': fullscreen }] }, slots.default?.());
		};
	}
});
export const LayoutHeader = /* @__PURE__ */ createSection('vc-layout-header', 'header');
export const LayoutFooter = /* @__PURE__ */ createSection('vc-layout-footer', 'footer');
