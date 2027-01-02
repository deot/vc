import { h, watch, ref, getCurrentInstance, provide, onMounted, nextTick } from 'vue';
import type { SetupContext } from 'vue';
import type { Props } from './collapse-props';
import { defineEvents } from '../_internal/events';
import type { DefaultSlots } from '../_internal/slots';

interface Events {
	'update:modelValue': [value: (string | number)[] | string | number | undefined];
	'change': [value: (string | number)[] | string | number | undefined];
}

export const emits = defineEvents<Events>({ 'update:modelValue': null, 'change': null });

/**
 * Collapse 与 MCollapse 共用；CollapseItem 与 MCollapseItem 通过同一注入键 vc-collapse 注册
 * @param props ~
 * @param context ~
 * @param context.slots ~
 * @param context.emit ~
 * @param options ~
 * @param options.mobile 移动端（MCollapse）：根节点加标记类 vcm-collapse，尺寸由 mobile/style.scss 覆盖局部变量
 * @returns render
 */
export const useCollapse = (
	props: Props,
	{ slots, emit }: SetupContext<typeof emits, DefaultSlots>,
	options: { mobile?: boolean } = {}
) => {
	const name = options.mobile ? 'vc-collapse vcm-collapse' : 'vc-collapse';
	// vnode.el：按子节点在 DOM 中的位置排序
	const instance = getCurrentInstance()!;
	const currentValue = ref<any>([]);
	const items = ref<any[]>([]);

	/**
	 * v-model 同步
	 */
	const sync = () => {
		const v = props.accordion ? currentValue.value[0] : currentValue.value;
		emit('update:modelValue', v);
		emit('change', v);
	};

	const setActive = () => {
		const activeKey = currentValue.value;

		// onMounted优先与add中nextTick执行
		nextTick(() => {
			items.value.forEach((child, index) => {
				const value = typeof child.props.value !== 'undefined'
					? child.props.value
					: index;
				child.exposed.toggle(activeKey.indexOf(value) > -1);
			});
		});
	};

	const toggle = (item: any) => {
		const activeKey = currentValue.value;
		const index = activeKey.indexOf(item.value);

		if (!item.visible) {
			if (index > -1) {
				activeKey.splice(index, 1);
			}
		} else if (index < 0) {
			activeKey.push(item.value);
		}

		currentValue.value = props.accordion ? activeKey.slice(-1) : activeKey;
		sync();
	};

	// 添加元素
	const add = (item: any, setValue: any) => {
		if (!item) return;
		// vnode动态时排序
		nextTick(() => {
			if (instance.vnode.el) {
				const index = Array
					.from(instance.vnode.el.children)
					.filter(i => /vcm?-collapse-item/.test((i as any).className))
					.indexOf(item.vnode.el);
				if (index != -1) {
					items.value.splice(index, 0, item);
					typeof item.props.value === 'undefined' && (
						setValue(index)
					);
					return;
				}
			}
			items.value.push(item);
			typeof item.props.value === 'undefined' && (
				setValue(items.value.length - 1)
			);
		});
	};

	// 删除元素
	const remove = (item: any, setValue: any) => {
		if (!item) return;
		items.value.splice(items.value.indexOf(item), 1);
		// v-if的影响
		items.value.forEach((_, index) => setValue(index));
	};

	provide('vc-collapse', {
		props,
		toggle,
		add,
		remove
	});

	watch(
		() => props.modelValue,
		(v) => {
			if (v === currentValue.value) return;
			currentValue.value = props.accordion && typeof v !== 'undefined'
				? Array.isArray(v) ? v : [v]
				: Array.isArray(v) ? v : [];
		},
		{ immediate: true }
	);

	watch(
		() => currentValue.value,
		setActive,
		{ deep: true }
	);

	onMounted(setActive);
	return () => {
		return h(
			props.tag,
			{
				class: [{ [name]: !props.styleless, 'is-border': !props.styleless && props.border }]
			},
			slots.default?.()
		);
	};
};
