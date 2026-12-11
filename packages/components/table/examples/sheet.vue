<!-- 导出：getSheet 返回表头、表体、合计行与合并，业务据此生成 CSV / Excel 等 -->
<template>
	<div class="sheet">
		<h3>导出 Table：getSheet({ scope, index, formatter })</h3>
		<ol class="sheet__steps">
			<li>点「导出」调用 getSheet，下方按返回的合并画出预览表，并给出 CSV 文本（只取文本，不含合并）与原始 JSON</li>
			<li>scope：visible 当前可见行；all 含树形折叠的子行；selected 勾选的行；range 选中区域（先在表格里拖选，行列都裁剪，不含合计行）</li>
			<li>index 打开后带上序号列；「操作」列只有插槽，没有 prop，导出为空，formatter 打开后为它补上文本，树形数据按 level 缩进名称</li>
			<li>多级表头、分组列合并、合计行都会出现在导出结果里；合并按导出的行列裁剪，文本取合并块左上角的格子</li>
		</ol>
		<div class="sheet__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
			<Button type="primary" @click="handleExport">
				导出
			</Button>
		</div>
		<!-- 换数据结构或合计时重新挂载 -->
		<Table
			:key="tableKey"
			ref="tableRef"
			class="sheet__table"
			primary-key="id"
			border
			range-selectable
			:data="rows"
			:get-span="controls.data === 'flat' ? getSpan : undefined"
			:show-summary="controls.summary === 'on'"
			:default-expand-all="false"
		>
			<TableColumn type="selection" :width="48" />
			<TableColumn label="序号" type="index" :width="70" />
			<TableColumn label="名称" prop="name" :width="160" />
			<TableColumn v-if="controls.data === 'flat'" label="分组" prop="group" :width="100" />
			<TableColumn label="详情">
				<TableColumn label="数值" prop="value" :width="100" align="right" />
				<TableColumn label="比例" prop="ratio" :width="100" align="right" :formatter="formatRatio" />
			</TableColumn>
			<TableColumn label="状态" prop="status" :width="100" />
			<TableColumn label="操作" :width="100">
				<template #default="{ row }">
					<Button size="small">
						查看 {{ row.id }}
					</Button>
				</template>
			</TableColumn>
		</Table>
		<template v-if="sheet">
			<h4>预览（按 merges 合并）</h4>
			<table class="sheet__preview">
				<tr v-for="(line, rowIndex) in preview" :key="rowIndex" :class="{ 'is-header': rowIndex < sheet.header.length }">
					<td
						v-for="cell in line"
						:key="cell.columnIndex"
						:rowspan="cell.rowspan"
						:colspan="cell.colspan"
					>
						{{ cell.text }}
					</td>
				</tr>
			</table>
			<h4>CSV</h4>
			<pre class="sheet__code">{{ csv }}</pre>
			<h4>JSON</h4>
			<pre class="sheet__code">{{ JSON.stringify(sheet, null, 1) }}</pre>
		</template>
	</div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Select } from '../../select';

const CONTROLS = [
	{ key: 'data', label: '数据', data: [{ value: 'flat', label: '普通 + 分组合并' }, { value: 'tree', label: '树形' }] },
	{
		key: 'scope',
		label: 'scope',
		data: ['visible', 'all', 'selected', 'range'].map(value => ({ value, label: value }))
	},
	{ key: 'index', label: 'index', data: [{ value: 'off', label: 'false' }, { value: 'on', label: 'true' }] },
	{ key: 'formatter', label: 'formatter', data: [{ value: 'off', label: '无' }, { value: 'on', label: '补「操作」列、按层级缩进' }] },
	{ key: 'summary', label: '合计行', data: [{ value: 'on', label: '显示' }, { value: 'off', label: '不显示' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));
const tableKey = computed(() => `${controls.data}-${controls.summary}`);

const STATUS = ['状态 A', '状态 B', '状态 C'];
const createRow = (id, index) => ({
	id,
	name: `条目 ${id}`,
	group: `分组 ${Math.floor(index / 3) + 1}`,
	value: (index * 37) % 100,
	ratio: ((index * 13) % 100) / 100,
	status: STATUS[index % 3]
});
const rows = computed(() => {
	if (controls.data === 'flat') return Array.from({ length: 9 }, (_, i) => createRow(i + 1, i));
	return Array.from({ length: 3 }, (_, i) => ({
		...createRow(i + 1, i),
		children: Array.from({ length: 2 }, (__, j) => ({
			...createRow((i + 1) * 10 + j + 1, i + j),
			children: j === 1 ? [createRow((i + 1) * 100 + 1, i + 5)] : void 0
		}))
	}));
});

// 分组列每三行合并（分组列在序号、名称之后：选择 0、序号 1、名称 2、分组 3）
const getSpan = ({ rowIndex, columnIndex }) => {
	if (columnIndex === 3) return rowIndex % 3 === 0 ? [3, 1] : [0, 0];
};
const formatRatio = ({ row }) => `${Math.round(row.ratio * 100)}%`;

const tableRef = ref();
const sheet = ref(null);

// formatter：「操作」列只有插槽，导出时补上文本；名称按层级缩进
const formatter = ({ row, column, level, label }) => {
	if (column.label === '操作') return `查看 ${row.id}`;
	if (column.prop === 'name' && level) return `${'  '.repeat(level)}${label}`;
};

const handleExport = () => {
	sheet.value = tableRef.value.getSheet({
		scope: controls.scope,
		index: controls.index === 'on',
		formatter: controls.formatter === 'on' ? formatter : void 0
	});
};

// 按 merges 画预览：被合并覆盖的格子不输出
const preview = computed(() => {
	if (!sheet.value) return [];
	const { header, body, footer, merges } = sheet.value;
	const lines = [...header, ...body, ...footer];
	const covered = new Set();
	const spans = new Map();
	merges.forEach(({ rowIndex, columnIndex, rowspan, colspan }) => {
		spans.set(`${rowIndex},${columnIndex}`, { rowspan, colspan });
		for (let r = rowIndex; r < rowIndex + rowspan; r++) {
			for (let c = columnIndex; c < columnIndex + colspan; c++) {
				(r !== rowIndex || c !== columnIndex) && covered.add(`${r},${c}`);
			}
		}
	});
	return lines.map((line, rowIndex) => line
		.map((text, columnIndex) => ({ text, columnIndex, ...(spans.get(`${rowIndex},${columnIndex}`) || {}) }))
		.filter(cell => !covered.has(`${rowIndex},${cell.columnIndex}`)));
});

// CSV：含逗号、引号、换行的格子用引号包住
const csv = computed(() => {
	if (!sheet.value) return '';
	const { header, body, footer } = sheet.value;
	const escape = v => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
	return [...header, ...body, ...footer].map(line => line.map(escape).join(',')).join('\n');
});

watch(() => ({ ...controls }), () => {
	sheet.value = null;
});
</script>

<style lang="scss">
.sheet {
	padding: 12px 24px;
	font-size: 13px;
	color: #080f20;
	background: #fff;

	&__steps {
		padding-left: 20px;
		margin: 8px 0;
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
			width: 220px;
		}
	}

	&__preview {
		border-collapse: collapse;

		td {
			min-width: 60px;
			padding: 4px 8px;
			white-space: pre;
			border: 1px solid #c9cdd4;
		}

		.is-header td {
			font-weight: 600;
			background: #f2f3f5;
		}
	}

	&__code {
		max-height: 240px;
		padding: 8px;
		overflow: auto;
		font-size: 12px;
		color: #4e5969;
		background: #f7f8fa;
	}
}
</style>
