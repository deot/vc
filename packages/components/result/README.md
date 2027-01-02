## 结果（Result）

反馈一次操作的结果，或说明当前页面、区域没有内容的原因。操作结果、403 / 404 / 500 异常页与空状态共用这一个组件。移动端入口导出的 `MResult` 与 `Result` 的属性和插槽相同，尺寸按 750 稿随 `--vc-rem` 缩放，见 [移动端](#移动端)。

### 何时使用

- 提交、支付等重要操作完成后，用整页或整块区域说明结果和下一步操作。
- 没有权限、页面不存在或服务异常时，代替原来的页面内容。
- 列表、卡片没有数据，需要说明原因或提供操作入口时。
- 只需要一行提示时使用 [Alert](../alert/README.md)，不打断操作的反馈使用 [Message](../message/README.md)。

### 基础用法

`type` 决定图标与颜色，`title`、`description` 为标题与说明，`footer` 插槽放置按钮。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="result-demo">
		<RadioGroup v-model="type" type="button">
			<Radio v-for="item in types" :key="item.value" :value="item.value">{{ item.value }}</Radio>
		</RadioGroup>
		<Result :type="type" :title="title" description="说明文字用于补充当前结果的详细信息。">
			<template #footer>
				<Button type="primary">返回列表</Button>
				<Button>查看详情</Button>
			</template>
		</Result>
	</div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Button, Radio, RadioGroup, Result } from '@deot/vc';

const types = [
	{ value: 'success', title: '提交成功' },
	{ value: 'info', title: '等待确认' },
	{ value: 'warning', title: '部分内容未处理' },
	{ value: 'error', title: '提交失败' }
];
const type = ref('success');
const title = computed(() => types.find(item => item.value === type.value).title);
</script>

<style scoped>
.result-demo {
	display: grid;
	gap: 16px;
}
</style>
```
:::

### 异常页与空状态

`403`、`404`、`500`、`empty` 带有默认标题，随语言包切换；传入 `title` 时使用传入的内容，传空字符串则不显示标题。

`type` 也接受数字，可以直接绑定接口或路由返回的状态码。没有内置的状态码（如 502）按 `error` 显示，且没有默认标题。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="result-demo">
		<Result :type="403" />
		<Result :type="404" />
		<Result :type="500" />
		<Result type="empty" />
	</div>
</template>

<script setup>
import { Result } from '@deot/vc';
</script>

<style scoped>
.result-demo {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}
</style>
```
:::

### 内容与按钮

默认插槽显示在说明下方、按钮上方，占满可用宽度并恢复左对齐，适合放步骤、表格或详细信息。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<Result type="success" title="提交成功" description="预计 2 个工作日内完成处理。">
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
</template>

<script setup>
import { Button, Result, Step, Steps } from '@deot/vc';
</script>
```
:::

### 左右布局

`vertical` 为 `false` 时图标在左，其余内容在右。文字比图标矮时与图标居中对齐，更高时顶部对齐。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<Result type="success" :vertical="false" title="已生成 2 条记录" description="可以在列表中查看处理进度。">
		<Table :data="rows" border>
			<TableColumn label="编号" prop="id" />
			<TableColumn label="类别" prop="name" />
		</Table>
		<template #footer>
			<Button type="primary">继续提交</Button>
			<Button>查看列表</Button>
		</template>
	</Result>
</template>

<script setup>
import { Button, Result, Table, TableColumn } from '@deot/vc';

const rows = [
	{ id: 'NO001', name: '类别 1' },
	{ id: 'NO002', name: '类别 2' }
];
</script>
```
:::

### 图标与尺寸

`icon` 传图标名时替换图形，颜色仍随 `type`；传 `false` 不显示。`icon` 插槽替换整个图标区，不带圆底，可以放头像、图片或插画。

`size` 有三档：`small` 用于弹层、表格和卡片，`medium` 用于页面中的一块区域，`large` 用于整页。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<div class="result-demo">
		<RadioGroup v-model="size" type="button">
			<Radio v-for="item in ['small', 'medium', 'large']" :key="item" :value="item">{{ item }}</Radio>
		</RadioGroup>
		<div class="result-demo__row">
			<Result :size="size" type="success" icon="gift" title="替换图标" description="颜色随类型变化" />
			<Result :size="size" :icon="false" title="不显示图标" description="只保留文字" />
			<Result :size="size" title="icon 插槽" description="替换整个图标区">
				<template #icon>
					<Progress type="circle" :percent="60" :size="72" />
				</template>
			</Result>
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Progress, Radio, RadioGroup, Result } from '@deot/vc';

const size = ref('medium');
</script>

<style scoped>
.result-demo {
	display: grid;
	gap: 16px;
}

.result-demo__row {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}
</style>
```
:::

### 整页显示

给组件设置高度后，内容在其中垂直居中；内容超出高度时从顶部开始排列，不会被裁掉。描边、背景等外观直接写 `class` 或 `style`。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<Result :type="404" size="large" description="链接可能已失效，或页面已被移除。" class="result-demo">
		<template #footer>
			<Button type="primary">返回首页</Button>
		</template>
	</Result>
</template>

<script setup>
import { Button, Result } from '@deot/vc';
</script>

<style scoped>
.result-demo {
	height: 420px;
	border: 1px solid var(--vc-color-neutral-light);
	border-radius: 8px;
}
</style>
```
:::

### 用作组件的空状态

Table、Tree、Select 等组件的 `empty` 插槽可以直接放入 `Result`。整个应用统一时，在全局的 [renderEmpty](../vc/README.md#空状态全局配置) 中返回它：

```jsx
import { Result, VcInstance } from '@deot/vc';

VcInstance.configure({
	renderEmpty: ({ name }) => {
		// 表格的空间较大，显示图标；其余沿用内置文案
		if (name === 'Table') return (<Result type="empty" size="small" />);
	}
});
```

- Table 的空状态区域高度由 `--vc-table-empty-height` 决定，默认 60px，需要调大，见下方示例。
- Table 的空状态区域不接收指针事件，`footer` 中的按钮点击无效；需要操作入口时，把按钮放在表格外，或在没有数据时用 `Result` 代替表格。

:::playground
<!--
<config lang="json5">
{
	previewInset: 16
}
</config>
-->
```vue
<template>
	<Table :data="[]" border class="result-demo">
		<TableColumn label="编号" prop="id" />
		<TableColumn label="类别" prop="name" />
		<template #empty>
			<Result type="empty" size="small" description="调整筛选条件后再试" />
		</template>
	</Table>
</template>

<script setup>
import { Result, Table, TableColumn } from '@deot/vc';
</script>

<style scoped>
.result-demo {
	--vc-table-empty-height: 180px;
}
</style>
```
:::

## 移动端

`MResult` 的属性、插槽、结构与 `Result` 相同，根节点另有标记类 `.vcm-result`。尺寸按 750 稿设计，写为 `calc(var(--vc-rem) * n)`，随 `--vc-rem` 缩放。

:::playground
<!--
<config lang="json5">
{
	mobile: true
}
</config>
-->
```vue
<template>
	<div>
		<MResult type="success" title="提交成功" description="预计 2 个工作日内完成处理。">
			<template #footer>
				<MButton type="primary">返回列表</MButton>
				<MButton>查看详情</MButton>
			</template>
		</MResult>
		<MResult type="error" :vertical="false" size="small" title="提交失败" description="请检查网络后重试。" />
		<MResult :type="404" />
	</div>
</template>

<script setup>
import { MButton, MResult } from '@deot/vc';
</script>
```
:::

尺寸如下（括号内为 375 宽下的 px）：

| 项 | small | medium | large |
| --- | --- | --- | --- |
| 内边距 | 32（16） | 64（32） 32（16） | 96（48） 32（16） |
| 圆底 / 图形 | 96（48） / 48（24） | 128（64） / 64（32） | 160（80） / 80（40） |
| 标题字号 / 行高 | 30（15） / 44（22） | 34（17） / 48（24） | 40（20） / 56（28） |
| 说明字号 / 行高 | 26（13） / 38（19） | 28（14） / 40（20） | 28（14） / 40（20） |
| 图标与文字间距 | 24（12） | 32（16） | 32（16） |
| 标题与说明间距 | 8（4） | 12（6） | 16（8） |
| 内容、按钮区与上方间距 | 24（12） | 40（20） | 40（20） |

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-result-<参数>` 覆盖。

⚠ color-mix：圆底由当前类型的颜色 10% 与 background-color-lightest 90% 混合；不支持时使用 background-color-light。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-primary | `info`、`404` 的图形与圆底派生色 | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-success | `success` 的图形与圆底派生色 | `#1EA662` |
| color-warning | `warning`、`403` 的图形与圆底派生色 | `#E77412` |
| color-error | `error`、`500` 及未内置状态码的图形与圆底派生色 | `#F53F3F` |
| color-dark-light | 标题、内容 | 亮色：`#080F20`；暗色：`#E8E8E8` |
| color-dark-lightest | 说明文字；`empty` 的图形与圆底派生色 | 亮色：`#64758B`；暗色：`#C9C9C9` |
| background-color-light | 不支持混合色时的圆底 | 亮色：`#F7F8FA`；暗色：`#2D3444` |
| background-color-lightest | 圆底的混合表面色 | 亮色：`#FFFFFF`；暗色：`#252B3A` |

### 局部

尺寸参数按 `size` 区分，写作 `result-<size>-<键>`，如 `--vc-result-large-disc-size`。

| 参数 | 使用位置 | 桌面端的值（small / medium / large） |
| --- | --- | --- |
| result-\<size\>-padding | 内边距 | `16px` / `32px 24px` / `48px 24px` |
| result-\<size\>-disc-size | 圆底 | `40px` / `56px` / `72px` |
| result-\<size\>-icon-size | 图形 | `20px` / `28px` / `36px` |
| result-\<size\>-icon-gap | 图标与文字间距 | `12px` / `16px` / `16px` |
| result-\<size\>-title-gap | 标题与说明间距 | `4px` / `6px` / `8px` |
| result-\<size\>-content-gap | 内容、按钮区与上方间距 | `12px` / `20px` / `20px` |
| result-\<size\>-title-font-size / title-line-height | 标题字号 / 行高 | `14px` / `16px` / `20px`；`20px` / `24px` / `28px` |
| result-\<size\>-desc-font-size / desc-line-height | 说明字号 / 行高 | `13px` / `14px` / `14px`；`20px` / `22px` / `22px` |
| result-desc-max-width | 上下布局时说明的最大宽度 | `420px`；移动端 600 |
| result-footer-gap | 按钮间距 | `8px`；移动端 24 |

移动端的值为 750 稿长度，见 [移动端](#移动端)。

## API

### 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| type | 类型，决定图标、颜色与默认标题；其他值按 `error` 显示，没有默认标题 | `string \| number` | `info`、`success`、`warning`、`error`、`empty`、`403`、`404`、`500` | `info` |
| title | 标题。字符串按文本渲染，也可传渲染函数或 `{ type, value }`，见 [Customer](../customer/README.md)；空字符串不显示 | `string \| number \| Function \| { type: string; value: any }` | - | `empty`、`403`、`404`、`500` 为当前语言的文案，其余没有 |
| description | 说明文字，取值与 title 相同 | `string \| number \| Function \| { type: string; value: any }` | - | - |
| icon | `true` 或空字符串按 `type` 显示，非空字符串作为 `Icon` 的 `type`，`false` 隐藏 | `string \| boolean` | - | `true` |
| size | 尺寸 | `string` | `small`、`medium`、`large` | `medium` |
| vertical | 是否上下布局；`false` 为图标在左、其余在右 | `boolean` | - | `true` |

### 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 说明下方、按钮上方的内容 | - |
| icon | 替换整个图标区，不带圆底；传入后忽略 `icon` 属性 | - |
| title | 标题，优先于 `title` 属性 | - |
| description | 说明，优先于 `description` 属性 | - |
| footer | 按钮区 | - |
