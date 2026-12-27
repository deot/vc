<!-- 受控选中：v-model:selected-values 按 key 跨页保留；异步分页的「选择全部」用「筛选条件 + 排除的 id」表达，经 computed 接到 selected-values，表头下拉由选择列的 header 插槽组合 -->
<template>
	<main class="table-selected-values">
		<div class="table-selected-values__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
			<Button :disabled="!count" @click="setScope(false)">清空已选</Button>
		</div>
		<p>
			已选 {{ count }} / {{ total }} 条，提交：<code>{{ JSON.stringify(payload) }}</code>
		</p>
		<!-- 换表头时重新挂载，选中项由外部的 selected-values 恢复 -->
		<Table
			ref="tableRef"
			:key="controls.header"
			v-model:selected-values="selectedValues"
			:data="rows"
			primary-key="id"
			border
			@selection-change="handleSelectionChange"
		>
			<TableColumn type="selection" :width="72">
				<template v-if="controls.header === 'menu'" #header>
					<div class="table-selected-values__header">
						<!-- 复选框只反映、只切换当前页 -->
						<Checkbox
							:model-value="isPageSelected"
							:indeterminate="!isPageSelected && selectedInPage > 0"
							:disabled="!rows.length"
							@click.stop="tableRef.toggleAllSelection()"
						/>
						<Dropdown trigger="click" placement="bottom-left" caret @click="handleMenu">
							<template #content>
								<DropdownMenu>
									<DropdownItem value="page" :disabled="!rows.length">选择当前页 {{ rows.length }} 条</DropdownItem>
									<DropdownItem value="all" :disabled="!total">选择全部 {{ total }} 条</DropdownItem>
									<DropdownItem value="clear" :disabled="!count" divider>清空已选</DropdownItem>
								</DropdownMenu>
							</template>
						</Dropdown>
					</div>
				</template>
			</TableColumn>
			<TableColumn prop="id" label="标识" :width="100" />
			<TableColumn prop="name" label="名称" :width="200" />
			<TableColumn prop="status" label="状态" :width="160" />
			<TableColumn prop="description" label="说明" :min-width="320" />
		</Table>
		<Pagination
			v-model:current="page"
			:count="total"
			:page-size="pageSize"
			:page-size-options="[10, 20, 50]"
			show-sizer
			placement="top"
			class="table-selected-values__pagination"
			@page-size-change="handlePageSizeChange"
		/>
		<p>selection-change：{{ log }}</p>
	</main>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Checkbox } from '../../checkbox';
import { Dropdown, DropdownItem, DropdownMenu } from '../../dropdown';
import { Pagination } from '../../pagination';
import { Select } from '../../select';

const STATUS = ['待处理', '进行中', '已完成'];
// 对照项：每项一个 Select
const CONTROLS = [
	{
		key: 'header',
		label: '表头',
		data: [
			{ value: 'menu', label: '下拉菜单（可选全部）' },
			{ value: 'default', label: '内置复选框（只选当前页）' }
		]
	},
	{
		key: 'status',
		label: '筛选条件',
		data: [{ value: 'all', label: '全部状态' }, ...STATUS.map(value => ({ value, label: value }))]
	}
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));

const tableRef = ref();
const rows = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(10);
const log = ref('-');

// 选中范围：all 为 false 时 keys 是已选的 id，为 true 时 keys 是被排除的 id
const scope = reactive({ all: false, keys: [] });
const pageIds = computed(() => rows.value.map(row => row.id));
const count = computed(() => (scope.all ? total.value - scope.keys.length : scope.keys.length));

const setScope = (all, keys = []) => {
	// 全选后又逐条取消到 0 条：退回未选
	if (all && keys.length >= total.value) return setScope(false);
	Object.assign(scope, { all, keys });
};

const selectedValues = computed({
	// 全选时没有其它页的 id：只给出当前页应勾选的，翻页后随 rows 重新得出
	get: () => (scope.all ? pageIds.value.filter(id => !scope.keys.includes(id)) : scope.keys),
	set: (values) => {
		if (!scope.all) return setScope(false, values);
		// 其它页的排除项不变，当前页的按勾选结果更新
		setScope(true, [
			...scope.keys.filter(id => !pageIds.value.includes(id)),
			...pageIds.value.filter(id => !values.includes(id))
		]);
	}
});

const selectedInPage = computed(() => pageIds.value.filter(id => selectedValues.value.includes(id)).length);
const isPageSelected = computed(() => rows.value.length > 0 && selectedInPage.value === rows.value.length);

// 提交给后端：全选时由后端按筛选条件查出全部，再去掉排除项
const filter = computed(() => (controls.status === 'all' ? {} : { status: controls.status }));
const payload = computed(() => {
	return scope.all
		? { all: true, filter: filter.value, excludeIds: scope.keys }
		: { ids: scope.keys };
});

const handleMenu = (value) => {
	if (value === 'all') return setScope(true);
	if (value === 'clear') return setScope(false);
	selectedValues.value = [...new Set([...selectedValues.value, ...pageIds.value])];
};

const handleSelectionChange = ({ selection, values }) => {
	log.value = `selection ${selection.map(row => row.name).join('、') || '无'}；values [${values}]`;
};

// 模拟后端：只返回当前页
const DATABASE = Array.from({ length: 128 }, (_, index) => ({
	id: index + 1,
	name: `条目 ${index + 1}`,
	status: STATUS[index % STATUS.length],
	description: '切换分页后，已勾选的条目仍会保留'
}));
const query = async () => {
	const { status } = filter.value;
	const start = (page.value - 1) * pageSize.value;
	// 耗时不固定，快速翻页时返回的先后会乱
	await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 400));
	const matched = DATABASE.filter(row => !status || row.status === status);
	return { data: matched.slice(start, start + pageSize.value), total: matched.length };
};

let requestId = 0;
const load = async () => {
	const id = ++requestId;
	const result = await query();
	// 只采用最后一次请求的结果
	if (id !== requestId) return;
	rows.value = result.data;
	total.value = result.total;
};

const handlePageSizeChange = (value) => {
	pageSize.value = value;
	page.value = 1;
};

// 全选的含义依赖筛选条件：条件变化时清空；翻页、改每页条数时保留
watch(() => controls.status, () => {
	setScope(false);
	page.value = 1;
});
watch([page, pageSize, () => controls.status], load, { immediate: true });
</script>

<style lang="scss" scoped>
.table-selected-values {
	padding: 24px;

	&__controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;

		.vc-select {
			width: 260px;
		}
	}

	&__header {
		display: flex;
		align-items: center;
	}

	&__pagination {
		margin-top: 16px;
	}
}
</style>
