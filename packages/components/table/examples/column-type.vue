<!-- 自定义列类型：在 VcInstance 的 TableColumn.types 中注册 number / money / image / link，列上用 options 传参数；复制、导出取 formatter 的文字 -->
<template>
	<div class="column-type">
		<h3>TableColumn.types：全局注册列类型</h3>
		<ol class="column-type__steps">
			<li>number、money 用 formatter 返回文字：显示、复制、导出一致；image、link 用 renderCell，只用于界面，复制、导出取字段原值</li>
			<li>最后一列与「金额」同为 money：列上的 options.digits、align 只作用于该列；中间「金额」的小数位由上方切换</li>
			<li>第 3 行的字段都为空：formatter、renderCell 同样会被调用，返回空值时显示占位</li>
			<li>line 为 1 时，超出列宽的金额省略，悬停显示完整内容</li>
			<li>拖选单元格后按 Ctrl / Cmd + C，下方显示复制的内容；导出结果的 columns[].type 为类型名，可据此设置电子表格的数字格式</li>
		</ol>
		<div class="column-type__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
			<Button type="primary" @click="handleExport">导出</Button>
		</div>
		<!-- 换写法、行数时重新挂载 -->
		<Table
			v-if="controls.mode === 'template'"
			:key="`template-${controls.line}`"
			ref="tableRef"
			:data="data"
			primary-key="id"
			border
			range-selectable
			@range-copy="handleCopy"
		>
			<TableColumn type="index" label="序号" :width="70" />
			<TableColumn type="image" prop="cover" label="图片" />
			<TableColumn type="link" prop="name" label="链接" :options="linkOptions" :min-width="120" />
			<TableColumn type="number" prop="count" label="数量" />
			<TableColumn type="money" prop="price" label="金额" :options="{ digits: controls.digits }" />
			<TableColumn type="money" prop="info.total" label="金额（列上覆盖）" align="center" :width="160" :options="{ digits: 0, unit: '万元' }" />
		</Table>
		<Table
			v-else
			:key="`columns-${controls.line}`"
			ref="tableRef"
			:data="data"
			:columns="columns"
			primary-key="id"
			border
			range-selectable
			@range-copy="handleCopy"
		/>
		<p class="column-type__state">点击的链接：{{ clicked || '-' }}</p>
		<template v-if="copied">
			<h4>复制的内容</h4>
			<pre class="column-type__code">{{ copied }}</pre>
		</template>
		<template v-if="sheet">
			<h4>getSheet()</h4>
			<pre class="column-type__code">{{ sheet }}</pre>
		</template>
	</div>
</template>

<script setup>
import { computed, h, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { Table, TableColumn } from '..';
import { Button } from '../../button';
import { Image } from '../../image';
import { Select } from '../../select';
import { VcInstance } from '../../vc';

const CONTROLS = [
	{ key: 'mode', label: '写法', data: [{ value: 'template', label: '模板' }, { value: 'columns', label: 'columns 配置' }] },
	{ key: 'digits', label: 'options.digits', data: [2, 4, 0].map(value => ({ value, label: `${value}` })) },
	{ key: 'line', label: 'line', data: [{ value: 1, label: '1' }, { value: 0, label: '0（不限）' }] }
];
const controls = reactive(Object.fromEntries(CONTROLS.map(({ key, data }) => [key, data[0].value])));

const formatNumber = (value, digits) => {
	if (value == null || value === '') return '';
	return Number(value).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

const types = {
	number: { align: 'right', width: 100, formatter: ({ value }) => formatNumber(value, 0) },
	money: {
		align: 'right',
		width: 120,
		formatter: ({ value, column }) => {
			const { digits = 2, unit = '元' } = column.options || {};
			const text = formatNumber(value, digits);
			return text && `${text} ${unit}`;
		}
	},
	image: {
		align: 'center',
		width: 80,
		renderCell: ({ value }) => value && h(Image, { src: value, fit: 'cover', class: 'column-type__image' })
	},
	link: {
		renderCell: ({ row, value, column }) => value && h(
			'a',
			{ class: 'column-type__link', onClick: () => column.options?.onClick?.({ row }) },
			value
		)
	}
};

// configure 按顶层键整体替换：line 与 types 一起传；离开页面时还原
const original = { ...VcInstance.options.TableColumn };
watch(() => controls.line, (line) => {
	VcInstance.configure({ TableColumn: { ...original, line, types } });
}, { immediate: true, flush: 'sync' });
onBeforeUnmount(() => VcInstance.configure({ TableColumn: original }));

const createImage = color => `data:image/svg+xml,${encodeURIComponent(
	`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="${color}"/></svg>`
)}`;
const data = ref([
	{ id: 1, name: '条目 1', cover: createImage('#5b8ff9'), count: 1280, price: 1234.5, info: { total: 98 } },
	{ id: 2, name: '条目 2', cover: createImage('#5ad8a6'), count: 36, price: 0, info: { total: 0 } },
	// 字段都为空，info 整个缺失
	{ id: 3 },
	{ id: 4, name: '条目 4', cover: createImage('#f6bd16'), count: 9876543, price: 123456789.1234, info: { total: 12345 } }
]);

const clicked = ref('');
const linkOptions = { onClick: ({ row }) => (clicked.value = row.name) };

const columns = computed(() => [
	{ type: 'index', label: '序号', width: 70 },
	{ type: 'image', prop: 'cover', label: '图片' },
	{ type: 'link', prop: 'name', label: '链接', options: linkOptions, minWidth: 120 },
	{ type: 'number', prop: 'count', label: '数量' },
	{ type: 'money', prop: 'price', label: '金额', options: { digits: controls.digits } },
	{ type: 'money', prop: 'info.total', label: '金额（列上覆盖）', align: 'center', width: 160, options: { digits: 0, unit: '万元' } }
]);

const tableRef = ref();
const copied = ref('');
const sheet = ref('');
const handleCopy = ({ data: rows }) => {
	copied.value = rows.map(row => row.join('\t')).join('\n');
};
const handleExport = () => {
	sheet.value = JSON.stringify(tableRef.value.getSheet(), null, 1);
};
watch(() => ({ ...controls }), () => {
	copied.value = '';
	sheet.value = '';
});
</script>

<style lang="scss">
.column-type {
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

	&__image {
		width: 32px;
		height: 32px;
	}

	&__link {
		color: #456cf6;
		cursor: pointer;
	}

	&__state {
		margin: 12px 0;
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
