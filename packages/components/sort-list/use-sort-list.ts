import { computed, inject, ref, watch } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import type { Props, SortListRow } from './sort-list-props';
import { defineEvents } from '../_internal/events';
import { createRowKeyGetter } from '../_internal/row-key';
import { useVNodeListMotion } from '../transition/hooks/use-vnode-list-motion';

export type Slots = SlotsType<{
	default?: (e: { row: any; index: number }) => any;
}>;

interface Events {
	'update:modelValue': [value: any[]];
	'change': [value: any[]];
}

export const emits = defineEvents<Events>({ 'update:modelValue': null, 'change': null });

export interface SortListCurrent {
	row: SortListRow;
	index: number;
	type?: 'left' | 'right' | 'drag' | string;
}

export const useSortList = (props: Props, context: SetupContext<typeof emits, Slots>) => {
	const { emit } = context;
	const formItem = inject<any>('vc-form-item', {});
	const currentValue = ref<SortListRow[]>([]);
	const dragging = ref(false);
	let draggingRow: SortListRow | undefined;
	let draggingElement: HTMLElement | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;

	const primaryKey = computed(() => String(props.primaryKey));
	const toKey = computed(() => createRowKeyGetter(primaryKey.value));
	const getRowKey = (row: SortListRow) => toKey.value(row);

	const isSameRow = (source: SortListRow, target: SortListRow) => {
		return getRowKey(source) === getRowKey(target);
	};

	watch(
		() => props.modelValue,
		(value) => {
			if (value === currentValue.value) return;

			currentValue.value = value || [];
		},
		{ immediate: true }
	);

	// 复制一份作为监听的来源：原地增删（push / splice）时也播放
	const { renderRows } = useVNodeListMotion(() => [...currentValue.value], {
		isEnabled: () => true,
		getPrimaryKey: () => primaryKey.value
	});

	const sync = () => {
		const value = currentValue.value;

		emit('update:modelValue', value);
		emit('change', value);
		formItem.change?.(value);
	};

	const getDraggable = (row: SortListRow) => {
		if (!props.draggable) return false;
		if (!props.draggableKey) return true;

		const value = row && typeof row === 'object'
			? row[props.draggableKey]
			: undefined;

		return typeof value === 'undefined' || !!value;
	};

	const getSortList = (current: SortListCurrent) => {
		const { row, index, type } = current;
		const sourceIndex = currentValue.value.findIndex(item => isSameRow(item, row));
		const source = sourceIndex > -1 ? currentValue.value[sourceIndex] : row;
		const data = currentValue.value.filter(item => !isSameRow(item, row));

		switch (type) {
			case 'left':
				data.splice(Math.max(index - 1, 0), 0, source);
				break;
			case 'right':
				data.splice(Math.min(index + 1, data.length), 0, source);
				break;
			case 'drag':
				data.splice(Math.min(index, data.length), 0, source);
				break;
			default:
				break;
		}

		return data;
	};

	const handleClick = (e: MouseEvent, current: SortListCurrent) => {
		e.stopPropagation();
		currentValue.value = getSortList(current);
		sync();
	};

	const handleDragStart = (e: DragEvent, row: SortListRow) => {
		if (!getDraggable(row)) return;

		e.dataTransfer?.setData('text/plain', String(getRowKey(row)));
		if (e.dataTransfer) {
			e.dataTransfer.effectAllowed = 'move';
		}

		const target = e.currentTarget as HTMLElement;
		target.style.opacity = '0';
		draggingElement = target;
		draggingRow = row;
		dragging.value = true;
	};

	const handleDragEnter = (e: DragEvent, index: number, row: SortListRow) => {
		if (!getDraggable(row)) return;

		e.preventDefault();
		if (!draggingRow || isSameRow(row, draggingRow)) return;
		if (timer) return;

		currentValue.value = getSortList({
			row: draggingRow,
			index,
			type: 'drag'
		});

		timer = setTimeout(() => {
			timer = undefined;
		}, 300);
	};

	const handleDragOver = (e: DragEvent, row: SortListRow) => {
		if (!getDraggable(row)) return;

		e.preventDefault();
	};

	const handleDragEnd = (e: DragEvent) => {
		e.dataTransfer?.clearData('text/plain');
		draggingElement && (draggingElement.style.opacity = '1');
		draggingElement = undefined;
		draggingRow = undefined;
		dragging.value = false;
		sync();
	};

	return {
		currentValue,
		renderRows,
		getRowKey,
		dragging,
		getDraggable,
		getSortList,
		handleClick,
		handleDragStart,
		handleDragEnter,
		handleDragOver,
		handleDragEnd
	};
};
