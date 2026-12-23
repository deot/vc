/** @jsxImportSource vue */

import { computed, defineComponent, onBeforeUnmount, onMounted, ref, shallowRef, nextTick, watch } from 'vue';
import type { Component, PropType, Slots } from 'vue';
import { isEqual } from 'lodash-es';
import { Popover } from '../popover/index';
import { useSuggest, SUGGEST_DEFAULTS } from '../suggest';
import type { SuggestConfig } from '../suggest';
import { findMention, toPrefixes } from '../mention/utils';
import type { MentionMatch } from '../mention/utils';
import { useMentionMatch } from '../mention/use-mention-match';
import type { TreeData } from '../select/utils';
import { getAnchorStyle } from './utils';
import type { EditorMentionOptions } from './editor-props';
import type { EditorHandle, EditorLine } from './provider/types';

const COMPONENT_NAME = 'vc-editor-mention';

// 选中后补在提及之后的分隔符
const SPLIT = ' ';

/**
 * Editor / MEditor 的提及（mentionOptions），只在开启时挂载
 * 	- 光标所在行、光标之前的文字里找提及（规则同 Mention），嵌入节点按占位字符计；同一轮的内容变化与选区变化只找一次
 * 	- 选中后删除 前缀 + 搜索词，在原处插入原子的提及节点与一个空格，光标移到空格之后
 * 	- 弹层的锚点是编辑区里前缀所在位置的绝对定位节点；编辑区滚动时重新定位
 * 	- 移动端同样是下拉，外观与尺寸为 750 稿，按可视区翻转、限高（见 Popover）
 */
export const EditorMention = defineComponent({
	name: COMPONENT_NAME,
	props: {
		editor: {
			type: Object as PropType<EditorHandle>,
			required: true
		},
		// Editor 的根节点：锚点相对它定位
		root: Object as PropType<HTMLElement>,
		options: {
			type: Object as PropType<EditorMentionOptions>,
			required: true
		},
		disabled: Boolean,
		// 编辑区是否聚焦：失焦时关闭
		focused: Boolean,
		mobile: Boolean,
		components: Object as PropType<{ RecycleList?: Component; Spin?: Component }>
	},
	emits: ['select'],
	setup(props, { emit, expose }) {
		const match = shallowRef<MentionMatch | null>(null);
		// 提及所在的段落：match 的位置相对它的文字
		let line: EditorLine | null = null;
		const anchorStyle = shallowRef<Record<string, string>>({});
		const popover = ref<{ update: () => void }>();
		const config = computed<SuggestConfig>(() => ({ ...SUGGEST_DEFAULTS, ...props.options }));

		const pick = (item: TreeData) => {
			const { editor } = props;
			const current = match.value;
			if (!current || !line) return;
			const range = line.toRange(current.start, current.end);
			const value = String(item.value ?? '');
			const label = String(item.label ?? item.value ?? '');
			matcher.apply(null);
			editor.insert({ type: 'mention', value, label, prefix: current.prefix }, range);
			editor.insert({ type: 'text', value: SPLIT });
			emit('select', { value, item, prefix: current.prefix, editor: editor.instance });
		};

		const suggest = useSuggest(() => config.value, {} as Slots, {
			keyword: () => match.value?.keyword ?? '',
			pick,
			loadExtra: () => ({ prefix: match.value?.prefix }),
			mobile: props.mobile,
			components: props.components
		});

		// 前缀所在位置（相对 Editor 根节点）
		const place = () => {
			const current = match.value;
			const bounds = current && line && props.editor.getBounds(line.toRange(current.start, current.start + current.prefix.length));
			if (!bounds || !props.root) return;
			anchorStyle.value = { position: 'absolute', ...getAnchorStyle(bounds, props.root) };
		};

		const matcher = useMentionMatch(match, suggest, { onOpen: place });

		const detect = () => {
			const next = props.disabled ? null : props.editor.getLine?.();
			const found = next && findMention(next.text, next.offset, toPrefixes(props.options.prefix ?? '@'), SPLIT);
			if (!found) {
				match.value && matcher.clear();
				return;
			}
			// 换到另一段：即使在段落里的位置相同，也是新的提及
			line && !isEqual(line.toRange(0, 0), next.toRange(0, 0)) && (match.value = null);
			line = next;
			matcher.apply(found);
		};

		// 一次输入先后触发内容变化与选区变化：合并到同一个微任务里只找一次
		let isPending = false;
		const schedule = () => {
			if (isPending) return;
			isPending = true;
			queueMicrotask(() => {
				isPending = false;
				detect();
			});
		};

		// 编辑区内容滚动：锚点随之移动；由编辑器在容器上调用
		const handleScroll = () => {
			if (!suggest.visible.value) return;
			place();
			nextTick(() => popover.value?.update());
		};

		let offs: Array<() => void> = [];
		onMounted(() => (offs = [props.editor.on('change', schedule), props.editor.on('selection', schedule)]));
		onBeforeUnmount(() => {
			offs.forEach(off => off());
			suggest.close();
		});
		expose({ handleScroll });

		watch(() => props.focused, schedule);
		watch(() => props.disabled, v => v && matcher.clear());

		const anchorSlots = { default: () => null, content: suggest.renderContent };

		return () => {
			return (
				<Popover
					ref={popover}
					{...suggest.popover.value}
					tag="span"
					autoWidth
					class="vc-editor__mention-anchor"
					style={anchorStyle.value}
				>
					{ anchorSlots }
				</Popover>
			);
		};
	}
});
