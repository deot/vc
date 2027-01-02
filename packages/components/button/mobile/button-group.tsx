import { defineComponent } from 'vue';
import { props as buttonGroupProps } from '../button-group-props';
import { useButtonGroup } from '../use-button-group';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-button-group';

/**
 * 移动端按钮组：同 ButtonGroup，根节点另有标记类 vcm-button-group，尺寸由组内的 MButton 决定
 */
export const MButtonGroup = defineComponent({
	name: COMPONENT_NAME,
	props: buttonGroupProps,
	slots: Object as DefaultSlots,
	setup(props, context) {
		return useButtonGroup(props, context, { mobile: true });
	}
});
