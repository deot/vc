import type Quill from 'quill';

const NBSP = '\u00a0';
// 段落级元素：按其中的文字整体判断空格是否位于开头、结尾
export const BLOCK_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, blockquote';

/**
 * getSemanticHTML 会把所有空格转为 &nbsp;，展示时英文无法换行。
 * 这里还原为普通空格：连续空格交替保留 &nbsp;，段首段尾保留 &nbsp;，保证显示宽度不变；
 * pre / code 内的内容原样保留
 * @param body 解析后的内容
 */
const restoreSpaces = (body: HTMLElement) => {
	body.querySelectorAll(BLOCK_SELECTOR).forEach((block) => {
		// 每次输入都会处理整篇内容：没有空格的段落不必逐字检查
		if (!block.textContent!.includes(NBSP)) return;
		const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
		// pre / code 内的文字参与判断首尾，但不改动
		const nodes: Array<{ node: Text; fixed: boolean }> = [];
		while (walker.nextNode()) {
			const node = walker.currentNode as Text;
			// 嵌套的段落级元素各自处理
			if (node.parentElement!.closest(BLOCK_SELECTOR) !== block) continue;
			nodes.push({ node, fixed: !!node.parentElement!.closest('pre, code') });
		}
		const length = nodes.reduce((sum, { node }) => sum + node.data.length, 0);
		let index = 0;
		let previous = '';
		nodes.forEach(({ node, fixed }) => {
			let data = '';
			for (const char of node.data) {
				const isSpace = !fixed
					&& char === NBSP
					&& index > 0
					&& index < length - 1
					&& previous !== ' ';
				previous = isSpace ? ' ' : char;
				data += previous;
				index++;
			}
			fixed || (node.data = data);
		});
	});
};

const getItems = (nodes: Element[]) => nodes.flatMap(node => Array.from(node.querySelectorAll('li')));

/**
 * getSemanticHTML 生成列表时丢掉了列表项上的段落格式（对齐、行高等），从编辑区的列表项补回。
 * 缩进由嵌套的 ol / ul 表达，不保留 ql-indent-*；缩进跳级时会多出空的 li，数量对不上就不处理
 * @param body 解析后的内容
 * @param nodes 编辑区里对应的顶层节点
 */
const restoreListFormats = (body: HTMLElement, nodes: Element[]) => {
	const targets = body.querySelectorAll('li');
	if (!targets.length) return;
	const sources = getItems(nodes);
	if (sources.length !== targets.length) return;
	sources.forEach((source, index) => {
		const target = targets[index];
		const style = source.getAttribute('style');
		style && target.setAttribute('style', style);
		source.classList.forEach(name => !name.startsWith('ql-indent-') && target.classList.add(name));
	});
};

/**
 * 规范 getSemanticHTML 的结果：还原空格，补回列表项格式，并统一字符转义的写法
 * @param sources 多段内容，只解析一次；raw 为 getSemanticHTML 的结果，nodes 为编辑区里对应的顶层节点
 * @returns 各段规范后的 HTML
 */
export const normalizeHTML = (sources: Array<{ raw: string; nodes: Element[] }>) => {
	// 只解析不挂载：DOMParser 得到的文档不执行脚本、不加载资源
	const { body } = new DOMParser().parseFromString(sources.map(({ raw }) => `<div>${raw}</div>`).join(''), 'text/html');
	restoreSpaces(body);
	return sources.map(({ nodes }, index) => {
		const target = body.children[index] as HTMLElement;
		restoreListFormats(target, nodes);
		return target.innerHTML;
	});
};

// 空文档的 getSemanticHTML：不同版本的 Quill 分别为这两种
const EMPTY_HTML = ['<p></p>', '<p><br></p>'];

// 每段缓存最多包含的顶层节点数：越小，修改一处时重新转换的越少；越大，首次转换时定位各段的开销越小
const SEGMENT_SIZE = 32;

// 连续的若干顶层节点与它们的 HTML
type Segment = {
	nodes: Element[];
	// 最后一个 blot，从它的后一个继续遍历
	last: any;
	length: number;
	// getSemanticHTML 的结果
	raw: string;
	// 规范后的结果，用到时才生成
	html?: string;
	isStale: boolean;
};

/**
 * 读取编辑器内容，用于每次输入：分段缓存 HTML，只重新转换改动过的部分
 * @param editor Quill 实例
 * @returns ~
 */
export const createSerializer = (editor: Quill) => {
	const { root, scroll } = editor;
	const segments = new WeakMap<Node, Segment>();

	const drop = (node: Node | null) => {
		const segment = node && segments.get(node);
		segment && (segment.isStale = true);
	};
	// 以 DOM 的变化判断是否改动：不论来自输入、撤销还是扩展，都会经过这里
	const invalidate = (records: MutationRecord[]) => records.forEach(({ target, removedNodes, previousSibling }) => {
		if (target === root) {
			// 顶层增删节点：在段的中间插入时，前一个节点就在该段内
			removedNodes.forEach(drop);
			drop(previousSibling);
			return;
		}
		let node: Node | null = target;
		while (node && node.parentNode !== root) node = node.parentNode;
		drop(node);
	});
	const observer = new MutationObserver(invalidate);
	observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true });

	const getSegment = (node: Node) => {
		const segment = segments.get(node);
		return segment && !segment.isStale && segment.nodes[0] === node ? segment : undefined;
	};

	const createSegment = (first: any, index: number, size = SEGMENT_SIZE): Segment => {
		const nodes: Element[] = [];
		let last = first;
		let length = 0;
		for (let child = first; child && nodes.length < size && !(nodes.length && getSegment(child.domNode)); child = child.next) {
			nodes.push(child.domNode);
			length += child.length();
			last = child;
		}
		const raw = editor.getSemanticHTML(index, length);
		// 有缩进跳级的列表（见 restoreListFormats）时折半，直到它单独成段，不影响其它列表
		if (nodes.length > 1 && raw.includes('<li') && raw.split('<li').length - 1 !== getItems(nodes).length) {
			return createSegment(first, index, nodes.length >> 1);
		}
		const segment: Segment = { nodes, last, length, raw, isStale: false };
		nodes.forEach(node => segments.set(node, segment));
		return segment;
	};

	return {
		/**
		 * @returns 当前内容；空文档返回 ''
		 */
		getValue: () => {
			// 内容变化是同步通知的，此时 observer 还没有回调
			invalidate(observer.takeRecords());
			const current: Segment[] = [];
			let index = 0;
			for (let child: any = scroll.children.head; child;) {
				const segment = getSegment(child.domNode) || createSegment(child, index);
				current.push(segment);
				index += segment.length;
				child = segment.last.next;
			}
			const raw = current.map(segment => segment.raw).join('');
			if (EMPTY_HTML.includes(raw)) return '';
			if (!raw.includes('&nbsp;') && !raw.includes('<li')) return raw;
			// 只要有一处需要规范，就全部解析，使字符转义的写法一致
			const pending = current.filter(segment => segment.html === undefined);
			normalizeHTML(pending).forEach((html, i) => (pending[i].html = html));
			return current.map(segment => segment.html).join('');
		},
		destroy: () => observer.disconnect()
	};
};
