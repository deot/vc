import type Quill from 'quill';

const LINE_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, blockquote';

/**
 * 旧内容的行高写在行内元素上（<span style="line-height">），行高改为整段格式后读不到；
 * 载入时，段落自身没有行高就取段内第一个行内行高作为整段行高
 * @param quill Quill 实例
 */
export const addLineHeightMatcher = (quill: Quill) => {
	const Delta = (quill.constructor as typeof Quill).import('delta') as any;
	quill.clipboard.addMatcher(Node.ELEMENT_NODE, (node, delta) => {
		const element = node as HTMLElement;
		if (!element.matches?.(LINE_SELECTOR) || element.style.lineHeight) return delta;
		const inline = Array.from(element.querySelectorAll<HTMLElement>('[style*="line-height"]'))
			.find(it => it.closest(LINE_SELECTOR) === element);
		const ops = delta.ops;
		const last = ops[ops.length - 1];
		if (!inline || typeof last?.insert !== 'string' || !last.insert.endsWith('\n') || last.attributes?.['line-height']) {
			return delta;
		}
		return delta.compose(new Delta().retain(delta.length() - 1).retain(1, { 'line-height': inline.style.lineHeight }));
	});
};
