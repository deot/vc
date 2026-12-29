import { watch } from 'vue';
import type { Ref } from 'vue';
import { Resize } from '@deot/helper-resize';
import type { Nullable } from '@deot/helper-shared';

/**
 * 观察元素的高度，变化时回调（宽度变化不触发）；元素不存在时高度为 0，出现与移除也算变化。
 * 节点重建（如 affix 启用 / 禁用）时重新绑定，并视为重新出现：新节点高度相同也回调；卸载时解绑
 * @param target 元素
 * @param onChange 高度变化的回调
 */
export const useHeightObserver = (target: Ref<Nullable<HTMLElement>>, onChange: () => void) => {
	let height = 0;
	const handleResize = () => {
		const current = target.value?.offsetHeight || 0;
		if (current === height) return;
		height = current;
		onChange();
	};

	watch(
		target,
		(el, _, onCleanup) => {
			el && (height = 0);
			handleResize();
			if (!el) return;
			Resize.on(el, handleResize);
			onCleanup(() => Resize.off(el, handleResize));
		},
		{ flush: 'post' }
	);
};
