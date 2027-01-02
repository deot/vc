import type { ExtractPropTypes, PropType } from 'vue';
import { pick } from 'lodash-es';
import { props as selectProps } from '../select/select-props';
import type { TreeKeyValue } from './store/constant';
import { KEY_VALUE } from './store/constant';
import type {
	TreeAllowDragPayload,
	TreeAllowDropPayload,
	TreeCheckChangePayload,
	TreeCheckPayload,
	TreeCheckStrategy,
	TreeCurrentChangePayload,
	TreeNodeDragEndPayload,
	TreeNodeDragOverPayload,
	TreeNodeDragPayload,
	TreeNodeDropPayload,
	TreeNodeEventPayload,
	TreeNodeExpandChangePayload
} from './types';
import { renderType, valueType } from '../customer/customer-props';
import { defineEvents } from '../_internal/events';

interface Events {
	'update:modelValue': [value: any, summary: Omit<TreeCheckPayload, 'node' | 'data' | 'checked'>];
	'change': [value: any, summary: Omit<TreeCheckPayload, 'node' | 'data' | 'checked'>];
	'check': [payload: TreeCheckPayload];
	'check-change': [payload: TreeCheckChangePayload];
	'current-change': [payload: TreeCurrentChangePayload];
	'node-click': [payload: TreeNodeEventPayload];
	'node-contextmenu': [payload: TreeNodeEventPayload];
	'node-expand-change': [payload: TreeNodeExpandChangePayload];
	'node-dragstart': [payload: TreeNodeDragPayload];
	'node-dragend': [payload: TreeNodeDragEndPayload];
	'node-drop': [payload: TreeNodeDropPayload];
	'node-dragleave': [payload: TreeNodeDragOverPayload];
	'node-dragenter': [payload: TreeNodeDragOverPayload];
	'node-dragover': [payload: TreeNodeDragOverPayload];
}

export const emits = defineEvents<Events>({
	'update:modelValue': null,
	'change': null,
	'check': null,
	'check-change': null,
	'current-change': null,
	'node-click': null,
	'node-contextmenu': null,
	'node-expand-change': null,
	'node-dragstart': null,
	'node-dragend': null,
	'node-drop': null,
	'node-dragleave': null,
	'node-dragenter': null,
	'node-dragover': null
});

const selectKeys = [
	'separator',
	'numerable',
	'nullValue',
	// 只渲染视口附近的行（RecycleList），沿用所在的滚动容器（外层 Scroller、浮层或页面）
	'virtualized'
] as const;

export const props = {
	...(pick(selectProps, selectKeys) as Pick<typeof selectProps, typeof selectKeys[number]>),
	// 展开、收起、过滤、增删、拖拽落下时，节点滑到新的位置。未传时读全局配置 Tree.animated，仍缺省为 false
	animated: {
		type: Boolean,
		default: void 0
	},
	renderNodeLabel: renderType,
	// 已废弃：铺平渲染后不再区分，保留以兼容
	renderNodeAfterExpand: {
		type: Boolean,
		default: true
	},
	showCheckbox: {
		type: Boolean,
		default: false
	},
	accordion: {
		type: Boolean,
		default: false
	},
	allowDispatch: {
		type: Boolean,
		default: true
	},
	// 勾选数量，与 Select 同义：1 为互斥单选（父子不联动）；大于 1 为多选，最多 max 项（按回填的值计数），选满后未勾选的节点不可勾选；0 为不限
	max: {
		type: Number,
		default: 0,
		validator: (v: any) => v >= 0,
	},
	// 确保所有value是唯一的; 否则会出现问题
	data: {
		type: Array,
		default: () => ([])
	},
	emptyText: {
		type: valueType,
		default: undefined
	},
	// 勾选联动与 v-model 回填方式，见 TreeCheckStrategy
	checkStrategy: {
		type: String as PropType<TreeCheckStrategy>,
		default: 'all'
	},
	defaultExpandAll: Boolean,
	expandOnClickNode: {
		type: Boolean,
		default: true
	},
	checkOnClickNode: Boolean,
	checkDescendants: {
		type: Boolean,
		default: false
	},
	autoExpandParent: {
		type: Boolean,
		default: true
	},
	// checkedValues -> modelValue
	modelValue: [String, Number, Array] as PropType<string | number | any[]>,
	// Value[]
	expandedValues: {
		type: Array as PropType<(string | number)[]>,
		default: () => ([])
	},
	currentNodeValue: [String, Number],
	draggable: {
		type: Boolean,
		default: false
	},
	// 节点能否被拖动
	allowDrag: Function as PropType<(data: TreeAllowDragPayload) => boolean>,
	// 能否放到目标节点的某个区域（before / inner / after 分别询问）
	allowDrop: Function as PropType<(data: TreeAllowDropPayload) => boolean>,
	lazy: {
		type: Boolean,
		default: false
	},
	highlightCurrent: Boolean,
	loadData: Function,
	filterNode: Function,
	indent: {
		type: Number,
		default: 18
	},
	// 连接线：竖线连接同级节点；展开图标改为方框加减号，叶子节点为文件图标
	showLine: Boolean,
	iconClass: String,
	keyValue: {
		type: Object as PropType<Partial<TreeKeyValue>>,
		default: () => (KEY_VALUE)
	}
};
export type Props = ExtractPropTypes<typeof props>;
