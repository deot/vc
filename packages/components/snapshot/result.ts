import { VcError } from '../vc/index';
import type { SnapshotCapture, SnapshotResult } from './provider/types';

const MIME_TYPES: Record<string, string> = {
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	webp: 'image/webp'
};

const createFormatError = (format: string) => new VcError('snapshot', `不支持的图片格式：${format}`);

const getMimeType = (format: string) => {
	if (!MIME_TYPES[format]) throw createFormatError(format);
	return MIME_TYPES[format];
};

const canvasToDataURL = (canvas: HTMLCanvasElement, format = 'png') => {
	const type = getMimeType(format);
	const url = canvas.toDataURL(type);
	// 浏览器不支持编码的格式（如 Safari 的 webp）会退回 png
	if (!url.startsWith(`data:${type}`)) throw createFormatError(format);
	return url;
};

const downloadCanvas = async (canvas: HTMLCanvasElement, options: any) => {
	const { format = 'png', filename = 'snapshot', quality } = options || {};
	const type = getMimeType(format);
	const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
	// 画布为 0 尺寸或过大时为 null；不支持编码的格式会退回 png
	if (!blob) throw new VcError('snapshot', '画布导出失败');
	if (blob.type !== type) throw createFormatError(format);

	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = /\.(png|jpe?g|webp)$/i.test(filename) ? filename : `${filename}.${format}`;
	link.click();
	// 立即释放时部分浏览器还没开始读取
	setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * 补全 Provider 没有实现的导出：基于 toCanvas
 * @param capture ~
 * @returns ~
 */
export const createResult = (capture: SnapshotCapture): SnapshotResult => ({
	instance: capture.instance,
	toCanvas: () => capture.toCanvas(),
	toDataURL: async type => (
		capture.toDataURL ? capture.toDataURL(type) : canvasToDataURL(await capture.toCanvas(), type)
	),
	download: async options => (
		capture.download ? capture.download(options) : downloadCanvas(await capture.toCanvas(), options)
	)
});
