export const MENTION_CLASS = 'vc-editor-mention';
// 编辑器（Quill）在内联嵌入节点两侧放的占位字符
const GUARD = /\uFEFF/g;

export interface MentionValue {
	value: string;
	prefix: string;
	label: string;
}

/**
 * 节点上的提及：value / prefix 在 data-* 上，显示的文字为 前缀 + label
 * @param node ~
 * @returns ~
 */
export const readMention = (node: HTMLElement): MentionValue => {
	const prefix = node.dataset.prefix || '';
	const text = (node.textContent || '').replace(GUARD, '');
	return {
		value: node.dataset.value || '',
		prefix,
		label: text.startsWith(prefix) ? text.slice(prefix.length) : text
	};
};

/**
 * 富文本（HTML）中的提及，按出现顺序；如提交时取出要通知的成员
 * @param html Editor 的值
 * @returns ~
 */
export const getMentions = (html: string): MentionValue[] => {
	if (!html || !html.includes(MENTION_CLASS)) return [];
	const { body } = new DOMParser().parseFromString(html, 'text/html');
	return Array.from(body.querySelectorAll<HTMLElement>(`span.${MENTION_CLASS}`)).map(readMention);
};
