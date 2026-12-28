<template>
	<div class="m-result-demo">
		<h3>操作结果</h3>
		<MResult type="success" title="提交成功" description="预计 2 个工作日内完成处理。">
			<template #footer>
				<MButton type="primary">返回列表</MButton>
				<MButton>查看详情</MButton>
			</template>
		</MResult>
		<MResult type="info" title="等待确认" description="说明文字可以换行，用于补充当前结果的详细信息，较长时最宽 300。" />
		<MResult type="warning" title="部分内容未处理" />
		<MResult type="error" title="操作失败" />

		<h3>异常与空状态</h3>
		<MResult v-for="type in ['403', '404', '500', 'empty']" :key="type" :type="type" />

		<h3>尺寸</h3>
		<MResult v-for="size in ['small', 'medium', 'large']" :key="size" :size="size" type="success" :title="size" description="说明文字" />

		<h3>左右布局</h3>
		<MResult type="success" :vertical="false" title="提交成功" description="图标在左，其余内容在右。">
			<template #footer>
				<MButton type="primary" size="small">返回列表</MButton>
			</template>
		</MResult>
		<MResult type="success" :vertical="false" title="只有标题时与图标居中对齐" />
	</div>
</template>

<script setup>
import { MResult } from '../index.m';
import { MButton } from '../../button/index.m';
</script>

<style scoped>
.m-result-demo {
	padding-bottom: 32px;
}

.m-result-demo h3 {
	margin: 12px 16px 0;
}
</style>
