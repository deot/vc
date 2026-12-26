import { getCurrentInstance } from 'vue';
import { VcInstance } from '../vc';
import { useLocale } from '../locale';
import { isCustomerData } from './utils';
import type { CustomerContent, EmptyName } from './types';

interface Owner {
	emptyText?: CustomerContent;
}

interface Slots {
	empty?: () => any;
}

interface Options {
	name: EmptyName;
	mobile?: boolean;
	// 有搜索词：没有内容是因为搜不到
	isSearching?: () => boolean;
}

/**
 * 空状态的内容：empty 插槽 → emptyText（空字符串有效）→ 全局的 renderEmpty → 内置文案
 * @param props 组件的 emptyText
 * @param slots 组件的 empty 插槽
 * @param options ~
 * @returns 取内容的函数，结果交给 Customer 渲染；只在确实为空时调用
 */
export const useEmpty = (
	props: Owner,
	slots: Slots,
	options: Options
) => {
	const { name, mobile = false, isSearching } = options;
	const { t } = useLocale();
	const instance = getCurrentInstance()!;

	return (): CustomerContent => {
		const own = slots.empty || props.emptyText;
		if (own !== void 0 && own !== null) return own;

		const type = isSearching?.() ? 'noMatch' : 'empty';
		const content = VcInstance.options.renderEmpty?.({ name, type, mobile, instance });
		if (content === void 0) {
			if (type === 'noMatch') return t(`vc.${name}.noMatch`);
			// TreeSelect 没有自己的文案，沿用 Tree 的
			return t(`vc.${name === 'TreeSelect' ? 'Tree' : name}.emptyText`);
		}
		// VNode、null 等由函数返回，Customer 原样渲染
		return typeof content === 'string' || typeof content === 'number' || isCustomerData(content) ? content : () => content;
	};
};
