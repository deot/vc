import { computed, ref } from 'vue';
import { debounce } from 'lodash-es';

/**
 * 远程搜索的请求状态，桌面端（useSelect）与移动端（useRemoteSearch）共用
 * 	- loading：请求已发出、最后一次还没有结束；多次请求未按顺序返回时，以最后一次为准
 * 	- waiting：另外包含防抖期间：请求还没发出，但手上的数据已不是这个关键词的结果，此时没有选项也不提示无数据
 * @param request 发出请求
 * @param onResolve 最后一次请求的结果
 * @returns load：经 250ms 防抖；run：立即发出，取代尚未发出的那一次；cancel：取消尚未发出的那一次
 */
export const useRemoteLoad = (request: () => Promise<unknown>, onResolve?: (response: unknown) => void) => {
	const loading = ref(false);
	const pending = ref(false);
	const waiting = computed(() => pending.value || loading.value);
	let seq = 0;

	const send = () => {
		pending.value = false;
		const promise = request();
		const id = ++seq;
		loading.value = true;
		promise
			.then(response => id === seq && onResolve?.(response))
			.finally(() => id === seq && (loading.value = false));
	};

	const debounced = debounce(send, 250);

	const load = () => {
		pending.value = true;
		debounced();
	};

	const cancel = () => {
		debounced.cancel();
		pending.value = false;
	};

	const run = () => {
		debounced.cancel();
		send();
	};

	return { loading, waiting, load, run, cancel };
};
