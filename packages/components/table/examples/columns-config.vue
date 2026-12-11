<!-- 配置写法：Table 的 columns 与 TableColumn 等价——单层 + render 属性、多级表头、展开列、与模板混用；数组增删、重排、改字段即时生效 -->
<template>
	<div class="columns-config">
		<ol class="columns-config__steps">
			<li>每项的字段与 TableColumn 的属性同名：renderHeader / renderCell / renderExpand 对应 header 插槽、默认插槽、展开列的默认插槽</li>
			<li>formatter 返回的文字参与复制、导出；renderCell 与插槽一样只管界面</li>
			<li>children 为分组表头的子列；与模板中的 TableColumn 同时使用时，配置的列在前</li>
			<li>下方按钮直接改 columns：追加、删除、反转顺序、原地改标题，表格随之更新</li>
		</ol>
		<div class="columns-config__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
			<Button @click="handleAppend">追加一列</Button>
			<Button :disabled="columns.length <= 1" @click="columns.pop()">删除最后一列</Button>
			<Button @click="columns.reverse()">反转顺序</Button>
			<Button @click="handleRename">修改「名称」的标题</Button>
		</div>
		<p class="columns-config__state">实际：{{ layout.map(item => item.label || item.type).join(' / ') }}</p>
		<!-- 换场景时重新挂载 -->
		<Table
			:key="controls.scene"
			:data="data"
			:columns="columns"
			:expanded-values="[1]"
			primary-key="id"
			border
			@update:column-layout="v => layout = v"
		>
			<template v-if="controls.scene === 'mixed'">
				<TableColumn prop="desc" label="说明（模板）" :min-width="200">
					<template #default="{ row }">
						<i>{{ row.desc }}</i>
					</template>
				</TableColumn>
			</template>
		</Table>
	</div>
</template>

<script setup>
import { h, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Select } from '../../select';

const STATUS = ['待处理', '进行中', '已完成', '已归档'];
const groups = ['分组 A', '分组 B', '分组 C'];
const data = ref(Array.from({ length: 5 }).map((_, i) => ({
	id: i + 1,
	date: `2026-01-${String(i + 1).padStart(2, '0')}`,
	name: `条目 ${i + 1}`,
	group: groups[i % groups.length],
	value: (i * 37) % 100,
	ratio: ((i * 13) % 10) * 10,
	status: STATUS[i % STATUS.length],
	desc: `条目 ${i + 1} 的说明`
})));

const renderStatus = ({ row }) => h('span', { class: ['columns-config__status', `is-${STATUS.indexOf(row.status)}`] }, row.status);
const renderAction = ({ row }) => h(Button, { type: 'text', onClick: () => row.value++ }, () => '数值 +1');

const SCENES = {
	// 单层：结构列、renderHeader、formatter、renderCell
	basic: () => [
		{ type: 'selection' },
		{ type: 'index', label: '序号' },
		{ prop: 'name', label: '名称', width: 120, renderHeader: ({ column }) => h('b', column.label) },
		{ prop: 'value', label: '数值', width: 120, align: 'right', formatter: ({ row }) => `${row.value} 件` },
		{ prop: 'status', label: '状态', width: 120, renderCell: renderStatus },
		{ prop: 'desc', label: '说明', minWidth: 200 },
		{ prop: '__action__', label: '操作', width: 120, fixed: 'right', renderCell: renderAction }
	],
	// 多级表头：children 可以再嵌套
	group: () => [
		{ prop: 'name', label: '名称', width: 120, fixed: 'left' },
		{
			label: '详情',
			children: [
				{ prop: 'group', label: '分组', width: 120 },
				{
					label: '数据',
					children: [
						{ prop: 'value', label: '数值', width: 120, align: 'right' },
						{ prop: 'ratio', label: '比例', width: 120, align: 'right', formatter: ({ row }) => `${row.ratio}%` }
					]
				}
			]
		},
		{ prop: 'desc', label: '说明', minWidth: 200 }
	],
	// 展开列：renderExpand 为展开行的内容，单元格仍是展开图标
	expand: () => [
		{
			type: 'expand',
			renderExpand: ({ row }) => h('div', { class: 'columns-config__expand' }, `${row.name}：${row.desc}，${row.group}，数值 ${row.value}`)
		},
		{ prop: 'name', label: '名称', width: 120 },
		{ prop: 'status', label: '状态', width: 120, renderCell: renderStatus },
		{ prop: 'desc', label: '说明', minWidth: 200 }
	],
	// 与模板混用：配置的列在前，模板中的「说明」在后
	mixed: () => [
		{ type: 'selection' },
		{ prop: 'name', label: '名称', width: 120 },
		{ prop: 'status', label: '状态', width: 120, renderCell: renderStatus }
	]
};

const CONTROLS = [
	{
		key: 'scene',
		label: '场景',
		data: [
			{ value: 'basic', label: '单层 + render 属性' },
			{ value: 'group', label: '多级表头（children）' },
			{ value: 'expand', label: '展开列（renderExpand）' },
			{ value: 'mixed', label: '与模板中的 TableColumn 混用' }
		]
	}
];

const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data: items }) => [key, items[0].value])));

const columns = ref(SCENES[controls.scene]());
watch(() => controls.scene, (scene) => {
	columns.value = SCENES[scene]();
});

// update:columnLayout 回填的叶子列，用来展示实际顺序
const layout = ref([]);

let count = 0;
const handleAppend = () => {
	count++;
	const index = count;
	columns.value.push({
		prop: `extra${index}`,
		label: `新增 ${index}`,
		width: 120,
		formatter: ({ row }) => `${row.name}-${index}`
	});
};

// 原地修改某项的字段，与模板中改属性相同
const handleRename = () => {
	const column = columns.value.find(item => item.prop === 'name');
	column && (column.label = column.label === '名称' ? '名称（已修改）' : '名称');
};

// 右上角的性能读数
window.$perf?.observe();
watch(controls, () => window.$perf?.reset());
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.columns-config {
	padding: 12px 24px;
	font-size: 13px;
	color: #080f20;
	background: #fff;

	// 右上角留给主题、性能等按钮
	&__steps {
		padding-left: 20px;
		margin: 8px 220px 8px 0;
		line-height: 22px;
		color: #4e5969;
	}

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		align-items: center;
		margin-bottom: 12px;

		.vc-select {
			width: 280px;
		}
	}

	&__state {
		height: 20px;
		margin: 0 0 8px;
		line-height: 20px;
		color: #4e5969;
	}

	&__status {
		color: #4e5969;

		&.is-1 {
			color: #165dff;
		}

		&.is-2 {
			color: #00b42a;
		}

		&.is-3 {
			color: #86909c;
		}
	}

	&__expand {
		padding: 12px 24px;
		color: #4e5969;
	}
}
</style>
