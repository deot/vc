import type { Props } from './badge-props';

// 选项里的徽标：数字、字符串为 value；true 为圆点；对象透传给 Badge
export type BadgeContent = number | string | boolean | Partial<Props>;

/**
 * 选项里的徽标转为 Badge 的属性；没有徽标时为空对象
 * @param badge ~
 * @returns ~
 */
export const toBadgeProps = (badge?: BadgeContent): Partial<Props> => {
	if (badge === true) return { dot: true };
	if (typeof badge === 'number' || typeof badge === 'string') return { value: badge };
	return badge || {};
};
