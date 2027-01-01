/** @jsxImportSource vue */

import { reactive, computed, watch, markRaw, normalizeClass } from 'vue';
import type { ComponentInternalInstance, CSSProperties, Slots, SetupContext, VNodeChild } from 'vue';
import { hasOwn } from '@deot/helper-utils';
import { merge } from 'lodash-es';
import type { Nullable } from '@deot/helper-shared';
import { cellStarts, cellForced, defaultRenderCell, defaultRenderHeader, getColumnType, treeCellPrefix } from './table-column-config';
import { parseWidth, parseMinWidth, scaleLength } from '../utils';
import type { TableColumnProps } from './table-column-props';
import type { CustomerData } from '../../customer/types';
import type { TableProvide, TableSortable } from '../types';
import type { Store } from '../store/store';
import type { TreeNode } from '../store/modules/tree';
import type { TableFilterOptions } from '../table-header/table-filter';

/**
 * 列 states 完整形状：构造期仅初始化核心字段，props 镜像与 render 函数由 `init()` 写入。
 */
export type TableColumnStates = {
	id: string;
	// 列布局（v-model:column-layout）中的 key：构造时为 id，由 store 解析写入——prop；无 prop 的结构列为 type；都没有或重复时为 id；分组为 id
	key: string;
	type: string;

	// props 镜像（init 写入），列上没有设置的取 type 注册的配置（TableColumn.types）
	options?: Record<string, any>;
	line?: number;
	headerLine?: number;
	label?: string;
	labelClass?: string;
	prop?: string;
	width?: number;
	minWidth?: number;
	resizable?: boolean;
	align?: string;
	headerAlign?: string;
	fixed?: boolean | string;
	formatter?: (data: TableColumnRenderData) => VNodeChild;
	selectable?: (row: Record<string, unknown>, rowIndex: number) => boolean;
	reserveSelection?: boolean;
	index?: number | ((rowIndex: number) => number);
	sortable?: TableSortable;
	filterOptions?: TableFilterOptions;
	tooltip?: string | CustomerData | ((data: Pick<TableColumnRenderData, 'column' | 'store'>) => string);

	// 注册时写入
	colspan: number;
	rowspan: number;
	class?: string;
	style?: CSSProperties;

	// 派生（computed，自动解包）
	realAlign: string | null;
	realHeaderAlign: string | null;

	// store / layout 回写
	realWidth?: number;
	// 用户拖动过列宽：保持拖动后的宽度，不再吸收剩余宽度（width prop 变化时清除）
	resized?: boolean;
	hidden?: boolean;
	level?: number;
	stickyOffset?: number;
	stickyStyle?: CSSProperties;
	stickyClass?: string;

	renderHeader?: (data: Pick<TableColumnRenderData, 'column' | 'columnIndex' | 'store'>) => VNodeChild;
	renderCell?: (data: TableColumnRenderData) => VNodeChild;
	// type="expand"：展开行的内容（列的默认插槽）
	renderExpand?: (data: Pick<TableColumnRenderData, 'row' | 'rowIndex' | 'store'>) => VNodeChild;
};

/**
 * renderCell / renderHeader / formatter 等渲染回调的入参。
 */
export interface TableColumnRenderData {
	row: Record<string, unknown>;
	// 字段值：按列的 prop 取值，支持 a.b 路径，取不到时为 undefined
	value?: any;
	// 是否为移动端（MTable）
	mobile?: boolean;
	column: TableColumnStates;
	rowIndex: number;
	columnIndex: number;
	store: Store;
	selected?: boolean;
	level?: number;
	isHead?: boolean;
	isTail?: boolean;
	// 树形列的缩进、展开与加载状态（仅树形表格的树形列）
	treeNode?: TreeNode;
}

type Options = {
	table: TableProvide;
	parentNode?: Nullable<TableColumnNode>;
	instance?: ComponentInternalInstance;
	states?: Partial<TableColumnStates>;
};

// states 内的派生字段（computed），赋值时跳过
const DERIVED_KEYS = ['realAlign', 'realHeaderAlign'] as const;

// 需归一化（resolveWidth / resolveMinWidth）后再写入 states 的 props
const WIDTH_KEYS = ['width', 'minWidth'];

// 保持原引用的对象：外部改其中的字段（如 filterOptions.modelValue）才能同步，不参与 merge 的深拷贝
const REF_KEYS = ['filterOptions', 'options'];

// render 属性：由 applyRenders 包装（插槽优先，渲染时读取属性），不直接写入 states
const RENDER_KEYS = ['renderHeader', 'renderCell', 'renderExpand'];

// 可以由注册的列类型（TableColumn.types）给出缺省值的 props；class、renderCell 另行处理
const TYPE_KEYS = ['width', 'minWidth', 'align', 'headerAlign', 'line', 'formatter'];

// 缺省的最小列宽、特殊列（selection / expand / index / drag，见 cellStarts）的预设宽度：[桌面端 px, 移动端 750 稿]
const MIN_WIDTH = [80, 160];
const PRESET_WIDTH = [cellStarts.selection.width!, 96];

// 数字长度的换算方式：移动端的数字为 750 稿，按 unit（store.states.unit）换算成 px
type Scale = { mobile: boolean; unit: number };

const getPreset = (type: string, key: 'width' | 'minWidth', { mobile, unit }: Scale) => {
	return cellStarts[type]?.[key] && scaleLength(PRESET_WIDTH[+mobile], unit);
};

// 宽度归一化（px）：无法解析（如 'auto'）或缺省时回退为该类型的预设值，不保留原始字符串
const resolveWidth = (type: string, value: number | string | undefined, scale: Scale) => {
	return parseWidth(scaleLength(value, scale.unit)) || getPreset(type, 'width', scale);
};

const resolveMinWidth = (type: string, value: number | string | undefined, scale: Scale) => {
	return parseMinWidth(scaleLength(value, scale.unit))
		|| getPreset(type, 'minWidth', scale)
		|| scaleLength(MIN_WIDTH[+scale.mobile], scale.unit);
};

const assignStates = (target: TableColumnStates, source: Partial<TableColumnStates>) => {
	for (const key in source) {
		if (!hasOwn(source, key) || (DERIVED_KEYS as readonly string[]).includes(key)) continue;
		(target as unknown as Record<string, unknown>)[key] = (source as unknown as Record<string, unknown>)[key];
	}
};

export class TableColumnNode {
	/**
	 * 列的全部响应式数据（唯一列对象）：
	 * 	- 内部（store / layout / header / body）读写 `node.states.*`；
	 * 	- 对外（slot / emit / renderCell / 用户回调）直接传该对象。
	 */
	states = (() => {
		const v = reactive({
			id: '',
			type: 'default',
			colspan: 1,
			rowspan: 1,
			align: '',
			headerAlign: '',
			minWidth: 80,
			resizable: true,
			hidden: false,
			fixed: false,
			realAlign: computed(() => {
				return v.align
					? 'is-' + v.align
					: null;
			}),
			realHeaderAlign: computed(() => {
				return v.headerAlign
					? 'is-' + v.headerAlign
					: v.realAlign;
			}),
		}) as TableColumnStates;
		return v;
	})();

	childNodes: TableColumnNode[] = reactive([]);

	table!: TableProvide;
	parentNode: Nullable<TableColumnNode> = null;
	// 克隆节点（cloneNode）对应的原节点；原节点为 null
	origin: Nullable<TableColumnNode> = null;
	instance!: ComponentInternalInstance;
	// 组件的 props（init 时记下）：列布局恢复默认时按它还原
	private props: Nullable<TableColumnProps> = null;
	// type 注册的配置（TableColumn.types），内置类型为 undefined；props 不是响应式字段，init 之后才能读取
	private preset = computed(() => getColumnType(this.props?.type));

	constructor(options: Options) {
		// 节点自身不做深层代理（states / childNodes 已各自 reactive），
		// 同时保证存入 store.states 后取出的仍是原始实例（identity 稳定）
		markRaw(this);
		this.table = options.table;
		this.parentNode = options.parentNode ?? null;

		options.instance && (this.instance = options.instance);
		options.states && assignStates(this.states, options.states);
		this.states.key ??= this.states.id;
	}

	private get scale(): Scale {
		return { mobile: !!this.table.mobile, unit: this.table.store.states.unit };
	}

	/**
	 * 列的属性：没有设置时取 type 注册的配置
	 * @param key 属性名
	 * @returns 属性的值
	 */
	private getProp<K extends keyof TableColumnProps>(key: K): TableColumnProps[K] {
		const value = this.props![key];
		if (value != null || !TYPE_KEYS.includes(key)) return value;
		return (this.preset.value as Partial<TableColumnProps> | undefined)?.[key] as TableColumnProps[K];
	}

	/**
	 * 由组件 props 初始化 states，并绑定 props 监听
	 * 	1) defaults + cellStarts + props（含 type 注册的配置，见 getProp）合并（merge 跳过 undefined，保留 cellStarts 的宽度等预设）
	 * 	2) 特定类型的强制属性（cellForced）
	 * 	3) 宽度归一化（width/minWidth/realWidth）
	 * 	4) renderHeader / renderCell 包装
	 * @param props ~
	 * @param slots ~
	 * @param attrs ~
	 */
	init(props: TableColumnProps, slots: Slots, attrs: SetupContext['attrs']) {
		this.props = props;
		const getClass = () => normalizeClass([attrs.class, this.preset.value?.class]);
		const defaults: Partial<TableColumnStates> = {
			colspan: 1,
			rowspan: 1,
			class: getClass(),
			style: attrs.style as CSSProperties,
			...cellStarts[props.type],
			id: this.states.id
		};

		const propsData = Object.keys(props).reduce((pre, key) => {
			if (RENDER_KEYS.includes(key) || REF_KEYS.includes(key)) return pre;
			pre[key] = this.getProp(key as keyof TableColumnProps);
			return pre;
		}, {} as Partial<TableColumnStates>);

		let column = merge(defaults, propsData);
		column.filterOptions = props.filterOptions;
		column.options = props.options;

		column = this.applyForcedProps(column);
		column = this.applyWidth(column);
		column = this.applyRenders(column, props, slots);

		assignStates(this.states, column);
		this.registerWatchers(props);
		// type 变化后换成新类型的 class
		watch(() => this.preset.value?.class, () => { this.states.class = getClass(); });
	}

	/**
	 * 监听 props 同步 states，并在布局相关字段变化时重排。
	 * @param props ~
	 */
	private registerWatchers(props: TableColumnProps) {
		Object.keys(props).forEach((key) => {
			// 宽度需归一化后写入，见下方；render 属性在渲染时读取
			if (WIDTH_KEYS.includes(key) || RENDER_KEYS.includes(key)) return;
			watch(
				() => this.getProp(key as keyof TableColumnProps),
				(v) => { (this.states as Record<string, unknown>)[key] = v; }
			);
		});

		// 影响布局
		watch(() => [props.fixed, props.hidden], () => {
			this.table.store.scheduleLayout(true);
		});
		// 列布局中的 label、key（取 prop）随之更新
		watch(() => [props.label, props.prop], () => {
			this.table.store.column.syncMeta();
		});
		// 与 applyWidth 一致的归一化；换算单位（scale）变化时一并重算。拖动过的列宽随之作废，列布局中不再带 width
		watch(() => resolveWidth(this.states.type, this.getProp('width'), this.scale), (v) => {
			this.states.width = v;
			this.states.realWidth = v;
			this.states.resized = false;
			this.table.store.scheduleLayout(false);
			this.table.store.column.syncMeta();
		});
		watch(() => resolveMinWidth(this.states.type, this.getProp('minWidth'), this.scale), (v) => {
			this.states.minWidth = v;
			this.table.store.scheduleLayout(false);
		});
	}

	/**
	 * 设置列宽（拖动表头边缘、列布局写回）：之后保持该宽度，不再吸收剩余宽度
	 * @param size 列宽（px）
	 */
	setWidth(size: number) {
		const { states } = this;
		states.width = states.minWidth = states.realWidth = size;
		states.resized = true;
	}

	/**
	 * 列宽回到 width / minWidth 属性
	 */
	resetWidth() {
		if (!this.props) return;
		this.applyWidth(this.states);
		this.states.resized = false;
	}

	/**
	 * 显隐、固定与列宽回到属性的值（列布局恢复默认）
	 */
	restore() {
		const { states, props } = this;
		states.hidden = !!props?.hidden;
		states.fixed = props?.fixed ?? false;
		states.resized && this.resetWidth();
	}

	/**
	 * 对于特定类型的 column，某些属性不允许被覆盖
	 * 如 type: selection | index | expand
	 * @param column ~
	 * @returns ~
	 */
	private applyForcedProps(column: Partial<TableColumnStates>) {
		const source = cellForced[column.type!] || {};
		Object.keys(source).forEach((prop) => {
			const value = (source as Record<string, unknown>)[prop];
			if (value !== void 0) {
				(column as Record<string, unknown>)[prop] = prop === 'class'
					? `${column.class ? `${column.class} ` : ''}${value}`
					: value;
			}
		});
		return column;
	}

	/**
	 * width / minWidth / realWidth 归一化
	 * @param column ~
	 * @returns ~
	 */
	private applyWidth(column: Partial<TableColumnStates>) {
		const { type } = this.props!;
		column.width = resolveWidth(type, this.getProp('width'), this.scale);
		column.minWidth = resolveMinWidth(type, this.getProp('minWidth'), this.scale);

		column.realWidth = typeof column.width === 'undefined' ? column.minWidth : column.width;
		return column;
	}

	/**
	 * column
	 *   -> renderHeader: 渲染头部
	 *   -> renderCell: 渲染单元格
	 *   -> renderExpand: 展开行内容（type="expand"）
	 * 依次取插槽、同名 render 属性、内置渲染（特殊列的 cellForced / 默认渲染）；属性在渲染时读取，变化后无需重新包装。
	 * 注册的列类型给出的 renderCell 排在列的 formatter 之后：列上写了 formatter 就由默认渲染输出它
	 * @param column ~
	 * @param props ~
	 * @param slots ~
	 * @returns ~
	 */
	private applyRenders(column: Partial<TableColumnStates>, props: TableColumnProps, slots: Slots) {
		// 自定义表头（header 插槽、renderHeader）不走 header-line，保持单行省略、高度由内容撑开
		const builtinHeader = column.renderHeader || defaultRenderHeader;
		column.renderHeader = data => (slots.header || props.renderHeader || builtinHeader)(data);

		if (column.type === 'expand') {
			// 展开列：单元格为展开图标（cellForced），默认插槽 / renderExpand 为展开行的内容
			const builtinCell = column.renderCell!;
			column.renderCell = (data: TableColumnRenderData) => (
				<div class="vc-table__cell">
					{ builtinCell(data) }
				</div>
			);
			column.renderExpand = data => (slots.default || props.renderExpand)?.(data);
			return column;
		}

		const forcedCell = column.renderCell;
		// 每列算一次，不在每格里重复判断；插槽不是响应式的，仍在渲染时读取
		const renderer = computed(() => props.renderCell
			|| forcedCell
			|| (!props.formatter && this.preset.value?.renderCell)
			|| defaultRenderCell);
		column.renderCell = (data: TableColumnRenderData) => {
			const children = (slots.default || renderer.value)(data);

			// 树形列：缩进 + 展开图标（叶子行为占位，保持对齐）
			const prefix = treeCellPrefix(data);

			const { placeholder } = this.table.props;
			const contentPlaceholder = typeof placeholder === 'function' ? placeholder() : placeholder;
			return (
				<div class="vc-table__cell">
					{prefix}
					{children === undefined || children === '' || children === null ? contentPlaceholder : children}
				</div>
			);
		};
		return column;
	}

	/**
	 * 浅克隆当前节点（类似 Element.prototype.cloneNode）：
	 * states 复制为独立 reactive 副本，避免 columnsToRowsEffect 写入 level/colspan/rowspan 污染原节点；
	 * 子节点默认空，由调用方传入（如 cloneVisibleTree 过滤后的可见子树）。
	 * leaf 列通常不调用，在调用方保持原引用。
	 * @param childNodes 挂载到克隆节点上的子节点
	 * @returns 克隆节点
	 */
	cloneNode(childNodes: TableColumnNode[] = []) {
		const source = { ...this.states } as Partial<TableColumnStates>;
		for (const key of DERIVED_KEYS) {
			delete (source as Record<string, unknown>)[key];
		}
		const cloned = new TableColumnNode({
			table: this.table,
			parentNode: this.parentNode,
			instance: this.instance,
			states: source
		});
		cloned.childNodes.push(...childNodes);
		cloned.origin = this.origin ?? this;
		return cloned;
	}
}
