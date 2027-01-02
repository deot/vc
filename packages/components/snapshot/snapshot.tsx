/** @jsxImportSource vue */

import { nextTick, defineComponent, shallowRef, onMounted, watch, getCurrentInstance } from 'vue';
import type { ComponentInternalInstance } from 'vue';
import { props as snapshotProps } from './snapshot-props';
import { VcInstance, VcError } from '../vc/index';
import { Message } from '../message/index';
import { useLocale } from '../locale';
import { snapdomProvider } from './provider/snapdom';
import { createResult } from './result';
import type { SnapshotHandle, SnapshotResult } from './provider/types';
import { defineEvents } from '../_internal/events';
import type { DefaultSlots } from '../_internal/slots';

interface Events {
	ready: [payload: { instance: ComponentInternalInstance; dependencies: Record<string, any> }];
}

const emits = defineEvents<Events>({ ready: null });

const COMPONENT_NAME = 'vc-snapshot';

export const Snapshot = defineComponent({
	name: COMPONENT_NAME,
	props: snapshotProps,
	emits,
	slots: Object as DefaultSlots,
	setup(props, { emit, slots, expose }) {
		const { t } = useLocale();
		const instance = getCurrentInstance()!;
		const current = shallowRef<HTMLElement>();
		const snapshot = shallowRef<SnapshotResult>();

		// 加载中或已加载的 Provider；失败后清空，下次调用时重试
		let loading: Promise<SnapshotHandle> | undefined;
		const load = () => {
			if (loading) return loading;

			const provider = props.provider || VcInstance.options.Snapshot?.provider || snapdomProvider;
			const target = (async () => provider())();
			loading = target;
			target.catch(() => loading === target && (loading = void 0));
			return target;
		};

		const refresh = async () => {
			const handle = await load();
			await nextTick();
			const capture = await handle.capture({
				el: current.value!,
				options: {
					...VcInstance.options.Snapshot?.options,
					...props.options
				}
			});

			snapshot.value = createResult(capture);
			return snapshot.value;
		};

		const withLoading = async <T, >(fn: () => Promise<T>) => {
			const message = props.showLoading ? Message.loading(t('vc.Snapshot.generating')) : void 0;
			try {
				return await fn();
			} finally {
				message?.destroy?.();
			}
		};

		const toDataURL = (type?: string) => withLoading(async () => (await refresh()).toDataURL(type));

		const download = (options?: any) => withLoading(async () => {
			const downloadByUser = props.download || VcInstance.options.Snapshot?.download;
			const result = downloadByUser?.({ instance, options });
			const value = await result;
			// 返回 Promise 时，兑现为 undefined 也视为已处理
			const skip = !!value || (typeof result?.then === 'function' && typeof value === 'undefined');

			skip || await (await refresh()).download(options);
			return value;
		});

		expose({
			snapshot,
			refresh,
			toDataURL,
			download
		});

		const init = async () => {
			const target = load();
			// 加载期间已卸载或又切换了 Provider
			const isStale = () => instance.isUnmounted || (!!loading && loading !== target);
			try {
				const { dependencies } = await target;
				if (isStale()) return;

				!props.lazy && (await refresh());
				if (isStale()) return;

				emit('ready', { instance, dependencies });
			} catch (e) {
				if (isStale()) return;
				throw new VcError('snapshot', e);
			}
		};

		onMounted(init);
		watch(() => props.provider, () => {
			loading = void 0;
			return init();
		});

		return () => {
			return (
				<div ref={current} class="vc-snapshot">
					{ slots?.default?.() }
				</div>
			);
		};
	}
});
