import type { ComponentInternalInstance, ExtractPropTypes, PropType } from 'vue';
import type { SnapshotProvider } from './provider/types';

export type SnapshotDownload = (data: { instance: ComponentInternalInstance; options: any }) => any;

export const props = {
	// 截图库接入；不传时为 VcInstance.options.Snapshot.provider，再缺省为内置的 snapdomProvider
	provider: Function as PropType<SnapshotProvider>,
	tag: {
		type: String,
		default: 'div'
	},
	// useCORS
	crossOrigin: {
		type: String,
		// ''. 'anonymous', 'use-credentials'
		default: 'anonymous',
		validator: (v: string) => /^(|anonymous|use-credentials)$/.test(v),
	},
	download: Function as PropType<SnapshotDownload>,
	lazy: {
		type: Boolean,
		default: true
	},
	showLoading: {
		type: Boolean,
		default: true
	},
	// 采集配置，由 Provider 解释（snapdom 为它的第二个参数）
	options: {
		type: Object,
		default: () => ({})
	}
};
export type Props = ExtractPropTypes<typeof props>;
