import { computed, getCurrentInstance, shallowRef } from 'vue';
import type { ComputedRef } from 'vue';
import { kebabCase } from 'lodash-es';

/**
 * 受控状态：传了属性就始终以传入的为准，修改只是请求（由调用方 emit），外部不写回就不变；没传时由组件自己记录
 * 按有没有传判断，不看有没有监听：只传值、不监听也是受控
 * @param props ~
 * @param key 属性名（驼峰）；默认值应为 undefined
 * @param nullable undefined 也是有效的值（如没有选中项）：传入 undefined 仍视为受控；为 false 时与没传相同
 * @returns current：当前值；set：没传时写入，传了时不处理
 */
export const useControlled = <P extends object, K extends keyof P & string>(props: P, key: K, nullable = false): {
	current: ComputedRef<P[K]>;
	set: (value: P[K]) => void;
} => {
	const instance = getCurrentInstance()!;
	// 模板里写短横线形式时，vnode 上的键也是短横线形式
	const keys = [key, kebabCase(key)];
	const isControlled = () => {
		if (props[key] !== void 0) return true;
		const { props: raw } = instance.vnode;
		return nullable && !!raw && keys.some(it => it in raw);
	};
	const inner = shallowRef() as { value: P[K] };

	return {
		// vnode 不是响应式的：isControlled 先读属性，传入的值变化时重新计算
		current: computed(() => (isControlled() ? props[key] : inner.value)),
		set: value => isControlled() || (inner.value = value)
	};
};
