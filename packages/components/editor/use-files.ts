import { ref } from 'vue';
import type { ShallowRef } from 'vue';
import { Upload } from '../upload';
import { ACCEPTS } from '../upload-picker/utils';
import { resolveFileName, resolveFileType } from '../file-preview/utils';
import { previewImages } from './utils';
import type { Props } from './editor-props';
import type { EditorComponents } from './types';
import type { EditorHandle } from './provider/types';

// 对外的 add() 接收的资源：{ value: '上传后的地址', target: 原始文件 }
export type EditorFile = { value: string; target?: { name: string } };

const accepts: Record<string, string | undefined> = {
	image: ACCEPTS.image,
	video: ACCEPTS.video
};

const getResponseValue = (response: unknown) => {
	if (!response || typeof response !== 'object') return;

	const values = [
		Reflect.get(response, 'value'),
		Reflect.get(response, 'source'),
		Reflect.get(response, 'url')
	];
	return values.find((value): value is string => typeof value === 'string');
};

/**
 * 把光标放到指针所在处；浏览器不支持或指针不在编辑区的文字上时不处理
 * @param e 拖放事件
 */
const moveCaret = (e: DragEvent) => {
	const container = e.currentTarget as HTMLElement;
	let node: Node | null | undefined;
	let offset = 0;
	// 标准方法；Safari 与旧版 Chrome 只有 caretRangeFromPoint
	if (document.caretPositionFromPoint) {
		const position = document.caretPositionFromPoint(e.clientX, e.clientY);
		node = position?.offsetNode;
		offset = position?.offset || 0;
	} else if (document.caretRangeFromPoint) {
		const range = document.caretRangeFromPoint(e.clientX, e.clientY);
		node = range?.startContainer;
		offset = range?.startOffset || 0;
	}
	if (!node || !container.contains(node)) return;
	const root = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>('[contenteditable="true"]');
	root?.focus({ preventScroll: true });
	document.getSelection()?.setBaseAndExtent(node, offset, node, offset);
};

/**
 * 编辑器里的文件：上传后插入、粘贴与拖入文件、点击图片预览。与编辑器库无关，
 * listeners 绑在编辑区容器上，捕获阶段处理，处理过的事件不再交给编辑器库（如 Quill 会把拖入的图片另存为 base64）
 * @param props Editor 的属性
 * @param handle 编辑器
 * @param components 移动端的图片预览
 * @returns ~
 */
export const useFiles = (
	props: Props,
	handle: ShallowRef<EditorHandle | undefined>,
	components?: Partial<EditorComponents>
) => {
	// 并发上传各自开始、结束，计数归零才隐藏加载
	const loadingCount = ref(0);

	const insertFile = ({ value, target }: EditorFile) => {
		const editor = handle.value;
		if (!editor) return;
		const name = target?.name ?? resolveFileName(value);
		switch (resolveFileType(name)) {
			case 'image':
				return editor.insert({ type: 'image', value });
			case 'audio':
				return editor.insert({ type: 'audio', value });
			case 'video':
				return editor.insert({ type: 'video', value, poster: props.poster?.({ value, type: 'video' }) });
			case 'file':
				return editor.insert({ type: 'link', value, label: name });
			default:
		}
	};

	/**
	 * @param type 文件（粘贴、拖入）直接上传；类型名（工具栏）先选择文件
	 * @returns ~
	 */
	const uploadFile = (type: File | string) => {
		const silent = typeof type !== 'string';
		const leaf = Upload.open({
			silent,
			accept: silent ? undefined : accepts[type],
			onBegin: () => loadingCount.value++,
			onComplete: () => (loadingCount.value = Math.max(0, loadingCount.value - 1)),
			onFileSuccess: ({ response, file }) => {
				const value = getResponseValue(response);
				value && insertFile({ value, target: file.target as { name: string } });
			}
		});

		silent && leaf.wrapper?.uploadFiles([type]);
		return leaf;
	};

	const uploadFiles = (files: FileList) => {
		Array.from(files).forEach(file => (file.type || file.name) && uploadFile(file));
	};

	const handlePaste = (e: ClipboardEvent) => {
		const data = e.clipboardData;
		// word复制过来files存在，这里用text做个区分
		if (props.disabled || !data?.files?.length || data.getData('text')) return;
		e.preventDefault();
		e.stopPropagation();
		uploadFiles(data.files);
	};

	const handleDrop = (e: DragEvent) => {
		const files = e.dataTransfer?.files;
		if (!files?.length) return;
		// 禁用时同样阻止，否则浏览器会打开拖入的文件
		e.preventDefault();
		e.stopPropagation();
		if (props.disabled) return;
		moveCaret(e);
		uploadFiles(files);
	};

	const handleClick = (e: MouseEvent) => {
		const target = e.target as Element;
		props.previewable
		&& target.nodeName === 'IMG'
		&& previewImages(e.currentTarget as Element, target, components?.ImagePreview);
	};

	return {
		loadingCount,
		insertFile,
		uploadFile,
		listeners: {
			onPasteCapture: handlePaste,
			onDropCapture: handleDrop,
			onClickCapture: handleClick
		}
	};
};
