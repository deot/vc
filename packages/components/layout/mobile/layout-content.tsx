import { defineComponent } from 'vue';
import { props as layoutContentProps } from '../layout-content-props';
import { useLayoutContent } from '../use-layout-content';
import { MScroller } from '../../scroller/index.m';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-layout-content';

/**
 * 移动端内容区：同 LayoutContent，由 MScroller 滚动（触摸设备没有悬停，使用原生滚动条）
 */
export const MLayoutContent = defineComponent({
	name: COMPONENT_NAME,
	props: layoutContentProps,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useLayoutContent(props, context, { mobile: true, Scroller: MScroller });
	}
});
