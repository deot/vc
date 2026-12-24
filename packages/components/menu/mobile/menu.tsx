import { defineComponent } from 'vue';
import { props as menuProps } from './menu-props';
import { useMenu, emits } from '../use-menu';
import type { MobileSlots } from '../use-menu';

const COMPONENT_NAME = 'vcm-menu';

/**
 * 移动端菜单：只有原地展开，尺寸随 --vc-rem 缩放（750 稿）；没有弹出面板相关的属性、插槽，其余与 Menu 相同
 */
export const MMenu = defineComponent({
	name: COMPONENT_NAME,
	props: menuProps,
	emits,
	slots: Object as MobileSlots,
	setup(props, context) {
		return useMenu(props, context, { mobile: true });
	}
});
