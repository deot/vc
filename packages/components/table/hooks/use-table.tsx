/** @jsxImportSource vue */

import { provide, computed, ref, watch, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, onUpdated, onUnmounted } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import { debounce } from 'lodash-es';
import { Resize } from '@deot/helper-resize';
import { useRem } from '@deot/vc-hooks';
import { parseHeight } from '../utils';

import { Store, useStates } from '../store';

// Table
import { TableBody } from '../table-body';
import { TableHeader } from '../table-header';
import { TableFooter } from '../table-footer';
import { renderColumnOptions } from '../table-column';
import { TableFilter } from '../table-header/table-filter';
import { Affix as DesktopAffix } from '../../affix';
import { Checkbox as DesktopCheckbox } from '../../checkbox';
import { Popover as DesktopPopover } from '../../popover';
import { RecycleList as DesktopRecycleList } from '../../recycle-list';
import { Scroller as DesktopScroller } from '../../scroller/scroller';
import { Spin as DesktopSpin } from '../../spin';
import { Customer } from '../../customer';
import { useEmpty } from '../../customer/use-empty';

import type { Props, emits } from '../table-props';
import type { TableComponents, TableSheetOptions } from '../types';
import { useHeightObserver } from './use-height-observer';
import { useLazyTail } from './use-lazy-tail';
import { useLoadData } from './use-load-data';
import { usePropsSync } from './use-props-sync';
import { useScrollSync } from './use-scroll-sync';
import { useWheelForward } from './use-wheel-forward';
import { useBlockDrag } from './use-block-drag';
import { useColumnDrag } from './use-column-drag';
import { useColumnMotion } from './use-column-motion';
import { useResize } from './use-resize';
import { useRangeSelect } from './use-range-select';
import { useRangePaint } from './use-range-paint';
import { useRangeKeyboard } from './use-range-keyboard';
import type { Nullable } from '@deot/helper-shared';
import { getPortalElement } from '../../portal/utils';
import { useUid } from '../../vc/hydration';

export type Slots = SlotsType<{
	default?: () => any;
	empty?: () => any;
	append?: () => any;
}>;

const COMPONENT_NAME = 'vc-table';

const DESKTOP_COMPONENTS: TableComponents = {
	Affix: DesktopAffix,
	Checkbox: DesktopCheckbox,
	Filter: TableFilter,
	Popover: DesktopPopover,
	RecycleList: DesktopRecycleList,
	Scroller: DesktopScroller,
	Spin: DesktopSpin
};

export type TableOptions = {
	// 移动端（MTable）：根节点加标记类 vcm-table，尺寸由 mobile/style.scss 覆盖局部变量；
	// 数字 width / height / maxHeight / rowHeight / indent 与列的 width / minWidth 为 750 稿长度（随 --vc-rem 换算成 px）
	mobile?: boolean;
	// 内部用到的组件，MTable 传入移动端的版本（桌面端入口不引入移动端代码）
	components?: Partial<TableComponents>;
};

/**
 * 表格的全部状态与渲染，Table / MTable 共用
 * @param props ~
 * @param context ~
 * @param options ~
 * @returns 渲染函数
 */
export const useTable = (
	props: Props,
	context: SetupContext<typeof emits, Slots>,
	options: TableOptions = {}
) => {
	const { slots, expose, emit } = context;
	const { mobile = false } = options;
	const components: TableComponents = { ...DESKTOP_COMPONENTS, ...options.components };
	const { Affix } = components;
	const name = mobile ? `${COMPONENT_NAME} vcm-table` : COMPONENT_NAME;

	const instance = getCurrentInstance()!;
	const getEmpty = useEmpty(props, slots, { name: 'Table', mobile });

	const store = new Store({ table: instance, mobile });
	const { layout } = store;

	// 移动端的数字长度（列宽、高度、行高）是 750 稿：按 unit（1 个单位的 px）换算成 px 后进入布局，之后的计算两端相同
	const rem = mobile ? useRem({ element: getPortalElement() }) : undefined;
	if (rem) {
		store.states.unit = rem.value;
		watch(rem, (v) => {
			store.states.unit = v;
		});
	}

	const resizeState = ref({
		width: null,
		height: null
	});

	const tableWrapper = ref<Nullable<HTMLElement>>(null);
	// refs
	const hiddenColumns = ref<Nullable<HTMLElement>>(null);
	const headerWrapper = ref<any>(null);

	const body = ref<any>();
	const appendWrapper = ref<any>(null);
	const footerWrapper = ref<any>(null);
	// 底部 dock：横向滚动条锚点 + 合计行，由 affix 的 bottom 项整体吸底
	const bottomWrapper = ref<any>(null);
	const barAnchor = ref<Nullable<HTMLElement>>(null);
	const affixHeader = ref<any>(null);
	const affixFooter = ref<any>(null);

	const isReady = ref(false);

	const states = useStates({
		columns: 'columns',
		isGroup: 'isGroup'
	}, store);

	const classes = computed(() => {
		return {
			'vc-table--fit': props.fit,
			'vc-table--striped': props.stripe,
			'vc-table--border': props.border || states.isGroup,
			'vc-table--divider': props.border || props.divider,
			'vc-table--scrollable-x': layout.states.scrollX,
			'vc-table--scrollable-y': layout.states.scrollY,
			'vc-table--remote': layout.remote.value,
			'vc-table--enable-row-transition': (store.states.data || []).length !== 0 && (store.states.data || []).length < 100,
			[`vc-table--${props.size}`]: true
		};
	});

	const scroller = computed(() => {
		return body.value?.target;
	});
	const { usesRecycleList } = layout;

	const bodyScroller = computed(() => {
		return usesRecycleList.value
			? scroller.value?.scroller
			: scroller.value;
	});

	const bodyXWrapper = computed(() => {
		return bodyScroller.value?.wrapper;
	});

	// 兼容保留：纵向与横向为同一个滚动容器
	const bodyYWrapper = computed(() => bodyXWrapper.value);

	// 表体是否出现纵向滚动：取 Scroller 实测的内容高度 / 视口高度（响应式，内容或尺寸变化时随之更新）
	watch(
		() => {
			const target = bodyScroller.value;
			return !!target && target.scrollHeight > target.clientHeight;
		},
		(v) => {
			layout.states.scrollY = v;
		},
		{ immediate: true }
	);

	const shouldUpdateHeight = computed(() => {
		return !!props.height || !!props.maxHeight;
	});

	const bodyWidthStyle = computed(() => {
		const { bodyWidth: $bodyWidth } = layout.states;
		return { width: $bodyWidth ? $bodyWidth + 'px' : '' };
	});

	const bodyHeightStyle = computed(() => {
		const { headerHeight, bodyHeight: $bodyHeight, footerHeight } = layout.states;
		if (props.height) {
			// 表体高度还没算出来，或算不出有效值（表格比表头 + 合计行还矮）时以表格高度为上限：
			// 不设高度时虚拟列表会被内容撑开，把已构建的行全部渲染一遍（设置 rowHeight 时全部行一次构建完，行数多时首屏会卡住）
			const height = $bodyHeight > 0 ? $bodyHeight : parseHeight(props.height, store.states.unit);
			return {
				height: height ? height + 'px' : ''
			};
		} else if (props.maxHeight) {
			const maxHeight = parseHeight(props.maxHeight, store.states.unit);
			if (maxHeight) {
				return {
					'max-height': (maxHeight - (footerHeight || 0) - (props.showHeader ? (headerHeight || 0) : 0)) + 'px'
				};
			}
		}
		return {};
	});

	const affixOptions = computed(() => {
		const fluidHeight = !props.height && !props.maxHeight;
		const source = Array.isArray(props.affix)
			? props.affix
			: [props.affix, props.affix];
		return (['top', 'bottom'] as const).map((placement, index) => {
			const item = source[index];
			const isObject = !!item && typeof item === 'object';
			return {
				placement,
				fixed: true,
				// 活动范围限定为表体：表头不越过表体底部、底部 dock（横向滚动条 + 合计行）不越过表体顶部，表格滚出后随之离开
				target: `.${tableId} .vc-table__body-wrapper`,
				...(isObject ? item : {}),
				disabled: !fluidHeight || !item || (isObject && (item as any).disabled)
			};
		});
	});

	let isUnMount = false;

	// 兼容保留：scrollY 已随 Scroller 实测自动更新，这里只重算列宽
	const updateScrollY = () => {
		if (isUnMount) return;
		layout.updateColumnsWidth();
	};

	// 吸顶表头、吸底 dock（横向滚动条 + 合计行）重算边界
	const refreshAffix = () => {
		nextTick(() => {
			affixHeader.value?.refresh?.();
			affixFooter.value?.refresh?.();
		});
	};

	// 重算各区域高度，刷新滚动条与吸附边界
	const refreshHeight = () => {
		shouldUpdateHeight.value && layout.updateElsHeight();
		// 虚拟行只需刷新视口几何与可见范围；非虚拟表格刷新 Scroller 的滚动条
		usesRecycleList.value
			? scroller.value?.refreshViewport?.()
			: scroller.value?.refresh?.();
		refreshAffix();
	};

	/**
	 * 更新表格自身的布局：列宽、各区域高度、吸附边界
	 *
	 * 数据变化、列变化、尺寸变化等自动场景只走这里。虚拟行由内部 RecycleList 自行感知数据与尺寸变化，
	 * 不能在这里整体重测：那会让每次数据变化都把已构建的行重新渲染、测量一遍
	 */
	const updateLayout = () => {
		if (isUnMount) return;

		layout.updateColumnsWidth();
		refreshHeight();
	};

	/**
	 * 对 Table 进行重新布局，并强制重新测量虚拟行。
	 * 当 Table 或其祖先元素由隐藏切换为显示时，可能需要调用此方法
	 */
	const refreshLayout = () => {
		if (isUnMount) return;
		updateLayout();
		usesRecycleList.value && scroller.value?.refreshLayout?.();
	};

	// 用于多选表格，切换所有行的选中状态
	const toggleAllSelection = () => {
		store.selection.toggleAll();
	};

	// 用于单选表格，设定某一行为选中行，如果调用时不加参数，则会取消目前高亮行的选中状态。
	const setCurrentRow = (row: any) => {
		store.row.set(row);
	};

	// 用于多选表格，切换某一行的选中状态，如果使用了第二个参数，则是设置这一行选中与否（selected 为 true 则选中）
	const toggleRowSelection = (row: any, selected?: boolean, emitChange?: boolean) => {
		store.selection.toggle(row, selected, emitChange);
		store.selection.updateAllSelected();
	};

	// 用于可展开表格与树形表格，切换某一行的展开状态;如果使用了第二个参数，则是设置这一行展开与否（expanded 为 true 则展开）
	const toggleRowExpansion = (row: any, expanded?: boolean) => {
		store.toggleRowExpansion(row, expanded);
	};

	// 用于多选表格，清空用户的选择
	const clearSelection = () => {
		store.selection.clear();
	};

	const handleResize = () => {
		if (!isReady.value) return;
		let shouldUpdateLayout = false;
		const el = instance.vnode.el!;
		const { width: oldWidth, height: oldHeight } = resizeState.value;

		const width = el.offsetWidth;
		if (oldWidth !== width) {
			shouldUpdateLayout = true;
		}

		const height = el.offsetHeight;
		if (shouldUpdateHeight.value && oldHeight !== height) {
			shouldUpdateLayout = true;
		}

		if (shouldUpdateLayout) {
			resizeState.value = {
				width,
				height
			};

			updateLayout();
		}
	};

	const handleMouseLeave = () => {
		store.row.setHoverIndex(null);
		resize.handleMouseleave();
	};

	// 表头 / 合计行与表体横向滚动一致，并维护根节点 is-scrolling-* 类名
	const { handleScrollX, handleSectionScroll } = useScrollSync({ tableWrapper, headerWrapper, footerWrapper, bodyScroller, store });

	/**
	 * 表头、合计行高度变化（header-line 随列宽 / 文案换行、合计行数增减、自定义内容变化等）：
	 * 表格根节点尺寸可能不变（如固定 height），须单独观察，重算表体高度并刷新滚动条与吸附。
	 * 只处理高度，宽度变化由根节点的 handleResize 负责；不重算列宽，列宽与两者的高度无关，不会循环。
	 *
	 * 重新出现（切换 showHeader / showSummary / affix，隐藏后显示）也会走到这里：
	 * 浏览器已把它们的 scrollLeft 归零且不派发 scroll，须与表体重新对齐
	 */
	const handleSectionResize = () => {
		if (!isReady.value) return;
		refreshHeight();
		handleScrollX();
	};
	useHeightObserver(headerWrapper, handleSectionResize);
	useHeightObserver(footerWrapper, handleSectionResize);

	// 在表头 / 底部 dock 上滚轮时转交给表体滚动；自行管理 Wheel 的挂载与卸载
	useWheelForward({ headerWrapper, bottomWrapper, bodyScroller });

	// 不论 fit 与否都监听：fit=false 时 scrollX（及固定列阴影）同样依赖容器宽度
	const bindEvents = () => {
		Resize.on(instance.vnode.el as any, handleResize);
	};

	const unbindEvents = () => {
		Resize.off(instance.vnode.el as any, handleResize);
	};
	// 列宽在本轮渲染之前重算（同一轮多次合并为一次）：剩余宽度随改动一起重新分配。
	// 若也等防抖，中间几帧只有被改的列是新宽度，其余列先被挤开再跳回
	const widthVersion = ref(0);
	watch(widthVersion, () => isReady.value && layout.updateColumnsWidth());

	// 表体高度、滚动条与吸附依赖渲染后的 DOM，防抖后统一刷新
	const flushLayout = debounce(() => updateLayout(), 50);
	const debouncedUpdateLayout = () => {
		widthVersion.value++;
		flushLayout();
	};

	// 把 props 同步进 store / layout；其中 immediate 的 watch 会在此处立即执行，须保持调用位置
	usePropsSync(props, store, { isReady, updateLayout });

	// append 的延迟展示：记录并转发 load-change；普通表格挂载即推送行数，须在 data 同步进 store 之后
	const { loadState, handleLoadChange, isTailHidden } = useLazyTail(props, store, usesRecycleList, emit, refreshAffix);

	// 触底加载（loadData）
	const { loadData, reset } = useLoadData(props, store, { scroller, isReady, updateLayout });

	// 空状态：触底加载时等远程结束仍没有行才算空，首次加载中、加载失败由表体的加载提示表达
	const isEmpty = computed(() => {
		return store.states.data.length === 0 && (!layout.remote.value || loadState.value.isEnd);
	});

	// 拖拽排序：整行拖拽（draggable 第一项）与锚点拖拽（type="drag" 列的把手）
	const blockDrag = useBlockDrag({
		props,
		store,
		emit,
		tableWrapper,
		headerWrapper,
		bottomWrapper,
		bodyXWrapper,
		virtual: usesRecycleList,
		setMotionOrigin: (block, top) => body.value?.getMotion()?.setOrigin(block, top)
	});

	// 列换位、显隐、固定变化时整列平移（animated）
	const columnMotion = useColumnMotion({ props, store, tableWrapper, headerWrapper, bottomWrapper, bodyXWrapper });

	// 列拖拽（draggable 第二项）：拖动表头调整列顺序
	const columnDrag = useColumnDrag({
		store,
		emit,
		tableWrapper,
		headerWrapper,
		bottomWrapper,
		bodyXWrapper,
		setMotionOrigin: columnMotion.setOrigin
	});

	// 拖动调整行高与列宽（resizable）：表体单元格的下缘、表头叶子单元格的右缘
	const resize = useResize({ store, emit, tableWrapper });

	// 区域选择（rangeSelectable）：按下拖动框选；区域变化时刷新已渲染的格子
	const rangeSelect = useRangeSelect({ store, tableWrapper, headerWrapper, bottomWrapper, bodyXWrapper, scroller, usesRecycleList });
	useRangePaint({ store, tableWrapper });
	useRangeKeyboard({ store, emit, tableWrapper, scrollToCell: rangeSelect.scrollToCell });

	// 按下：拖拽区交给尺寸调整，表体单元格先交给行拖拽（开启区域选择时只认把手），其余交给区域选择，表头单元格交给列拖拽
	const handleMousedown = (e: MouseEvent) => {
		resize.handleMousedown(e)
		|| blockDrag.handleMousedown(e)
		|| rangeSelect.handleMousedown(e)
		|| columnDrag.handleMousedown(e);
	};
	const handleTouchstart = (e: TouchEvent) => {
		blockDrag.handleTouchstart(e) || columnDrag.handleTouchstart(e);
	};

	const tableId = useUid('table');
	onMounted(() => {
		bindEvents();
		store.column.sortTree();
		// 挂载前给的列布局（如从存储恢复）：先写到列上，首次发出的 update:columnLayout 即为恢复后的结果
		props.columnLayout.length && store.column.applyColumnLayout(props.columnLayout);
		store.updateColumns();
		updateLayout();

		resizeState.value = {
			width: (instance.vnode.el as any).offsetWidth,
			height: (instance.vnode.el as any).offsetHeight
		};

		isReady.value = true;
		// 挂载前写入的 v-model:ranges 原样保留，列收集完成后按行列数整理
		store.range.sync();
	});

	// 带 key 的列移动只移动 DOM、不触发列的挂载/卸载：Table 重渲染后按 DOM 顺序校正顶层列（分组内由分组列校正）
	onUpdated(() => {
		store.column.sort() && store.scheduleLayout(true);
	});

	// 卸载时子列逐个移除：先退出就绪，列不再逐个触发整表重算（列、合并、区域、update:columnLayout 等）
	onBeforeUnmount(() => {
		isReady.value = false;
	});

	onUnmounted(() => {
		isUnMount = true;
		unbindEvents();
	});

	/**
	 * 导出表格的标准结构：表头、表体、合计行与合并，交给业务生成 CSV / Excel 等
	 * @param sheetOptions 选项，见 TableSheetOptions
	 * @returns 见 TableSheet
	 */
	const getSheet = (sheetOptions?: TableSheetOptions) => store.sheet.get(sheetOptions);

	const exposed = {
		bodyXWrapper,
		bodyYWrapper,
		tableId,
		mobile,
		components,
		store,
		layout,
		updateScrollY,
		refreshLayout,
		refreshAffix,
		loadData,
		reset,
		toggleAllSelection,
		setCurrentRow,
		toggleRowSelection,
		toggleRowExpansion,
		clearSelection,
		getSheet,
		scroller,
		tableWrapper,
		headerWrapper,
		appendWrapper,
		footerWrapper,
		bottomWrapper,
		barAnchor,
		resizeState,
		debouncedUpdateLayout,
		isReady,
		hiddenColumns,
		props,
		emit
	};
	expose(exposed);
	provide('vc-table', exposed);
	return () => {
		return (
			<div
				ref={tableWrapper}
				class={[classes.value, tableId, name]}
				style={{
					'--vc-table-columns': layout.templateColumns.value,
					'--vc-table-width': layout.remote.value ? `${layout.states.tableWidth}px` : void 0
				}}
				role={store.tree.isTree ? 'treegrid' : store.range.enabled ? 'grid' : 'table'}
				aria-multiselectable={store.range.enabled || void 0}
				// 横向虚拟化时只渲染部分列：给出总列数，格子带 aria-colindex（见 TableGrid）
				aria-colcount={layout.columnVirtualized.value ? states.columns.length : void 0}
				onMouseleave={handleMouseLeave}
				onMousedown={handleMousedown}
				onClick={rangeSelect.handleClick}
				onMousemove={layout.resizable.value.includes(true) ? resize.handleMousemove : void 0}
				// 触摸按下不阻止默认行为，以 passive 监听
				onTouchstartPassive={handleTouchstart}
			>
				<div ref={hiddenColumns} class="vc-table__hidden">
					{ renderColumnOptions(props.columns) }
					{ slots.default?.() }
				</div>
				{
					props.showHeader && (
						<Affix ref={affixHeader} {...affixOptions.value[0]}>
							<div
								ref={headerWrapper}
								class="vc-table__header-wrapper"
								onScroll={handleSectionScroll}
							>
								<TableHeader
									border={props.border}
									sort={props.sort}
									style={bodyWidthStyle.value}
								/>
							</div>
						</Affix>
					)
				}
				{
					states.columns.length > 0 && (
						<TableBody
							ref={body}
							height-style={[bodyHeightStyle.value]}
							onScroll={handleScrollX}
							onLoadChange={handleLoadChange}
						>
							{
								isEmpty.value && (
									<div class="vc-table__empty-placeholder" style={[bodyWidthStyle.value]} />
								)
							}
							{
								slots.append && !isTailHidden.value && (
									<div ref={appendWrapper} class="vc-table__append-wrapper">
										{ slots.append() }
									</div>
								)
							}
						</TableBody>
					)
				}
				{
					// 与表体同一次渲染挂载：Affix 只在挂载时解析一次 target（表体）
					states.columns.length > 0 && (
						<Affix ref={affixFooter} {...affixOptions.value[1]}>
							<div ref={bottomWrapper} class="vc-table__bottom">
								{/* 流式高度下横向滚动条 Teleport 到这里，随 dock 吸底 */}
								<div ref={barAnchor} class="vc-table__bar-x" />
								{
									store.summary.rowCount.value > 0 && (
										<div
											vShow={store.states.data.length > 0}
											ref={footerWrapper}
											class="vc-table__footer-wrapper"
											onScroll={handleSectionScroll}
										>
											<TableFooter style={bodyWidthStyle.value} />
										</div>
									)
								}
							</div>
						</Affix>
					)
				}
				{
					isEmpty.value && (
						<div class="vc-table__empty-wrapper">
							<Customer
								tag="span"
								class="vc-table__empty-text"
								render={getEmpty()}
							/>
						</div>
					)
				}
				<div
					vShow={resize.session.value?.zone.axis === 'column'}
					ref={resize.proxies.column}
					class="vc-table__column-resize-proxy"
				/>
				<div
					vShow={resize.session.value?.zone.axis === 'row'}
					ref={resize.proxies.row}
					class="vc-table__row-resize-proxy"
				/>
				{/* 调整中的尺寸数值：文字与坐标由 useResize 直接写入 */}
				<div
					vShow={!!resize.session.value}
					ref={resize.label}
					class="vc-table__resize-label"
					aria-hidden="true"
				/>
			</div>
		);
	};
};
