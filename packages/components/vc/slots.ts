import type { SlotsType } from 'vue';

/**
 * 只有默认插槽、且没有参数的组件的 slots 选项
 */
export type DefaultSlots = SlotsType<{ default?: () => any }>;
