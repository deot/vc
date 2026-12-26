## 布局（Layout）

页面的整体分区：侧栏、顶栏、内容、底栏，以及列出打开过的页面的 `LayoutTabs`。侧栏可收起、可拖动调整宽度、可按宽度自动收起，内容区内置滚动。移动端入口导出的 `MLayout`、`MLayoutHeader`、`MLayoutFooter` 是同一实现，`MLayoutContent` 改由 `MScroller` 滚动，`MLayoutSidebar` 展开时盖在页面上，见[移动端](#移动端)；`LayoutTabs` 只用于桌面端。

### 何时使用

- 管理后台的整体布局，侧栏里通常放 [Menu](../menu/README.md)。
- 侧栏的宽度用 `resizable` 拖动；内容区里再分栏时用 [Splitter](../splitter/README.md)。

### 基础用法

最外层的 `Layout` 由使用方给高度，内层占满剩余空间；整页布局写 `<Layout fullscreen>`，铺满视口，不用再写高度，也不受 `body` 外边距影响。直接子级有 `LayoutSidebar` 时左右排列，否则上下排列。侧栏里的 Menu 自动跟随收起。

顶栏、底栏与侧栏的 `#header` 自带高度、边距与垂直居中，内容并排即可；顶栏里的横向 Menu 与 `LayoutTabs` 占满剩余宽度，横向 Menu 与顶栏同高。内容比可视区矮时，给 `LayoutContent` 的子元素写 `flex: 1` 即可铺满。

:::playground
<!--
<config lang="json5">
{
	previewInset: 0
}
</config>
-->
```vue
<template>
	<Layout class="layout-demo">
		<LayoutSidebar v-model:collapsed="collapsed" collapsible>
			<template #header="{ collapsed: isCollapsed }">
				<div class="layout-demo__logo"><i /><b v-show="!isCollapsed">管理后台</b></div>
			</template>
			<Menu v-model="value" :data="data" default-expand-all flush />
		</LayoutSidebar>
		<Layout>
			<LayoutHeader>顶栏 · {{ collapsed ? '已收起' : '已展开' }}</LayoutHeader>
			<LayoutContent>
				<Card :border="false" title="全部订单" class="layout-demo__page">内容区自动铺满剩余高度，超出时滚动</Card>
			</LayoutContent>
			<LayoutFooter>底栏</LayoutFooter>
		</Layout>
	</Layout>
</template>

<script setup>
import { ref } from 'vue';
import { Card, Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutSidebar, Menu } from '@deot/vc';

const collapsed = ref(false);
const value = ref('list');
const data = [
	{ value: 'home', label: '概览', icon: 'grid' },
	{ value: 'order', label: '订单', icon: 'list', children: [{ value: 'list', label: '全部订单' }, { value: 'export', label: '导出记录' }] }
];
</script>

<style scoped>
.layout-demo {
	height: 420px;
}

.layout-demo__logo {
	display: flex;
	align-items: center;
	gap: 12px;
}

.layout-demo__logo i {
	width: 24px;
	height: 24px;
	background: var(--vc-color-primary);
	border-radius: 6px;
}

.layout-demo__page {
	margin: 16px;
	flex: 1;
}
</style>
```
:::

### 外观

`type` 写在最外层的 `Layout` 上，内层跟随：`default` 贴边、有分割线；`card` 各分区为圆角卡片；`inset` 的侧栏、顶栏、底栏与页面同底色，由内容里的卡片区分层次。间距、圆角、底色仍可用[变量](#局部)覆盖。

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
	<RadioGroup v-model="type" type="capsule">
		<Radio v-for="it in ['default', 'card', 'inset']" :key="it" :value="it" :label="it" />
	</RadioGroup>
	<Layout :type="type" class="layout-type">
		<LayoutSidebar :width="160">
			<Menu v-model="value" :data="data" />
		</LayoutSidebar>
		<Layout>
			<LayoutHeader>顶栏</LayoutHeader>
			<LayoutContent>
				<Card :border="false" title="概览" class="layout-type__page">内容</Card>
			</LayoutContent>
		</Layout>
	</Layout>
</template>

<script setup>
import { ref } from 'vue';
import { Card, Layout, LayoutContent, LayoutHeader, LayoutSidebar, Menu, Radio, RadioGroup } from '@deot/vc';

const type = ref('card');
const value = ref('home');
const data = [
	{ value: 'home', label: '概览', icon: 'grid' },
	{ value: 'order', label: '订单', icon: 'list' }
];
</script>

<style scoped>
.layout-type {
	height: 280px;
	margin-top: 16px;
}

.layout-type__page {
	margin: 16px;
}
</style>
```
:::

### 调整宽度与收起

`collapsible` 时，点击侧栏内侧的整条边即可收起、展开，圆钮在指针移到侧栏上时出现；触屏与完全隐藏后圆钮一直显示。`resizable` 时，同一条边可以拖动，范围为 `minWidth` ～ `maxWidth`；两者都打开时，拖到不足 `minWidth` 的一半即收起，从收起状态向外拖则展开。

`width` 为起始值，之后以拖动结果为准，外部再改变时跟随，不写 `v-model:width` 也能拖；`collapsed` 则是传了就以它为准。

`shortcut` 用键盘收起、展开，`mod` 在 macOS 上是 Cmd，其它系统是 Ctrl；焦点在输入框、编辑器里时不响应。

:::playground
<!--
<config lang="json5">
{
	previewInset: 0
}
</config>
-->
```vue
<template>
	<Layout class="layout-resize">
		<LayoutSidebar v-model:width="width" collapsible resizable shortcut="mod+b" @collapse-change="source = $event.source">
			<Menu :data="data" />
		</LayoutSidebar>
		<Layout>
			<LayoutContent>
				<div class="layout-resize__cell">宽度：{{ width }}；最近一次收起或展开的来源：{{ source || '-' }}</div>
			</LayoutContent>
		</Layout>
	</Layout>
</template>

<script setup>
import { ref } from 'vue';
import { Layout, LayoutContent, LayoutSidebar, Menu } from '@deot/vc';

const width = ref(200);
const source = ref('');
const data = [
	{ value: 'home', label: '概览', icon: 'grid' },
	{ value: 'order', label: '订单', icon: 'list' }
];
</script>

<style scoped>
.layout-resize {
	height: 240px;
}

.layout-resize__cell {
	padding: 16px 24px;
}
</style>
```
:::

组件不保存宽度与收起状态，存在哪里、是否区分账号由使用方决定：

```js
const width = ref(Number(localStorage.getItem('sidebar-width')) || 200);
const collapsed = ref(localStorage.getItem('sidebar-collapsed') === '1');

watch(width, v => localStorage.setItem('sidebar-width', v));
watch(collapsed, v => localStorage.setItem('sidebar-collapsed', v ? '1' : '0'));
```

### 自动收起与完全隐藏

`breakpoint` 比较所在 `Layout` 的宽度，不是视口：小于它时自动收起，恢复后展开；只在跨过时触发，中间的手动切换保留。`collapsedWidth` 为 `0` 时完全隐藏，内容保持原宽、随边线一起滑出，隐藏后不可聚焦，内置按钮留在外侧。右侧的详情栏同样如此：`placement="right"` 加 `:collapsed-width="0"`，由页面里的按钮改变 `v-model:collapsed`。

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
	<Slider v-model="width" :min="50" :max="100" />
	<Layout class="layout-collapse" :style="{ width: `${width}%` }">
		<LayoutSidebar :width="180" :collapsed-width="0" :breakpoint="520" collapsible @collapse-change="handleChange">
			<div class="layout-collapse__cell">侧栏</div>
		</LayoutSidebar>
		<Layout>
			<LayoutContent>
				<div class="layout-collapse__cell">{{ message }}</div>
			</LayoutContent>
		</Layout>
	</Layout>
</template>

<script setup>
import { ref } from 'vue';
import { Layout, LayoutContent, LayoutSidebar, Slider } from '@deot/vc';

const width = ref(100);
const message = ref('拖动滑块改变布局宽度');
const handleChange = ({ collapsed, source }) => {
	message.value = `${collapsed ? '收起' : '展开'}，来源：${source}`;
};
</script>

<style scoped>
.layout-collapse {
	height: 240px;
	margin-top: 16px;
}

.layout-collapse__cell {
	padding: 16px 24px;
}
</style>
```
:::

### 移动端

`MLayoutSidebar` 不占布局宽度：展开时用固定定位盖在页面上，带遮罩，点击遮罩或沿弹出方向滑动即可关闭，打开期间锁定页面滚动。仍用 `v-model:collapsed` 控制，没传时初始收起；`#header`、`#footer` 固定，中间滚动。里面的 MMenu 选中或跳转后自动收起，点当前项也一样；只展开分支、`item-click` 里 `preventDefault()`、按住 Ctrl / Cmd 点击时不收起，不需要时写 `:close-on-select="false"`。

`MLayoutContent` 的属性与方法同 `LayoutContent`，内容由 [MScroller](../scroller/README.md) 滚动，使用系统滚动条；`scrollerOptions` 传给 MScroller，数字长度按 750 稿换算。

```vue
<template>
	<MLayout fullscreen>
		<MLayoutSidebar v-model:collapsed="collapsed">
			<template #header>管理后台</template>
			<MMenu v-model="value" :data="data" />
		</MLayoutSidebar>
		<MLayout>
			<MLayoutHeader>
				<button type="button" aria-label="展开侧栏" @click="collapsed = false"><MIcon type="indent" /></button>
			</MLayoutHeader>
			<MLayoutContent>…</MLayoutContent>
		</MLayout>
	</MLayout>
</template>
```

### 标签页

`LayoutTabs` 列出打开过的页面，没有面板；切换同一页里的面板用 [Tabs](../tabs/README.md)。放不下时每项一起变窄，再放不下才滚动。

`close` 是请求，不是结果：组件不改 `data`，也不切换选中，不处理就什么都不会发生。参数里的 `items` 为要关闭的项，`value` 为关闭后应选中的值。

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
	<LayoutTabs
		ref="tabs"
		v-model="value"
		:data="data"
		@close="handleClose"
		@item-contextmenu="handleContextmenu"
	/>
	<p>当前：{{ value }}（在标签上点右键）</p>
</template>

<script setup>
import { ref } from 'vue';
import { Dropdown, LayoutTabs } from '@deot/vc';

const tabs = ref();
const value = ref('/order');
const data = ref([
	{ value: '/', label: '首页', closable: false },
	{ value: '/order', label: '订单' },
	{ value: '/goods', label: '商品' },
	{ value: '/goods?id=1', label: '商品详情' }
]);

// 需要确认时（如内容未保存），确认后再执行
const handleClose = ({ items, value: next }) => {
	data.value = data.value.filter(it => !items.includes(it));
	value.value = next;
};
const handleContextmenu = ({ value: current, event }) => {
	Dropdown.open({
		event,
		data: [
			{ value: 'closeOthers', label: '关闭其他', icon: 'close' },
			{ value: 'closeRight', label: '关闭右侧', icon: 'right' }
		],
		onClick: ({ value: method }) => tabs.value[method](current)
	});
};
</script>
```
:::

- 点当前项也触发 `item-click`，可以用来刷新。
- “关闭左侧”等组合：`close` 方法接受数组，如 `tabs.close(data.slice(0, index).map(it => it.value))`。
- 不需要中键关闭时，忽略 `source` 为 `auxclick` 的请求。
- 拖动排序：用选项的 `attrs` 加 `draggable` 与拖动监听。

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-layout-<参数>`、`--vc-layout-tabs-<参数>` 覆盖。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-light-deeper / color-light | 布局底色：两者各半混合，亮色约 `#F5F6F7`，暗色约 `#1E222A`，比侧栏、卡片低一层 | 亮色：`#EBEDEF` / `#FFF`；暗色：`#3B4354` / `#000` |
| background-color-lightest | 侧栏、顶栏、底栏底色 | 亮色：`#FFF`；暗色：`#252B3A` |
| color-neutral-light | 分割线 | 亮色：`#EDEFF1`；暗色：`#3B4354` |
| color-neutral-deep | 收起按钮的图标，悬停为 `color-primary` | `#86909C` |
| color-dark-light | 标签的文字 | 亮色：`#080F20`；暗色：`#E8E8E8` |
| background-color-light / color-light-deeper | 标签的底色 / 悬停底色 | 亮色：`#F7F8FA` / `#EBEDEF`；暗色：`#2D3444` / `#3B4354` |
| color-primary / color-contrast-light | 选中标签的底色 / 文字 | 亮色：`#456CF6` / `#FFF`；暗色：`#6D8CFF` / `#FFF` |

### 局部

布局（`--vc-layout-*`），背景类变量用于 `background`，可以写渐变：

| 参数 | 使用位置 | 默认值 |
| --- | --- | --- |
| gap / radius | 分区的间距 / 圆角 | `0`；`type` 为 `card` 时 `8px` / `10px` |
| header-height / header-padding | 顶栏的最小高度 / 内边距；侧栏的 `#header` 与它同高 | `56px` / `0 16px` |
| footer-height / footer-padding | 底栏的最小高度 / 内边距 | `40px` / `0 16px` |
| sidebar-header-padding | 侧栏 `#header` 的内边距 | `0 12px` |
| divider-color | 侧栏内侧、顶栏下方、底栏上方的 1px 分割线，不需要时写 `transparent` | `color-neutral-light` |
| edge-color | 侧栏内侧的边可点、可拖时，悬停与拖动中的线 | `color-primary` |
| background | 最外层的底色 | 见上 |
| sidebar-background / header-background / footer-background | 各分区的底色 | `background-color-lightest` |
| trigger-size / trigger-top | 内置的收起按钮：直径 / 到侧栏顶部的距离，默认中心落在顶栏的下边缘 | `20px` / `46px` |
| trigger-color / trigger-hover-color / trigger-background | 内置的收起按钮的颜色 | 见上 / `color-primary` / `background-color-lightest` |

标签页（`--vc-layout-tabs-*`）：

| 参数 | 使用位置 | 默认值 |
| --- | --- | --- |
| height / gap / radius | 高 / 间距 / 圆角 | `32px` / `4px` / `8px` |
| item-width / item-min-width / item-padding | 宽 / 最窄 / 左右内边距 | `150px` / `64px` / `8px` |
| font-size / font-weight / icon-size | 字号 / 字重 / 图标 | `13px` / `500` / `16px` |
| color / background / hover-background | 默认、悬停 | 见上 |
| active-color / active-background / disabled-color | 选中、禁用 | 见上 |

## API

### Layout 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| tag | 根元素标签 | `string` | - | `'section'` |
| type | 外观：贴边、卡片、与页面同底色，写在最外层 | `string` | `default` / `card` / `inset` | `default` |
| fullscreen | 用固定定位铺满视口，用于最外层；为 `false` 时高度由使用方给 | `boolean` | - | `false` |

### LayoutHeader、LayoutFooter 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| tag | 根元素标签 | `string` | - | `'header'` / `'footer'` |

### LayoutContent 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| tag | 根元素标签 | `string` | - | `'main'` |
| scrollable | 内容由内置的 Scroller 滚动；为 `false` 时由内容自行处理溢出 | `boolean` | - | `true` |
| scrollerOptions | 内置 Scroller 的属性 | `Partial<ScrollerProps>` | - | - |

方法：`scrollTo(options)` 同 [Scroller](../scroller/README.md)；`scroller` 为内置的 Scroller 实例，可用来记录、恢复滚动位置。

### LayoutSidebar 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| tag | 根元素标签 | `string` | - | `'aside'` |
| collapsed | 是否收起，支持 `v-model:collapsed`；传了就以它为准，没传时由组件记录，初始展开 | `boolean` | - | - |
| width | 展开的宽度，数字为 px，支持 `v-model:width`；为起始值，拖动后以拖动结果为准，外部再改变时跟随 | `number \| string` | - | `200` |
| collapsedWidth | 收起的宽度，数字为 px | `number \| string` | - | `48` |
| breakpoint | 所在 Layout 的宽度（px）小于它时自动收起 | `number` | - | - |
| collapsible | 点击侧栏内侧的边或圆钮收起、展开；圆钮在指针移到侧栏上时出现，触屏与完全隐藏后一直显示 | `boolean` | - | `false` |
| resizable | 拖动侧栏内侧的边调整宽度；聚焦后方向键每次 10px，Home / End 到边界，Enter 收起、展开 | `boolean` | - | `false` |
| minWidth / maxWidth | 拖动的范围（px），不超过所在 Layout 的宽度 | `number` | - | `160` / `480` |
| shortcut | 收起、展开的快捷键，如 `mod+b`；焦点在输入框、编辑器里时不响应 | `string` | - | - |
| placement | 在内容的哪一侧：决定分割线的位置与按钮的箭头方向 | `string` | `left` / `right` | `left` |
| scrollable | 默认插槽由内置的 Scroller 滚动，`#header`、`#footer` 固定 | `boolean` | - | `true` |
| scrollerOptions | 内置 Scroller 的属性；默认打开 `fade`，还能滚动的一侧边缘淡出 | `Partial<ScrollerProps>` | - | - |

### MLayoutSidebar 属性

事件（除 `update:width`）、方法与 LayoutSidebar 相同，插槽没有 `#trigger`。未列出的属性透传给 [MPopup](../popup/README.md)，如 `maskClosable`、`swipeClosable`、`maskStyle`。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| collapsed | 是否收起，支持 `v-model:collapsed`；传了就以它为准，没传时由组件记录，初始收起 | `boolean` | - | - |
| width | 宽度：数字为 750 稿长度，字符串为 CSS 长度 | `number \| string` | - | `600` |
| placement | 从哪一侧弹出 | `string` | `left` / `right` | `left` |
| scrollable | 默认插槽可滚动，`#header`、`#footer` 固定 | `boolean` | - | `true` |
| closeOnSelect | 里面的 MMenu 选中或跳转后收起 | `boolean` | - | `true` |

### LayoutSidebar 事件

| 事件名 | 说明 | 回调参数 |
| --- | --- | --- |
| update:collapsed | 收起状态变化 | `collapsed` |
| collapse-change | 收起状态变化，带来源，见下 | `{ collapsed, source }` |
| update:width | 拖动松开、键盘调整后的宽度（px） | `width` |

`source`：`trigger` 边、圆钮与插槽里的 `toggle`（移动端含点击遮罩、滑动），`resize` 拖动，`shortcut` 快捷键，`select` 移动端选中菜单，`breakpoint` 跨过断点，`method` 实例方法。

### LayoutSidebar 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 侧栏内容 | `{ collapsed, toggle }` |
| header / footer | 固定的头部、底部 | `{ collapsed, toggle }` |
| trigger | 替换内置的收起按钮，渲染在侧栏底部，需要 `collapsible` | `{ collapsed, toggle }` |

### LayoutSidebar 方法

| 方法名 | 说明 | 参数 |
| --- | --- | --- |
| toggle | 收起、展开；不传时取反 | `(collapsed?: boolean)` |

### LayoutTabs 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue | 选中项，支持 `v-model`；传了就以它为准，没传时由组件记录 | `string \| number` | - | - |
| data | 打开过的页面：`value`（唯一，同一路径不同参数的页面用完整地址）、`label`、`icon`、`disabled`、`closable`、`class`、`style`、`attrs`，其余字段原样保留 | `LayoutTabOption[]` | - | `[]` |
| closable | 显示关闭按钮，选项上的同名字段优先 | `boolean` | - | `true` |
| scrollerOptions | 内置 Scroller 的属性 | `Partial<ScrollerProps>` | - | - |

### LayoutTabs 事件

| 事件名 | 说明 | 回调参数 |
| --- | --- | --- |
| update:modelValue / change | 选中变化 | `value` |
| item-click | 点击未禁用的项，每次都触发；`event.preventDefault()` 后不切换 | `{ item, value, index, event }` |
| item-contextmenu | 在未禁用的项上点右键 | `{ item, value, index, event }` |
| close | 请求关闭：关闭按钮、鼠标中键、Delete 键、实例方法 | `{ items, value, source: 'trigger' \| 'auxclick' \| 'keyboard' \| 'method', event }` |

### LayoutTabs 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| item | 替换可点元素里的全部内容 | `{ item, value, index, active, disabled, closable, close }` |
| icon / label / close | 只替换这一部分 | 同上 |
| extra | 滚动区之外的固定内容 | - |

### LayoutTabs 方法

| 方法名 | 说明 | 参数 |
| --- | --- | --- |
| close | 请求关闭一项或多项 | `(value \| values)` |
| closeOthers / closeRight | 请求关闭其他、右侧的项 | `(value)` |
| scrollToItem | 滚动到该项 | `(value)` |

三个关闭方法都跳过不可关闭与禁用的项，结果通过 `close` 事件给出。

### 使用注意

- 排列方向用 CSS `:has()` 判断，要求 Chrome 105、Safari 15.4、Firefox 121 以上。
- `LayoutSidebar` 渲染后要是 `Layout` 的直接子元素：可以再封装一层组件，不能多包一层 `div`。
- 侧栏里打开的 Popover、Dropdown 等气泡类弹层不受收起影响，其中的 Menu 不会变成图标；写在侧栏里的 Modal、Drawer 仍会跟随，给其中的 Menu 传 `:collapsed="false"`。
- 相同页面的判断、缓存、登出清理等标签状态依赖路由与业务规则，由使用方维护；从缓存恢复时，按当前权限再过滤一次。
- 埋点在外层监听点击时，标签的关闭按钮不冒泡；类名固定为 `vc-layout-tabs__close`。
