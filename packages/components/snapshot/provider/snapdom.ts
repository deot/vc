import { VcError } from '../../vc/index';
import type { SnapshotProvider } from './types';

const EXPORTERS: Record<string, string> = {
	png: 'toPng',
	jpg: 'toJpg',
	jpeg: 'toJpeg',
	webp: 'toWebp'
};

/**
 * 内置的 snapdom Provider：优先使用 window.snapdom，否则动态导入 snapdom 依赖
 * @returns ~
 */
export const snapdomProvider: SnapshotProvider = async () => {
	const module = (window as any).snapdom || await import('@zumer/snapdom');
	const snapDOM = module.snapdom || module;

	return {
		dependencies: { snapDOM },
		capture: async ({ el, options }) => {
			const instance = await snapDOM(el, {
				fast: false, // dom太大时会卡死一会儿
				...options
			});

			return {
				instance,
				toCanvas: () => instance.toCanvas(),
				toDataURL: async (type = 'svg') => {
					if (type === 'svg') return instance.toRaw();
					if (!EXPORTERS[type]) throw new VcError('snapshot', `不支持的图片格式：${type}`);
					return (await instance[EXPORTERS[type]]()).src;
				},
				download: options$ => instance.download(options$)
			};
		}
	};
};
