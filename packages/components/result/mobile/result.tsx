import { defineComponent } from 'vue';
import { props as resultProps } from '../result-props';
import { useResult } from '../use-result';
import type { Slots } from '../use-result';

const COMPONENT_NAME = 'vcm-result';

/**
 * 移动端结果页：属性、插槽与 Result 相同，根节点另有标记类 vcm-result，尺寸随 --vc-rem 缩放（750 稿）
 */
export const MResult = defineComponent({
	name: COMPONENT_NAME,
	props: resultProps,
	slots: Object as Slots,
	setup(props, context) {
		return useResult(props, context, { mobile: true });
	}
});
