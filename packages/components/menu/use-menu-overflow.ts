import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { Resize } from '@deot/helper-resize';
import { getPadding } from '../scroller/utils';

const SHARED = { shared: true };

/**
 * 横向菜单放得下几项：各项始终在布局里（放不下的不可见），宽度随时可量，文字变化时也不需要先全部显示再量
 * 列表的最后一个子元素是“更多”
 * @param list 列表
 * @param isEnabled 是否横向
 * @returns 能显示的项数；全部放得下时为 Infinity
 */
export const useMenuOverflow = (list: Ref<HTMLElement | undefined>, isEnabled: () => boolean) => {
	const count = ref(Infinity);

	const measure = () => {
		const el = list.value;
		const root = el?.parentElement;
		if (!el || !root) return;
		const [, right, , left] = getPadding(root);
		const max = root.clientWidth - left - right;
		const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0;
		const widths = Array.from(el.children, item => (item as HTMLElement).offsetWidth + gap);
		const more = widths.pop() || 0;
		// 末尾不留间距
		if (widths.reduce((total, width) => total + width, -gap) <= max) {
			count.value = Infinity;
			return;
		}
		let total = more - gap;
		const index = widths.findIndex(width => (total += width) > max);
		count.value = Math.max(index, 0);
	};

	const unbind = () => Resize.disconnect(measure);
	const bind = () => {
		unbind();
		count.value = Infinity;
		if (!isEnabled() || !list.value) return;
		// 列表按内容撑开：任一项的宽度变化都会反映到它上面
		[list.value.parentElement!, list.value].forEach(el => Resize.on(el, measure, SHARED));
	};

	onMounted(bind);
	watch(isEnabled, bind, { flush: 'post' });
	onBeforeUnmount(unbind);

	return count;
};
