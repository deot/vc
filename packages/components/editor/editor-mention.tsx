/** @jsxImportSource vue */

import { computed, defineComponent, onBeforeUnmount, ref, shallowRef, nextTick, watch } from 'vue';
import type { PropType, Slots } from 'vue';
import { isEqual } from 'lodash-es';
import { Popover } from '../popover/index';
import { useSuggest, SUGGEST_DEFAULTS } from '../_internal/suggest';
import type { SuggestConfig } from '../_internal/suggest';
import { findMention, toPrefixes } from '../mention/utils';
import type { MentionMatch } from '../mention/utils';
import { useMentionMatch } from '../mention/use-mention-match';
import type { TreeData } from '../select/utils';
import { listen, useAnchor } from './utils';
import type { EditorComponents } from './types';
import type { EditorMentionOptions } from './editor-props';
import type { EditorHandle, EditorLine } from './provider/types';
import { defineEvents } from '../_internal/events';

interface Events {
	select: [payload: { value: string; item: TreeData; prefix: string; editor: any }];
}

const emits = defineEvents<Events>({ select: null });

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
		components: Object as PropType<EditorComponents>
	},
	emits,
	setup(props, { emit, expose }) {
		const match = shallowRef<MentionMatch | null>(null);
		// 提及所在的段落：match 的位置相对它的文字
		let line: EditorLine | null = null;
		const anchor = useAnchor(props);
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

		// 锚点移到前缀所在的位置
		const place = () => {
			const current = match.value;
			current && line && anchor.place(line.toRange(current.start, current.start + current.prefix.length));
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

		// 编辑器重建时本组件随之重新挂载，不必跟随 props.editor 重新监听
		const off = listen(props.editor, schedule);
		onBeforeUnmount(() => {
			off();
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
					autoWidth
					class="vc-editor__anchor vc-editor__mention-anchor"
					style={anchor.style.value}
				>
					{ anchorSlots }
				</Popover>
			);
		};
	}
});
