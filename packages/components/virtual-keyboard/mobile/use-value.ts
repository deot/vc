import { inject, ref, watch } from 'vue';
import { BACKSPACE } from './use-keys';

interface ValueProps {
	modelValue: string | number;
	maxlength?: number;
}

const toText = (value: unknown) => `${value ?? ''}`;

/**
 * 键盘自己维护的值：按键追加在末尾，删除去掉最后一个字符
 * @param props ~
 * @param change 值变化时调用
 * @returns ~
 */
export const useValue = (props: ValueProps, change: (value: string) => void) => {
	const formItem = inject<any>('vc-form-item', {});
	const currentValue = ref(toText(props.modelValue));

	watch(() => props.modelValue, v => (currentValue.value = toText(v)));

	const press = (key: string) => {
		const { maxlength } = props;
		const value = currentValue.value;
		const next = key === BACKSPACE
			? value.slice(0, -1)
			// 已经超出的初始值不因为按键被截断
			: (value + key).slice(0, Math.max(maxlength ?? Infinity, value.length));
		if (next === value) return;
		currentValue.value = next;
		change(next);
		formItem?.change?.(next);
	};

	return { currentValue, press };
};
