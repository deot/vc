import { nextTick, watch } from 'vue';
import { isEqual } from 'lodash-es';
import { VcError } from '../../vc';
import type { Ref } from 'vue';
import type { Store } from '../store';
import type { Props } from '../table-props';

type Options = {
	isReady: Ref<boolean>;
	updateLayout: () => void;
};

/**
 * 把 props 同步进 store / layout
 *
 * 其中多数 watch 为 immediate，会在调用处立即执行（如 store.setData），
 * 因此须在原先这些 watch 所在的位置调用，保持与其它 setup 代码的先后顺序
 * @param props Table props
 * @param store 表格 store
 * @param options 就绪状态与表格布局更新
 */
export const usePropsSync = (props: Props, store: Store, options: Options) => {
	const { isReady, updateLayout } = options;
	const { layout } = store;

	// 数字高度按 store.states.unit 换算（见 layout.setHeight）：unit 变化时重算
	watch(
		() => [props.height, store.states.unit],
		() => {
			layout.setHeight(props.height);
		},
		{ immediate: true }
	);

	watch(
		() => [props.maxHeight, store.states.unit],
		() => {
			layout.setMaxHeight(props.maxHeight);
		},
		{ immediate: true }
	);

	// v-model:selected-values：先于 data，同一次更新里换了 key 又换了数据时按新的 key 勾选。
	// 展开以便原地增删也生效：只依赖数组的迭代，deep 会为每个下标各建一个依赖
	watch(
		() => props.selectedValues && [...props.selectedValues],
		v => v && store.selection.setValues(v),
		{ immediate: true }
	);
	// 初始的 selectedValues 先于列收集，选择列也可能后来才出现：有了 selectable 后重新计算是否全选
	watch(
		() => !!store.states.selectable,
		() => store.selection.updateAllSelected()
	);
	watch(
		() => !!props.selectedValues && !props.primaryKey,
		v => v && new VcError('table', 'selectedValues 需要设置 primaryKey，已忽略'),
		{ immediate: true }
	);

	watch(
		() => [props.data, props.data.length],
		() => {
			store.setData(props.data) && isReady.value && nextTick(updateLayout);
		},
		{ immediate: true }
	);

	// 初始值与数据晚到的情况由上方 data 同步处理
	watch(
		() => props.currentRowValue,
		(v) => {
			if (!props.primaryKey) return;
			store.row.setById(v);
		}
	);

	// 按值比较：模板中的字面量数组每次渲染都是新引用，不应因此重置用户的展开操作
	watch(
		() => props.expandedValues,
		(v, oldV) => {
			if (!v || isEqual(v, oldV)) return;
			store.setExpandedValues(v);
			isReady.value && nextTick(updateLayout);
		},
		{ immediate: true }
	);

	// 行的顺序、可见行或合并变了：重建渲染块
	watch(
		[
			// 本地排序的条件。列在 data 之后才收集，初始的 sort 也由这里生效
			store.sort.condition,
			// 树节点的默认展开状态
			() => props.defaultExpandAll,
			// 开启 / 关闭合并
			// 只看有无，不看函数引用：模板里的内联函数每次渲染都是新引用，按引用监听会让每次父级渲染都整表重算；
			// 换一套合并规则会在 data / 列变化时生效（Block 按 getSpan 引用判断缓存是否失效）
			() => typeof props.getSpan === 'function'
		],
		() => {
			store.updateList();
			isReady.value && nextTick(updateLayout);
		}
	);

	// 开启 / 关闭横向虚拟化
	watch(layout.columnVirtualized, () => layout.updateColumnRange(true));

	// 子行不可选择时，移出已选中的子行
	watch(
		() => props.expandSelectable,
		() => {
			store.selection.clean();
			store.selection.updateAllSelected();
		}
	);

	// v-model:ranges 外部写入；与当前区域相同（自己发出的回写）时跳过
	watch(
		() => props.ranges,
		(v) => {
			if (!v || isEqual(v, store.range.ranges)) return;
			store.range.set(v);
		},
		{ immediate: true, deep: true }
	);

	// v-model:column-layout 外部写回：按 key 设置显隐、固定、列宽并重排；回流（与当前列布局一致）由 applyColumnLayout 识别
	// deep 以便原地修改某项（数组引用不变）也能触发；挂载前的初始值由 Table 挂载时写入
	watch(
		() => props.columnLayout,
		(v, oldV) => {
			// 模板中的字面量数组每次渲染都是新引用：内容不变时跳过（原地修改时新旧为同一引用，不跳过）
			if (v !== oldV && isEqual(v, oldV)) return;
			store.column.applyColumnLayout(v);
		},
		{ deep: true, flush: 'post' }
	);
};
