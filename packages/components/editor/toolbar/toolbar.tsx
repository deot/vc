/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { isEditableTarget } from '@deot/vc-shared';
import { Icon } from '../../icon';
import { EditorColor } from './color';
import { EditorSelect } from './select';
import type { EditorComponents } from '../types';
import { getIcon, isFormatActive, UPLOAD_ICONS } from './utils';
import type { Formats, FormatValue, PromptMode, ToolbarItem } from './utils';
import { defineEvents } from '../../_internal/events';
import type { FilePreviewFileType } from '../../file-preview/types';

interface Events {
	format: [name: string, value?: FormatValue, toggle?: boolean];
	upload: [type: FilePreviewFileType];
	action: [name: 'undo' | 'redo'];
	prompt: [mode: PromptMode];
}

const emits = defineEvents<Events>({ format: null, upload: null, action: null, prompt: null });

const COMPONENT_NAME = 'vc-editor-toolbar';

// 在工具栏上按下不让编辑区失焦；输入类元素（extend 插槽里可能放）除外
const handlePrevent = (e: MouseEvent) => {
	isEditableTarget(e.target) || e.preventDefault();
};

export const EditorToolbar = defineComponent({
	name: COMPONENT_NAME,
	props: {
		groups: {
			type: Array as PropType<ToolbarItem[][]>,
			default: () => []
		},
		formats: {
			type: Object as PropType<Formats>,
			default: () => ({})
		},
		disabled: Boolean,
		// 移动端：单行横向滚动
		mobile: Boolean,
		components: Object as PropType<EditorComponents>,
		// 末尾的扩展内容。用属性而不是插槽：插槽会让工具栏随编辑器的每次渲染（每次输入）一起更新
		extend: Function as PropType<() => any>
	},
	emits,
	setup(props, { emit }) {
		const renderButton = (key: string, icon: string | undefined, active: boolean, onClick: () => void, text?: string) => (
			<button
				type="button"
				key={key}
				class={['vc-editor__tool', `is-${key.split(':')[0]}`, { 'is-active': active }]}
				disabled={props.disabled}
				aria-pressed={active}
				onClick={onClick}
			>
				{ icon ? <Icon type={icon} class="vc-editor__icon" /> : text }
			</button>
		);

		const renderItem = (item: ToolbarItem) => {
			switch (item.type) {
				case 'button':
					return renderButton(
						`${item.name}:${item.value ?? ''}`,
						getIcon(item.name, item.value),
						isFormatActive(props.formats, item.name, item.value),
						() => emit('format', item.name, item.value, true),
						item.name
					);
				case 'select':
				case 'color': {
					const Item: any = item.type === 'color' ? EditorColor : EditorSelect;
					return (
						<Item
							key={item.name}
							name={item.name}
							options={item.options}
							value={props.formats[item.name]}
							disabled={props.disabled}
							components={props.components}
							onChange={(value: FormatValue) => emit('format', item.name, value)}
						/>
					);
				}
				case 'upload':
					return renderButton(`upload:${item.value}`, UPLOAD_ICONS[item.value], false, () => emit('upload', item.value));
				case 'prompt':
					return renderButton(
						item.name,
						getIcon(item.name),
						item.name === 'link' && isFormatActive(props.formats, 'link'),
						() => emit('prompt', item.name)
					);
				case 'action':
					return renderButton(item.name, getIcon(item.name), false, () => emit('action', item.name));
				default:
					return null;
			}
		};

		return () => (
			<div class={['vc-editor__toolbar', { 'is-disabled': props.disabled, 'vcm-editor-toolbar': props.mobile }]} onMousedown={handlePrevent}>
				<div class="vc-editor__tools">
					{
						props.groups.map((group, index) => (
							<span key={index} class="vc-editor__group">
								{group.map(renderItem)}
							</span>
						))
					}
					{props.extend?.()}
				</div>
			</div>
		);
	}
});
