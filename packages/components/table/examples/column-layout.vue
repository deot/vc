<!-- 列布局：v-model:column-layout 做列设置（显隐、顺序、固定、列宽），保存到 localStorage，重新挂载 / 刷新后恢复；模板与配置两种写法共用同一份列布局 -->
<template>
	<div class="column-layout">
		<ol class="column-layout__steps">
			<li>左侧为列设置：勾选显隐、上移 / 下移、固定，改动写回 v-model:column-layout</li>
			<li>表格里拖动表头调整顺序、拖动表头右缘调整列宽，同样经 update:columnLayout 发出，左侧随之更新</li>
			<li>列布局随时存进 localStorage：点「重新挂载」或刷新页面后，以存下的列布局作初始值恢复</li>
			<li>「恢复默认」写回空数组：顺序跟随模板，显隐、固定、列宽回到 TableColumn 的属性；「说明」列声明了 hidden，默认隐藏</li>
			<li>两种写法的列以 prop（结构列为 type）为 key，切换写法后列布局照样生效</li>
		</ol>
		<div class="column-layout__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
			<Button @click="layout = []">恢复默认</Button>
			<Button @click="remount">重新挂载</Button>
			<Button @click="clearStorage">清除存储</Button>
		</div>
		<div class="column-layout__body">
			<ul class="column-layout__panel">
				<li v-for="(item, index) in layout" :key="item.key" class="column-layout__item">
					<Checkbox :model-value="!item.hidden" @change="patch(item, { hidden: !item.hidden })">
						{{ getLabel(item) }}
					</Checkbox>
					<span class="column-layout__width">{{ item.width ? `${item.width}px` : '' }}</span>
					<Button
						v-if="item.width"
						type="text"
						size="small"
						@click="patch(item, { width: undefined })"
					>
						重置列宽
					</Button>
					<Select
						:model-value="item.fixed || 'none'"
						:data="FIXED"
						class="column-layout__fixed"
						@update:model-value="value => patch(item, { fixed: value === 'none' ? false : value })"
					/>
					<Button type="text" size="small" :disabled="index === 0" @click="move(index, -1)">上移</Button>
					<Button type="text" size="small" :disabled="index === layout.length - 1" @click="move(index, 1)">下移</Button>
				</li>
			</ul>
			<div class="column-layout__table">
				<!-- 写法切换、重新挂载都换 key：以存下的列布局作初始值重新挂载 -->
				<Table
					v-if="controls.syntax === 'template'"
					:key="`template-${mountKey}`"
					v-model:column-layout="layout"
					:data="data"
					:draggable="[false, true]"
					primary-key="id"
					border
					resizable
				>
					<TableColumn type="selection" fixed="left" />
					<TableColumn type="index" label="序号" />
					<TableColumn prop="date" label="日期" :width="140" />
					<TableColumn prop="name" label="名称" :width="120" />
					<TableColumn prop="group" label="分组" :width="120" />
					<TableColumn prop="value" label="数值" :width="100" align="right" />
					<TableColumn prop="desc" label="说明" :min-width="220" hidden />
					<!-- 没有字段的列给一个唯一的 prop 作列布局的 key -->
					<TableColumn prop="__action__" label="操作" fixed="right" :width="100">
						<template #default="{ row }">
							<Button type="text" @click="handleView(row)">查看</Button>
						</template>
					</TableColumn>
				</Table>
				<Table
					v-else
					:key="`config-${mountKey}`"
					v-model:column-layout="layout"
					:data="data"
					:columns="columns"
					:draggable="[false, true]"
					primary-key="id"
					border
					resizable
				/>
			</div>
		</div>
		<p class="column-layout__state">{{ viewed }}</p>
		<pre class="column-layout__code">{{ layout.map(item => JSON.stringify(item)).join('\n') }}</pre>
	</div>
</template>

<script setup>
import { h, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Checkbox } from '../../checkbox';
import { Select } from '../../select';

const STORAGE_KEY = 'vc-table-column-layout-example';

const CONTROLS = [
	{ key: 'syntax', label: '写法', data: [{ value: 'template', label: '模板（TableColumn）' }, { value: 'config', label: '配置（columns）' }] }
];
const FIXED = [
	{ value: 'none', label: '不固定' },
	{ value: 'left', label: '固定在左侧' },
	{ value: 'right', label: '固定在右侧' }
];

const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));

const groups = ['分组 A', '分组 B', '分组 C'];
const data = ref(Array.from({ length: 6 }).map((_, i) => ({
	id: i + 1,
	date: `2026-01-${String(i + 1).padStart(2, '0')}`,
	name: `条目 ${i + 1}`,
	group: groups[i % groups.length],
	value: (i * 37) % 100,
	desc: `条目 ${i + 1} 的说明`
})));

const viewed = ref('');
const handleView = (row) => {
	viewed.value = `查看：${row.name}`;
};

// 与上方模板中的列一一对应
const columns = [
	{ type: 'selection', fixed: 'left' },
	{ type: 'index', label: '序号' },
	{ prop: 'date', label: '日期', width: 140 },
	{ prop: 'name', label: '名称', width: 120 },
	{ prop: 'group', label: '分组', width: 120 },
	{ prop: 'value', label: '数值', width: 100, align: 'right' },
	{ prop: 'desc', label: '说明', minWidth: 220, hidden: true },
	{
		prop: '__action__',
		label: '操作',
		fixed: 'right',
		width: 100,
		renderCell: ({ row }) => h(Button, { type: 'text', onClick: () => handleView(row) }, () => '查看')
	}
];

const read = () => {
	try {
		return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
	} catch {
		return [];
	}
};

// 每项为 { key, label, prop, type, hidden, fixed, width }；挂载前给出存下的列布局，挂载时即恢复
const layout = ref(read());
watch(layout, (v) => {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
});

const mountKey = ref(0);
const remount = () => {
	layout.value = read();
	mountKey.value++;
};
const clearStorage = () => {
	localStorage.removeItem(STORAGE_KEY);
	layout.value = [];
};

const getLabel = item => item.label || { selection: '多选', index: '序号' }[item.type] || item.key;

// 写回整份列表：只改其中一项
const patch = (item, value) => {
	layout.value = layout.value.map(it => (it.key === item.key ? { ...it, ...value } : it));
};
const move = (index, step) => {
	const list = [...layout.value];
	const [item] = list.splice(index, 1);
	list.splice(index + step, 0, item);
	layout.value = list;
};

// 右上角的性能读数
window.$perf?.observe();
watch(controls, () => window.$perf?.reset());
onBeforeUnmount(() => window.$perf?.disconnect());
</script>

<style lang="scss">
.column-layout {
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
			width: 240px;
		}
	}

	&__body {
		display: flex;
		gap: 16px;
		align-items: flex-start;
	}

	&__panel {
		flex: none;
		width: 400px;
		padding: 8px 12px;
		margin: 0;
		list-style: none;
		background: #f7f8fa;
	}

	&__item {
		display: flex;
		gap: 8px;
		align-items: center;
		height: 36px;

		.vc-checkbox {
			flex: 1;
			min-width: 0;
		}
	}

	&__width {
		color: #86909c;
	}

	&__fixed {
		width: 120px;
	}

	&__table {
		flex: 1;
		min-width: 0;
	}

	&__state {
		height: 20px;
		margin: 8px 0;
		line-height: 20px;
		color: #4e5969;
	}

	&__code {
		padding: 8px;
		margin: 0;
		font-size: 12px;
		line-height: 20px;
		color: #4e5969;
		background: #f7f8fa;
	}
}
</style>
