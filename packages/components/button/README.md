## 按钮（Button）

用于触发即时操作，并通过类型、尺寸和形状表达不同的操作层级。

移动端入口导出的 `MButton` 和 `MButtonGroup` 与 `Button`、`ButtonGroup` 的属性、事件和插槽相同，尺寸按 750 稿随 `--vc-rem` 缩放，见 [移动端](#移动端)。

### 何时使用

- 提交表单、确认操作或触发页面内命令。
- 使用一组相邻按钮组织同类操作。

### 基础用法

通过 `type` 设置按钮类型；`solid` 切换为白底描边的样式，`dashed` 在此基础上改为虚线边框，`text` 类型不受两者影响。

按下时颜色加深并略微缩小，缩小只发生在绘制上，不改变占位，周边元素不会移动；`long` 与按钮组内的按钮只加深、不缩小。系统开启“减弱动态效果”时不缩小、不过渡。键盘聚焦时显示轮廓。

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
	<div class="button-demo">
		<div class="button-demo__row">
			<Button>默认按钮</Button>
			<Button type="primary">主要按钮</Button>
			<Button type="success">成功按钮</Button>
			<Button type="error">错误按钮</Button>
			<Button type="warning">警告按钮</Button>
			<Button type="text">文字按钮</Button>
		</div>
		<div class="button-demo__row">
			<Button solid>默认按钮</Button>
			<Button type="primary" solid>主要按钮</Button>
			<Button type="success" solid>成功按钮</Button>
			<Button type="error" solid>错误按钮</Button>
			<Button type="warning" solid>警告按钮</Button>
		</div>
		<div class="button-demo__row">
			<Button dashed>默认按钮</Button>
			<Button type="primary" dashed>主要按钮</Button>
		</div>
	</div>
</template>

<script setup>
import { Button } from '@deot/vc';
</script>

<style scoped>
.button-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.button-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 状态与尺寸

`disabled` 禁用按钮；`size` 支持 `large`、`medium`、`small` 和 `mini`。普通文本按钮的默认高度依次为 `38px`、`32px`、`26px`、`22px`，内边距依次为 `8px 20px`、`5px 16px`、`2px 8px`、`1px 6px`；组内按钮沿用同一尺寸样式。移动端（`MButton`）的尺寸见 [移动端](#移动端)。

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
	<div class="button-demo">
		<div class="button-demo__row">
			<Button type="primary" size="large">大按钮</Button>
			<Button type="primary">中按钮</Button>
			<Button type="primary" size="small">小按钮</Button>
			<Button type="primary" size="mini">迷你按钮</Button>
		</div>
		<div class="button-demo__row">
			<Button disabled>默认禁用</Button>
			<Button type="primary" disabled>主要禁用</Button>
			<Button type="primary" solid disabled>solid 禁用</Button>
			<Button type="text" disabled>文字禁用</Button>
		</div>
	</div>
</template>

<script setup>
import { Button } from '@deot/vc';
</script>

<style scoped>
.button-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.button-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 图标与形状

`icon` 添加内置图标，图标尺寸随 `size` 调整：mini、small 为 `14px`，medium 为 `16px`，large 为 `18px`；图标与文字同时存在时，间距为 `6px`。`icon` 插槽自定义前置图标，参数 `hover` 表示是否悬停，继承相同字号，显式设置尺寸的内容由调用方控制。`circle` 使用胶囊形圆角。无默认插槽时配合 `round` 可创建圆形图标按钮。只有图标的按钮（含圆形）与同尺寸的文字按钮等高，放在同一行时上下对齐。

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
	<div class="button-demo">
		<Button type="primary" icon="search">搜索</Button>
		<Button type="success" icon="success-fill" round aria-label="完成" />
		<Button type="warning" circle>胶囊按钮</Button>
		<Button type="primary" solid>
			<template #icon="{ hover }">
				<Icon :type="hover ? 'up' : 'down'" />
			</template>
			插槽图标
		</Button>
	</div>
</template>

<script setup>
import { Button, Icon } from '@deot/vc';
</script>

<style scoped>
.button-demo {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 长按钮

`long` 使按钮宽度跟随父元素。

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
	<div class="button-demo">
		<Button type="primary" long>完整宽度</Button>
		<Button long>完整宽度</Button>
	</div>
</template>

<script setup>
import { Button } from '@deot/vc';
</script>

<style scoped>
.button-demo {
	display: flex;
	flex-direction: column;
	gap: 8px;
	width: 320px;
	max-width: 100%;
}
</style>
```
:::

### 异步加载与防抖

当 `click` 处理函数返回 Promise 时，按钮会展示加载图标，并在 Promise 结束后自动移除。加载图标位于最前，与图标、文字之间的间距为 `6px`；按钮设置了 `icon` 时两者同时显示，只有图标的圆形按钮（`round`）放不下两者，加载中只显示加载图标。加载状态由外部管理时，用 `loading` 控制。加载中的按钮不响应点击，也不触发表单提交与链接跳转，焦点仍停留在按钮上。`wait` 设置 `click` 的防抖间隔（毫秒），间隔内的重复点击只触发一次。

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
	<div class="button-demo">
		<div class="button-demo__row">
			<Button type="primary" @click="handleAsync">点击加载</Button>
			<Button type="primary" icon="search" @click="handleAsync">图标加载</Button>
			<Button type="primary" loading>加载中</Button>
			<Button :wait="1000" @click="handleCount">1 秒防抖</Button>
		</div>
		<p class="button-demo__result">防抖按钮触发 {{ count }} 次</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button } from '@deot/vc';

const count = ref(0);

const handleAsync = () => new Promise((resolve) => {
	setTimeout(resolve, 1500);
});

const handleCount = () => {
	count.value++;
};
</script>

<style scoped>
.button-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.button-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.button-demo__result {
	margin: 0;
}
</style>
```
:::

### 长按确认

`hold` 设置需要按住的时长（毫秒）：按住时底色从左到右填满，满时长后触发 `click`，中途松开或移出则取消。适合删除、作废这类不易撤回的操作，文案中应写明需要长按。

键盘按住 Enter 或空格的效果相同。读屏软件激活按钮、脚本调用 `click()` 时没有按住的过程，直接触发。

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
	<div class="button-demo">
		<Button type="error" :hold="1500" @click="handleRemove">长按删除</Button>
		<Button type="error" solid :hold="1500" @click="handleAsync">长按后加载</Button>
		<span>已触发 {{ count }} 次</span>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button } from '@deot/vc';

const count = ref(0);

const handleRemove = () => {
	count.value++;
};

const handleAsync = () => new Promise((resolve) => {
	count.value++;
	setTimeout(resolve, 1500);
});
</script>

<style scoped>
.button-demo {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 原生类型与标签

`htmlType` 设置原生 `button` 的 `type`，在表单中触发提交或重置；`tag` 改变渲染的标签，例如渲染为链接。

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
	<form class="button-demo" @submit.prevent="handleSubmit" @reset="handleReset">
		<div class="button-demo__row">
			<Button type="primary" html-type="submit">提交</Button>
			<Button html-type="reset">重置</Button>
			<Button tag="a" type="text" href="#原生类型与标签">渲染为链接</Button>
		</div>
		<p class="button-demo__result">{{ status }}</p>
	</form>
</template>

<script setup>
import { ref } from 'vue';
import { Button } from '@deot/vc';

const status = ref('等待操作');

const handleSubmit = () => {
	status.value = '表单已提交';
};

const handleReset = () => {
	status.value = '表单已重置';
};
</script>

<style scoped>
.button-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.button-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.button-demo__result {
	margin: 0;
}
</style>
```
:::

### 按钮组合

使用 `ButtonGroup` 组合按钮；`vertical` 切换为纵向排列，`long` 撑满父元素并等分。`type`、`size`、`disabled` 统一下发给组内按钮，按钮自己设置的优先；`circle` 统一使用胶囊形圆角。`styleless` 直接渲染默认插槽、不生成分组容器，下发的属性仍然有效。

在几项之间切换、需要选中状态时，使用 [RadioGroup](../radio/README.md) 的 `type="button"`。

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
	<div class="button-demo">
		<ButtonGroup>
			<Button>左</Button>
			<Button>中</Button>
			<Button>右</Button>
		</ButtonGroup>
		<ButtonGroup size="small" circle>
			<Button>上一项</Button>
			<Button>下一项</Button>
		</ButtonGroup>
		<ButtonGroup vertical circle>
			<Button type="primary" icon="up" aria-label="向上" />
			<Button type="primary" icon="down" aria-label="向下" />
		</ButtonGroup>
		<div class="button-demo__row">
			<ButtonGroup size="small" styleless>
				<Button>独立一</Button>
				<Button>独立二</Button>
			</ButtonGroup>
		</div>
	</div>
</template>

<script setup>
import { Button, ButtonGroup } from '@deot/vc';
</script>

<style scoped>
.button-demo {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: 16px;
}

.button-demo__row {
	display: flex;
	gap: 8px;
}
</style>
```
:::

### 分裂按钮

组内可以放 [Dropdown](../dropdown/README.md)，把主要操作和更多操作连在一起；圆角与分隔同普通按钮组。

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
	<ButtonGroup type="primary">
		<Button @click="action = '保存'">保存</Button>
		<Dropdown trigger="click" placement="bottom-right" @click="action = $event">
			<Button icon="down" aria-label="更多操作" />
			<template #content>
				<DropdownMenu>
					<DropdownItem value="保存并新建" />
					<DropdownItem value="另存为" />
				</DropdownMenu>
			</template>
		</Dropdown>
	</ButtonGroup>
	<p>最近操作：{{ action }}</p>
</template>

<script setup>
import { ref } from 'vue';
import { Button, ButtonGroup, Dropdown, DropdownItem, DropdownMenu } from '@deot/vc';

const action = ref('-');
</script>
```
:::

## 移动端

`MButton`、`MButtonGroup` 的属性、事件、插槽、结构与 `Button`、`ButtonGroup` 相同，根节点另有标记类 `.vcm-button`、`.vcm-button-group`，结构样式、颜色与主题参数共用。尺寸按 750 稿设计，写为 `calc(var(--vc-rem) * n)`，随 `--vc-rem` 缩放；底栏切换 `rem` 可查看不同屏宽下的效果。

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
	<div class="m-button-demo">
		<div class="m-button-demo__row">
			<MButton type="primary" size="mini">mini</MButton>
			<MButton type="primary" size="small">small</MButton>
			<MButton type="primary">medium</MButton>
			<MButton type="primary" size="large">large</MButton>
		</div>
		<div class="m-button-demo__row">
			<MButton>默认</MButton>
			<MButton type="primary" solid>solid</MButton>
			<MButton type="text">文字</MButton>
			<MButton type="primary" disabled>禁用</MButton>
		</div>
		<div class="m-button-demo__row">
			<MButton type="primary" icon="search">搜索</MButton>
			<MButton type="primary" circle>胶囊</MButton>
			<MButton type="primary" icon="search" round aria-label="搜索" />
			<MButton type="primary" @click="handleAsync">异步加载</MButton>
		</div>
		<MButtonGroup>
			<MButton>左</MButton>
			<MButton>中</MButton>
			<MButton>右</MButton>
		</MButtonGroup>
		<MButton type="primary" size="large" long>提交</MButton>
	</div>
</template>

<script setup>
import { MButton, MButtonGroup } from '@deot/vc';

const handleAsync = () => new Promise((resolve) => {
	setTimeout(resolve, 1500);
});
</script>

<style scoped>
.m-button-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: calc(var(--vc-rem) * 32);
	padding-inline: calc(var(--vc-rem) * 32);
}

.m-button-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: calc(var(--vc-rem) * 16);
}
</style>
```
:::

高度固定，左右内边距与字号如下（括号内为 375 宽下的 px）：

| size | 高度 | 左右内边距 | 字号 | 图标 | 圆角 |
| --- | --- | --- | --- | --- | --- |
| mini | 56（28） | 16（8） | 28（14） | 32（16） | 6（3） |
| small | 64（32） | 32（16） | 28（14） | 32（16） | 6（3） |
| medium | 72（36） | 32（16） | 30（15） | 36（18） | 16（8） |
| large | 88（44） | 32（16） | 32（16） | 40（20） | 16（8） |

加载图标各尺寸均为 28（14）。图标与文字的间距为 8（4px）；`circle` 与只有图标的 `round` 按钮为半高圆角。

按下反馈：悬停颜色只在能悬停的设备（鼠标）上生效，触屏点按后不会残留；按下时（`:active`）两端都加深并略微缩小，松开即恢复。`MButton` 去掉了系统的点按高亮，并在 iOS 上保证 `:active` 生效。

两端的尺寸都写成局部变量 `--vc-button-<size>-<键>`（`size` 为 `mini`、`small`、`medium`、`large`），桌面端的默认值为 px，移动端在 `.vcm-button` 上覆盖，与样式的加载顺序无关。键为 `padding`、`font-size`、`line-height`（`medium`、`mini`）、`radius`、`icon-size`、`gap`（`medium`）、`circle-radius`、`alone-size`、`alone-font-size`（只有图标的 `round` 按钮），例如 `--vc-button-small-padding`。

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-button-<参数>` 覆盖。同一参数可能作用于多个状态；多命名空间时在使用位置中标明。禁用时悬停保持禁用配色。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| `color-contrast-light` | 非 `solid` 语义按钮文字（`button`） | `#FFFFFF`（亮暗主题相同，默认不随主题反转，可通过 CSS 变量覆盖） |
| `color-dark-lighter` | 非 `solid` 的 `success`、`error`、`warning` 禁用文字（`button`） | 亮色：`#515151`；暗色：`#D9D9D9` |
| `color-error` | 非 `solid` 的 `error` 普通背景、边框；`solid` 普通文字、边框（`button`） | `#F53F3F` |
| `color-error-light` | 非 `solid` 的 `error` 悬停背景、边框；`solid` 悬停文字、边框及禁用派生基色（`button`） | `#F76560` |
| `color-light-deep` | `default` 普通、禁用背景（含 `solid` 禁用）；非 `solid` 普通、禁用边框（`button`） | 亮色：`#F3F4F6`；暗色：`#2D3444` |
| `color-light-deeper` | 基础边框；`default` 非 `solid` 悬停背景、边框及 `solid` 禁用边框（`button`） | 亮色：`#EBEDEF`；暗色：`#3B4354` |
| `color-light-deepest` | 默认加载图标的灰色（`button`） | 亮色：`#C0C4CC`；暗色：`#626C80` |
| `color-neutral` | `default` + `solid` 普通边框；`default`、`text` 禁用文字（`button`） | 亮色：`#C4C9D2`；暗色：`#626C80` |
| `color-neutral-deep` | `default` + `solid` 悬停边框（仅边框变化，背景不变）（`button`） | `#86909C`（亮暗主题相同） |
| `color-primary` | 非 `solid` 的 `primary` 普通背景、边框；`solid` 及 `text` 普通文字、边框；键盘聚焦的轮廓（`button`） | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| `color-primary-light` | 非 `solid` 的 `primary` 悬停背景、边框；`primary` + `solid` 悬停文字、边框；`text` 悬停文字；禁用主色派生基色（`button`） | `#4A96FF` |
| `color-primary-lighter` | 不支持 `color-mix` 时，禁用 `primary` 非 `solid` 背景、边框及 `solid` 文字、边框的降级色（`button`） | `rgba(45, 140, 240, 0.2)` |
| `color-success` | 非 `solid` 的 `success` 普通背景、边框；`solid` 普通文字、边框（`button`） | `#1DB88C` |
| `color-success-light` | 非 `solid` 的 `success` 悬停背景、边框；`solid` 悬停文字、边框及禁用派生基色（`button`） | `#47CB89` |
| `color-warning` | 非 `solid` 的 `warning` 普通背景、边框；`solid` 普通文字、边框（`button`） | `#E6A23C` |
| `color-warning-light` | 非 `solid` 的 `warning` 悬停背景、边框；`solid` 悬停文字、边框及禁用派生基色（`button`） | `#EBB563` |
| `background-color-light` | 非 `solid` 的 `success`、`error`、`warning` 及 `text` 禁用背景、边框（`button`） | 亮色：`#F7F8FA`；暗色：`#2D3444` |
| `background-color-lightest` | 基础背景；`solid` 普通、悬停背景及语义按钮禁用背景；禁用派生色的混合表面（`button`） | 亮色：`#FFFFFF`；暗色：`#252B3A` |
| `foreground-color` | `default` 普通、悬停文字（含 `solid`）（`button`） | 亮色：`#080F20`；暗色：`#F8F8F8` |

禁用语义色在亮暗主题下采用以下混合及降级规则，`solid` 边框通过 `currentColor` 与文字同色，背景保持 `background-color-lightest`：

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| `color-primary-light`、`background-color-lightest` | 禁用 `primary`：非 `solid` 背景、边框；`solid` 文字、边框（`button`） | 支持 `color-mix`：前者 `30%` 与后者 `70%` 混合；不支持时使用 `color-primary-lighter` |
| `color-success-light`、`background-color-lightest` | 禁用 `success` + `solid` 文字、边框（`button`） | 支持 `color-mix`：前者 `30%` 与后者 `70%` 混合；不支持时使用 `color-success-light` |
| `color-error-light`、`background-color-lightest` | 禁用 `error` + `solid` 文字、边框（`button`） | 支持 `color-mix`：前者 `30%` 与后者 `70%` 混合；不支持时使用 `color-error-light` |
| `color-warning-light`、`background-color-lightest` | 禁用 `warning` + `solid` 文字、边框（`button`） | 支持 `color-mix`：前者 `30%` 与后者 `70%` 混合；不支持时使用 `color-warning-light` |

### 局部

尺寸写成局部变量 `--vc-button-<size>-<键>`（`size` 为 `mini`、`small`、`medium`、`large`），设在按钮或其祖先上；下表为桌面端默认值，`MButton` 的取值见 [移动端](#移动端)。

| 键 | 说明 | medium | large | small | mini |
| --- | --- | --- | --- | --- | --- |
| padding | 内边距 | `5px 16px` | `8px 20px` | `2px 8px` | `1px 6px` |
| font-size | 字号 | `13px` | `14px` | `12px` | `12px` |
| line-height | 行高 | `20px` | - | - | `18px` |
| radius | 圆角 | `8px` | `8px` | `3px` | `3px` |
| icon-size | 图标尺寸（加载图标固定为 `12px`） | `16px` | `18px` | `14px` | `14px` |
| gap | 图标与文字的间距 | `6px` | - | - | - |
| circle-radius | `circle` 的圆角 | `30px` | `36px` | `24px` | `22px` |
| alone-size | 只有图标的 `round` 按钮宽高 | `32px` | `38px` | `26px` | `22px` |
| alone-font-size | 只有图标的 `round` 按钮图标字号 | `13px` | `14px` | `12px` | `12px` |
| height | 固定高度，仅 `MButton` 设置 | - | - | - | - |

`-` 表示该档不输出这个变量，沿用按钮的基础样式。

按下反馈的局部变量不分尺寸：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `--vc-button-press-color` | 按下叠加的颜色，长按填充同色 | 文字颜色；填充的 `primary`、`success`、`error`、`warning` 为 `#000` |
| `--vc-button-press-opacity` | 按下叠加的不透明度 | `0.12` |
| `--vc-button-press-scale` | 按下缩小到的比例，`1` 为不缩小 | `0.97`；`long`、按钮组内为 `1` |

## API

### Button 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| tag | 渲染使用的 HTML 标签名 | `string` | - | `button` |
| type | 按钮类型 | `'default' \| 'primary' \| 'text' \| 'success' \| 'error' \| 'warning'` | `default`、`primary`、`text`、`success`、`error`、`warning` | 所在 `ButtonGroup` 的 type，没有时为 `default` |
| size | 按钮尺寸 | `'mini' \| 'small' \| 'medium' \| 'large'` | `mini`、`small`、`medium`、`large` | 所在 `ButtonGroup` 的 size，没有时为 `medium` |
| wait | `click` 事件的防抖间隔，单位为毫秒 | `number` | - | `250` |
| icon | 内置图标名称 | `string` | - | `undefined` |
| disabled | 是否禁用按钮；在禁用的按钮组内传 `false` 可单独启用 | `boolean` | - | 所在 `ButtonGroup` 的 disabled，没有时为 `false` |
| loading | 是否加载中：显示加载图标，不响应点击 | `boolean` | - | `false` |
| hold | 长按确认的时长，单位为毫秒；大于 0 时按住该时长才触发 `click` | `number` | - | `0` |
| circle | 是否使用胶囊形圆角 | `boolean` | - | `false` |
| round | 无默认插槽时，是否使用等宽圆形样式 | `boolean` | - | `false` |
| long | 是否占满父元素宽度 | `boolean` | - | `false` |
| solid | 是否启用 solid 状态；内置样式覆盖 `default`、`primary`、`success`、`error`、`warning` 类型 | `boolean` | - | `false` |
| dashed | 是否使用虚线边框，其余样式同 `solid`；`text` 类型不受影响 | `boolean` | - | `false` |
| htmlType | 原生 `button` 元素的 `type` 属性 | `'button' \| 'submit' \| 'reset'` | `button`、`submit`、`reset` | `button` |

### Button 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| click | 点击按钮时触发；处理函数返回 Promise 时进入加载中，直到 Promise 结束，其间不再触发；设置 `hold` 时按满时长触发 | `event: MouseEvent` | `event` 为原生点击事件 |

### Button 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 按钮内容 | - |
| icon | 自定义前置图标 | `{ hover: boolean }` |

### ButtonGroup 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| vertical | 是否纵向排列按钮 | `boolean` | - | `false` |
| circle | 是否统一使用胶囊形圆角 | `boolean` | - | `false` |
| long | 是否撑满父元素；横向排列时组内按钮等分宽度 | `boolean` | - | `false` |
| type | 统一设置组内按钮的类型，按钮自己设置的优先 | `'default' \| 'primary' \| 'text' \| 'success' \| 'error' \| 'warning'` | `default`、`primary`、`text`、`success`、`error`、`warning` | - |
| disabled | 是否禁用组内按钮，按钮自己设置的优先 | `boolean` | - | `false` |
| size | 统一设置组内按钮的尺寸，按钮自己设置的优先 | `'mini' \| 'small' \| 'medium' \| 'large'` | `mini`、`small`、`medium`、`large` | - |
| styleless | 是否直接渲染默认插槽而不生成分组容器；开启后排列、圆角和分隔样式不生效，type、size、disabled、circle 仍下发给组内按钮 | `boolean` | - | `false` |

### ButtonGroup 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 分组中的按钮，可以用 Dropdown 等组件包裹 | - |
