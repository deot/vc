/** @jsxImportSource vue */

import { defineComponent, ref, nextTick, onBeforeUnmount } from 'vue';
import type { PropType } from 'vue';
import { Popover } from '../../popover';
import { Input } from '../../input';
import { Button } from '../../button';
import { useLocale } from '../../locale';
import { useAnchor } from '../utils';
import type { PromptMode } from './utils';
import type { EditorComponents } from '../types';
import type { EditorHandle, EditorRange } from '../provider/types';

const COMPONENT_NAME = 'vc-editor-prompt';

/**
 * 链接、视频地址、公式的输入浮层；光标停在链接里时显示链接预览（打开 / 编辑 / 删除）。
 * 浮层定位在编辑区内对应文字处的锚点上
 */
export const EditorPrompt = defineComponent({
	name: COMPONENT_NAME,
	props: {
		editor: {
			type: Object as PropType<EditorHandle>,
			required: true
		},
		// Editor 的根节点：锚点相对它定位
		root: Object as PropType<HTMLElement>,
		disabled: Boolean,
		// 移动端：输入改为底部弹出层，链接预览仍为浮层
		mobile: Boolean,
		components: Object as PropType<EditorComponents>
	},
	setup(props, { expose }) {
		const { t } = useLocale();
		const isActive = ref(false);
		const mode = ref<PromptMode | 'preview'>('link');
		// 输入的内容；预览时为链接地址
		const value = ref('');
		const anchor = useAnchor(props);
		const input = ref<any>();

		let range: EditorRange | null = null;
		// 移动端输入弹出层
		let leaf: any;
		// 光标所在链接的范围；编辑、删除时作用于整个链接
		let linkRange: EditorRange | undefined;

		const close = () => {
			isActive.value = false;
			leaf?.wrapper?.toggle?.(false);
			leaf = undefined;
		};

		/**
		 * 打开输入浮层
		 * @param next 输入类型
		 */
		const open = async (next: PromptMode) => {
			const { editor } = props;
			if (props.disabled) return;
			editor.focus();
			range = editor.getSelection();
			if (!range) return;
			const link = next === 'link' ? editor.getLink(range) : null;
			linkRange = link?.range;
			mode.value = next;
			value.value = link?.href || '';
			if (props.components?.Popup) {
				isActive.value = false;
				leaf = props.components.Popup.open({
					title: t(`vc.Editor.${next}`),
					closable: true,
					contentClass: 'vcm-editor-prompt-popup',
					content: renderEditor,
					onClose: () => (leaf = undefined)
				});
			} else {
				anchor.place(linkRange || range);
				isActive.value = true;
			}
			await nextTick();
			input.value?.focus();
		};

		const handleSave = () => {
			const { editor } = props;
			if (!range) return close();
			const text = value.value.trim();
			const isLink = mode.value === 'link';
			let target: EditorRange | undefined = range;
			if (linkRange) {
				// 已有的链接：作用于整个链接，清空地址即删除
				editor.format('link', text || false, linkRange);
			} else if (text && isLink && !range.collapsed) {
				editor.format('link', text, range);
			} else if (text) {
				// 没有选中文字时，插入地址本身作为链接文字
				editor.insert(
					isLink
						? { type: 'link', value: text, label: text }
						: { type: mode.value === 'formula' ? 'formula' : 'iframe', value: text },
					range
				);
				target = undefined;
			}
			close();
			// 插入后光标已在内容之后，其余情况回到打开时的位置
			editor.focus(target);
		};

		const handleEdit = () => {
			mode.value === 'preview' && open('link');
		};

		const handleRemove = () => {
			linkRange && props.editor.format('link', false, linkRange);
			close();
		};

		const handleKeydown = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			close();
			props.editor.focus();
		};

		// 光标停在链接里时显示预览，离开时关闭
		const handleSelection = () => {
			const { editor } = props;
			const current = editor.getSelection();
			if (!current || leaf || (isActive.value && mode.value !== 'preview')) return;
			const link = current.collapsed && !props.disabled ? editor.getLink(current) : null;
			if (!link) {
				mode.value === 'preview' && close();
				return;
			}
			linkRange = link.range;
			value.value = link.href;
			mode.value = 'preview';
			anchor.place(link.range);
			isActive.value = true;
		};

		// 编辑区滚动：由编辑器在容器上调用
		const handleScroll = () => {
			isActive.value && close();
		};

		// 编辑器重建时本组件随之重新挂载，不必跟随 props.editor 重新监听
		onBeforeUnmount(props.editor.on('selection', handleSelection));

		expose({ open, handleScroll });

		// 输入框：桌面端在浮层里，移动端在底部弹出层里（使用移动端的输入框与按钮）
		const renderEditor = () => {
			const Field: any = props.components?.Input || Input;
			const Action: any = props.components?.Button || Button;
			return (
				<div class={['vc-editor-prompt', { 'is-mobile': props.mobile }]} onKeydown={handleKeydown}>
					<span class="vc-editor-prompt__label">{t(`vc.Editor.${mode.value}`)}</span>
					<Field
						ref={input}
						modelValue={value.value}
						class="vc-editor-prompt__input"
						allowDispatch={false}
						// placeholder 透传给输入框
						{...{ placeholder: mode.value === 'video' ? t('vc.Editor.videoPlaceholder') : mode.value === 'link' ? 'https://' : '' }}
						onInput={(next: string) => (value.value = next)}
						onEnter={handleSave}
					/>
					<Action size="small" type="primary" onClick={handleSave}>{t('vc.Editor.save')}</Action>
				</div>
			);
		};

		const renderContent = () => {
			if (mode.value === 'preview') {
				return (
					<div class="vc-editor-prompt is-preview">
						<span class="vc-editor-prompt__label">{t('vc.Editor.open')}</span>
						<a class="vc-editor-prompt__link" href={value.value} target="_blank" rel="noopener noreferrer">{value.value}</a>
						<span class="vc-editor-prompt__action" onClick={handleEdit}>{t('vc.Editor.edit')}</span>
						<span class="vc-editor-prompt__action" onClick={handleRemove}>{t('vc.Editor.remove')}</span>
					</div>
				);
			}
			return renderEditor();
		};

		return () => (
			<Popover
				v-model={isActive.value}
				trigger="custom"
				// 预览随光标出现：点击编辑区移动光标时不当作外部点击关闭，由选区变化决定是否显示
				outsideClickable={mode.value !== 'preview'}
				placement="bottom-left"
				portalClass={['vc-editor-prompt-wrapper', { 'vcm-editor-prompt-wrapper': props.mobile }]}
				class="vc-editor__anchor"
				style={anchor.style.value}
			>
				{{ content: renderContent }}
			</Popover>
		);
	}
});
