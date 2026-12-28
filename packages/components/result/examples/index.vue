<template>
	<div class="result-demo">
		<h1>Result</h1>

		<div class="result-demo__bar">
			<RadioGroup v-model="size" type="button">
				<Radio v-for="item in sizes" :key="item" :value="item">{{ item }}</Radio>
			</RadioGroup>
			<Checkbox v-model="vertical">vertical</Checkbox>
			<Checkbox v-model="detailed">说明 + 按钮</Checkbox>
		</div>

		<h3>类型</h3>
		<div class="result-demo__grid">
			<div v-for="type in types" :key="type" class="result-demo__cell">
				<Result
					:type="type"
					:size="size"
					:vertical="vertical"
					:title="titles[type]"
					:description="detailed ? '说明文字用于补充当前结果的详细信息。' : void 0"
				>
					<template v-if="detailed" #footer>
						<Button type="primary">主要操作</Button>
						<Button>次要操作</Button>
					</template>
				</Result>
			</div>
		</div>

		<h3>内容 + 按钮</h3>
		<div class="result-demo__cell">
			<Result type="success" title="提交成功" description="预计 2 个工作日内完成处理。" :size="size" :vertical="vertical">
				<Steps :model-value="2" label-position="bottom">
					<Step title="提交申请" />
					<Step title="处理中" />
					<Step title="完成" />
				</Steps>
				<template #footer>
					<Button type="primary">返回列表</Button>
					<Button>查看详情</Button>
				</template>
			</Result>
		</div>
		<div class="result-demo__cell">
			<Result type="success" :vertical="false" title="已拆分为 2 条记录" description="左右布局，内容占满右侧宽度。" :size="size">
				<Table :data="rows" border>
					<TableColumn label="编号" prop="id" />
					<TableColumn label="类别" prop="name" />
				</Table>
				<template #footer>
					<Button type="primary">继续提交</Button>
				</template>
			</Result>
		</div>

		<h3>图标</h3>
		<div class="result-demo__grid">
			<div class="result-demo__cell">
				<Result type="success" icon="gift" title="替换图标，颜色随类型" :size="size" :vertical="vertical" />
			</div>
			<div class="result-demo__cell">
				<Result :icon="false" title="不显示图标" description="内容准备好后会显示在这里。" :size="size" :vertical="vertical" />
			</div>
			<div class="result-demo__cell">
				<Result title="icon 插槽" description="替换整个图标区，不带圆底。" :size="size" :vertical="vertical">
					<template #icon>
						<Progress type="circle" :percent="60" :size="72" />
					</template>
				</Result>
			</div>
			<div class="result-demo__cell">
				<Result :type="502" title="未内置的状态码按 error 显示" :size="size" :vertical="vertical" />
			</div>
		</div>

		<h3>固定高度时居中 / 内容超出时从顶部开始</h3>
		<div class="result-demo__grid">
			<div class="result-demo__cell">
				<Result :type="404" :size="size" :vertical="vertical" style="height: 320px">
					<template #footer>
						<Button type="primary">返回首页</Button>
					</template>
				</Result>
			</div>
			<div class="result-demo__cell result-demo__cell--scroll">
				<Result :type="500" :size="size" :vertical="vertical" style="height: 100%">
					<p v-for="item in 12" :key="item">第 {{ item }} 行内容</p>
				</Result>
			</div>
		</div>

		<h3>用作空状态</h3>
		<Table :data="[]" border class="result-demo__table">
			<TableColumn label="编号" prop="id" />
			<TableColumn label="类别" prop="name" />
			<template #empty>
				<Result type="empty" size="small" description="调整筛选条件后再试" />
			</template>
		</Table>
		<Select :data="[]" class="result-demo__select">
			<template #empty>
				<Result type="empty" size="small" />
			</template>
		</Select>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Result } from '../index';
import { Button } from '../../button/index';
import { Checkbox } from '../../checkbox/index';
import { Progress } from '../../progress/index';
import { Radio, RadioGroup } from '../../radio/index';
import { Select } from '../../select/index';
import { Step, Steps } from '../../steps/index';
import { Table, TableColumn } from '../../table/index';

const sizes = ['small', 'medium', 'large'];
const types = ['info', 'success', 'warning', 'error', 'empty', '403', '404', '500'];
// 其余类型取语言包的默认标题
const titles = { info: '等待确认', success: '操作成功', warning: '部分内容未处理', error: '操作失败' };
const rows = [{ id: 'NO001', name: '类别 1' }, { id: 'NO002', name: '类别 2' }];

const size = ref('medium');
const vertical = ref(true);
const detailed = ref(true);
</script>

<style scoped>
.result-demo {
	display: grid;
	gap: 16px;
	padding-bottom: 32px;
}

.result-demo__bar {
	display: flex;
	gap: 16px;
	align-items: center;
}

.result-demo__grid {
	display: grid;
	gap: 16px;
	grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
}

.result-demo__cell {
	min-width: 0;
	border: 1px solid var(--vc-color-neutral-light);
	border-radius: 8px;
}

.result-demo__cell--scroll {
	height: 320px;
	overflow: auto;
}

.result-demo__table {
	--vc-table-empty-height: 180px;
}

.result-demo__select {
	width: 240px;
}
</style>
