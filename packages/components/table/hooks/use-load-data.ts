import { computed, nextTick, toRaw } from 'vue';
import type { Ref } from 'vue';
import { normalizeResponse } from '../../recycle-list/store/store';
import type { Store } from '../store';
import type { Props } from '../table-props';

type Options = {
	// 表体的虚拟列表（RecycleList）
	scroller: Ref<any>;
	isReady: Ref<boolean>;
	updateLayout: () => void;
};

/**
 * 触底加载（loadData）：何时请求、失败重试、续载都由内部的 RecycleList 负责，这里只做数据的适配。
 *
 * RecycleList 的数据项是合并后的渲染块而不是行，不能让它直接保存返回的行：
 * 行追加到 store 并重建渲染块，再向 RecycleList 返回空的一页，只带上是否结束
 * @param props Table props（读 loadData）
 * @param store Table 的 store
 * @param options 表体的虚拟列表、就绪状态与表格布局更新
 * @returns 传给 RecycleList 的 loadData（未传 loadData 时为 undefined）与 reset
 */
export const useLoadData = (props: Props, store: Store, options: Options) => {
	const { scroller, isReady, updateLayout } = options;

	// 页码与是否结束由表格保存：表体卸载后重建（如列全部隐藏再显示）时接着加载，不从第 1 页重复追加
	let page = 0;
	let isFinished = false;
	// 只认最近一次请求：reset、表体重建之后才返回的旧请求作废
	let requestId = 0;

	// 静默刷新（reset(true)）：第 1 页返回时替换旧的行；请求失败后仍然有效，重试成功为止
	let isRefresh = false;

	const write = (data: any[], isAppend: boolean) => {
		store.writeData(data, isAppend);
		isReady.value && nextTick(updateLayout);
	};

	const loadPage = async () => {
		if (isFinished) return { data: [], finished: true };

		const id = ++requestId;
		const response = normalizeResponse(await props.loadData!({ page: page + 1, loaded: isRefresh ? 0 : store.states.data.length }));
		if (id !== requestId) return;

		page++;
		const rows: any[] = response?.data || [];
		isFinished = !response?.data || !!response.finished;
		if (isRefresh) {
			isRefresh = false;
			write([...rows], false);
		} else if (rows.length) {
			write(toRaw(store.states.data).concat(rows), true);
		}
		return { data: [], finished: isFinished };
	};

	/**
	 * 清空并从第 1 页重新加载；未传 loadData 时不做处理
	 * @param silent 为 true 时保留旧的行，直到第 1 页返回
	 */
	const reset = async (silent = false) => {
		if (!store.layout.remote.value) return;
		requestId++;
		page = 0;
		isFinished = false;
		const hasRows = store.states.data.length > 0;
		isRefresh = silent && hasRows;
		!silent && hasRows && write([], false);
		await scroller.value?.reset?.(silent);
	};

	// 引用稳定：业务传内联函数时，RecycleList 不随每次渲染同步属性
	const loadData = computed(() => (store.layout.remote.value ? loadPage : void 0));

	return { loadData, reset };
};
