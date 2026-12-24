## 面包屑（Breadcrumb）

显示当前页面所在的层级，并可以回到上级。只用于桌面端；移动端的页面层级用 [MNavBar](../nav-bar/README.md)。

### 何时使用

- 层级在三级以上，或需要从详情页回到列表时。
- 两级以内、侧栏已能看清位置时不需要。

### 基础用法

有 `to` 或 `href` 的项才可点；最后一项是当前页，始终是文字。`to` 交给全局钩子 `VcInstance.options.Breadcrumb.to`，规则同 [Menu](../menu/README.md#跳转与路由)。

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
	<Breadcrumb :data="data" @item-click="handleClick" />
	<p>{{ message }}</p>
</template>

<script setup>
import { ref } from 'vue';
import { Breadcrumb } from '@deot/vc';

const message = ref('点击前面的层级');
const data = [
	{ label: '首页', icon: 'grid', to: '/' },
	{ label: '订单', to: '/order' },
	{ label: '没有权限', to: '/none', disabled: true },
	{ label: '订单详情' }
];
const handleClick = ({ item, event }) => {
	// 阻止后不跳转
	event.preventDefault();
	message.value = `点击了 ${item.label}`;
};
</script>
```
:::

### 层级较多与同级切换

`max` 限制显示的项数：保留第一项与最后几项，中间收进“…”，悬停或聚焦后按 ↓ 列出，可以点。`children` 为同级可切换的页面。宽度不够时最后一项先省略。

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
	<Breadcrumb :data="data" :max="3" @item-click="handleClick" />
	<Breadcrumb :data="data" separator="/" @item-click="handleClick" />
	<p>{{ message }}</p>
</template>

<script setup>
import { ref } from 'vue';
import { Breadcrumb } from '@deot/vc';

const message = ref('-');
const data = [
	{ label: '首页', to: '/' },
	{ label: '商品', to: '/goods' },
	{ label: '分类', to: '/goods/category' },
	{ label: '列表', to: '/goods/list', children: [{ label: '在售', to: '/goods/list/on' }, { label: '已下架', to: '/goods/list/off' }] },
	{ label: '商品详情' }
];
const handleClick = ({ item, event }) => {
	event.preventDefault();
	message.value = `点击了 ${item.label}`;
};
</script>
```
:::

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-breadcrumb-<参数>` 覆盖。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-dark-light | 当前项、悬停的文字 | 亮色：`#080F20`；暗色：`#E8E8E8` |
| color-neutral-deep | 可点的项；悬停的底色（10%） | `#86909C` |
| color-neutral | 分隔符 | 亮色：`#C4C9D2`；暗色：`#626C80` |
| color-primary | 聚焦描边 | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-dark-extralight | 禁用 | 亮色：`#909399`；暗色：`#B9B9B9` |

### 局部

| 参数 | 使用位置 | 默认值 |
| --- | --- | --- |
| font-size / line-height | 字号 / 行高 | `14px` / `24px` |
| item-padding / radius | 每项的左右内边距 / 圆角，悬停的底色画在其中 | `6px` / `4px` |
| icon-size / icon-gap | 图标大小 / 与文字的间距 | `14px` / `6px` |
| separator-size / separator-gap / separator-color | 分隔符的大小 / 两侧间距 / 颜色 | `12px` / `2px` / 见上 |
| color / hover-color / active-color / disabled-color | 各状态的文字颜色 | 见上 |
| hover-background | 悬停的底色 | 见上 |
| active-font-weight | 当前项的字重 | `500` |

## API

### Breadcrumb 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| data | 由外到内的层级 | `BreadcrumbOption[]` | - | `[]` |
| separator | 分隔符：文字或渲染函数，参数同 `#separator` | `string \| ((e) => VNodeChild)` | - | 右箭头 |
| max | 最多显示的项数，`0` 为不限；至少保留首尾两项 | `number` | - | `0` |
| dropdownOptions | “…”与 `children` 的 [Dropdown](../dropdown/README.md) 属性 | `object` | - | - |

### BreadcrumbOption

| 字段 | 说明 | 类型 |
| --- | --- | --- |
| label / icon | 名称 / 图标，都可以是渲染函数 | `string \| ((e) => VNodeChild)` |
| to | 跳转目标 | `string \| object \| (() => any)` |
| href | 链接地址：渲染成 `<a>`，中键、Ctrl / Cmd 点击与右键菜单由浏览器处理；同时有 `to` 时，普通点击由 `to` 跳转 | `string` |
| disabled | 禁用：没有 `href`，不触发事件 | `boolean` |
| children | 同级可切换的页面，字段同上 | `BreadcrumbOption[]` |
| class / style | 写到这一项的外层元素上 | - |
| attrs | 写到可点的元素上，收进“…”后同样保留 | `object` |

### Breadcrumb 事件

| 事件名 | 说明 | 回调参数 |
| --- | --- | --- |
| item-click | 点击可点的项，包括“…”与 `children` 里的；`event.preventDefault()` 后不跳转 | `{ item, index, event }` |
| item-contextmenu | 在可点的项上点右键 | `{ item, index, event }` |

### Breadcrumb 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| item | 替换一项里的全部内容 | `{ item, index, active }` |
| icon / label | 只替换这一部分 | `{ item, index, active }` |
| separator | 分隔符 | `{ index }` |
| more | 替换“…” | `{ items }` |

`active` 表示最后一项。“…”与 `children` 里的项使用同样的插槽。
