import type Quill from 'quill';
import type { Parchment } from 'quill';
import { escape } from 'lodash-es';
import { MENTION_CLASS, readMention } from '../../mentions';
import type { MentionValue } from '../../mentions';

const MODULE_NAME = 'formats/vc/mention';

/**
 * 提及：原子的内联节点（整体选中、整体删除），保存 value（如成员 id）与显示的文字
 * 输出的 HTML：<span class="vc-editor-mention" data-value="…" data-prefix="@">@文字</span>；粘贴、回填同样的 HTML 时还原为提及
 * @param quillInstance Quill 构造器
 */
export const registerMentionBlot = (quillInstance: typeof Quill) => {
	if (quillInstance.imports[MODULE_NAME]) return;
	const Embed = quillInstance.import('blots/embed') as typeof Parchment.EmbedBlot;

	class MentionBlot extends Embed {
		static blotName = 'vc/mention';

		static tagName = 'span';

		static className = MENTION_CLASS;

		static create(data: MentionValue) {
			const node = super.create() as HTMLElement;
			node.dataset.value = String(data.value ?? '');
			node.dataset.prefix = data.prefix || '';
			node.textContent = `${data.prefix || ''}${data.label ?? data.value ?? ''}`;
			return node;
		}

		static value(node: HTMLElement) {
			return readMention(node);
		}

		// getSemanticHTML：不带编辑用的占位字符与 contenteditable 节点
		html() {
			const { value, prefix, label } = readMention(this.domNode as HTMLElement);
			return `<span class="${MENTION_CLASS}" data-value="${escape(value)}" data-prefix="${escape(prefix)}">${escape(prefix + label)}</span>`;
		}
	}

	quillInstance.register(MODULE_NAME, MentionBlot);
};
