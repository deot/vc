## 菜单（Menu）

页面导航菜单：原地展开、右侧弹出面板、顶部横向三种形态，可收起为图标，支持多级、分组、徽标、链接与键盘操作。移动端使用 `MMenu`，见[移动端](#移动端)。

### 何时使用

- 侧栏导航、顶部导航、抽屉里的导航；放进 [LayoutSidebar](../layout/README.md) 时跟随侧栏收起。
- 对当前对象执行操作（编辑、删除）时，用 [Dropdown](../dropdown/README.md)。

### 基础用法

`data` 描述全部层级，`v-model` 为选中项的 `value`。选中项变化时展开它的祖先，不收起其它分支；`children` 为空数组时按叶子处理。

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
	<div class="menu-demo">
		<div class="menu-demo__controls">
			<label>collapsed <Switch v-model="collapsed" /></label>
			<label>accordion <Switch v-model="accordion" /></label>
		</div>
		<div class="menu-demo__side" :class="{ 'is-collapsed': collapsed }">
			<Menu
				v-model="value"
				v-model:expanded-values="expanded"
				:data="data"
				:collapsed="collapsed"
				:accordion="accordion"
			/>
		</div>
		<p>选中：{{ value }} · 展开：{{ expanded.join('、') || '-' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Menu, Switch } from '@deot/vc';

const value = ref('list');
const expanded = ref([]);
const collapsed = ref(false);
const accordion = ref(false);
const data = [
	{ value: 'home', label: '概览', icon: 'grid' },
	{
		value: 'order',
		label: '订单',
		icon: 'list',
		children: [
			{ value: 'list', label: '全部订单' },
			{ value: 'service', label: '售后', children: [{ value: 'service-list', label: '售后单', badge: 8 }] }
		]
	},
	{ value: 'message', label: '消息', icon: 'bell', badge: 12 },
	{ value: 'setting', label: '设置', icon: 'setting', disabled: true }
];
</script>

<style scoped>
.menu-demo__controls {
	display: flex;
	margin-bottom: 12px;
	gap: 16px;
}

.menu-demo__side {
	width: 200px;
	border: 1px solid var(--vc-color-neutral-light);
	transition: width .2s;
}

.menu-demo__side.is-collapsed {
	width: 66px;
}
</style>
```
:::

### 弹出面板与横向

`type="popover"` 在右侧弹出面板，`type="horizontal"` 在下方弹出；一个面板显示全部下级，分支作为分组标题。横向放不下的项收进“更多”。`columns` 设置分组下叶子的列数。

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
	<div class="menu-type">
		<Menu v-model="value" :data="data" type="horizontal" />
		<div class="menu-type__side">
			<Menu v-model="value" :data="data" type="popover" :columns="2" />
		</div>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Menu } from '@deot/vc';

const value = ref('goods-list');
const data = [
	{ value: 'home', label: '概览', icon: 'grid' },
	{
		value: 'goods',
		label: '商品',
		icon: 'cart',
		children: [
			{
				label: '商品管理',
				children: [
					{ value: 'goods-list', label: '商品列表' },
					{ value: 'goods-category', label: '商品分类' },
					{ value: 'goods-brand', label: '商品品牌' }
				]
			},
			{ label: '库存管理', children: [{ value: 'stock', label: '库存列表' }, { value: 'record', label: '变动记录' }] }
		]
	},
	{ value: 'message', label: '消息', icon: 'bell', badge: 12 }
];
</script>

<style scoped>
.menu-type {
	min-height: 320px;
}

.menu-type__side {
	width: 200px;
	margin-top: 16px;
	border: 1px solid var(--vc-color-neutral-light);
}
</style>
```
:::

### 分组标题

`collapsible` 为 `false` 时，分支始终展开、标题不可点；`data` 里的同名字段可单独覆盖。它与 Collapse 的同名属性不同：后者只是“展开后不能收起”。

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
	<div class="menu-group">
		<Menu v-model="value" :data="data" :collapsible="false" />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Menu } from '@deot/vc';

const value = ref('trade');
const data = [
	{ label: '经营', children: [{ value: 'trade', label: '交易', icon: 'cart' }, { value: 'cash', label: '资金', icon: 'wallet' }] },
	{ label: '管理', children: [{ value: 'staff', label: '员工', icon: 'user' }, { value: 'place', label: '门店', icon: 'location' }] }
];
</script>

<style scoped>
.menu-group {
	width: 200px;
	border: 1px solid var(--vc-color-neutral-light);
}
</style>
```
:::

### 贴边

`flush` 让底色贴到两侧边缘：没有四周留白、行间距与圆角，选中项左侧的主色线与行同高；横向时不画底色，选中线贴着下边缘。图标与文字的位置不变，收起后仍然居中。弹出面板不受影响。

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
	<div class="menu-flush">
		<Menu v-model="value" :data="data" default-expand-all flush />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Menu } from '@deot/vc';

const value = ref('list');
const data = [
	{ value: 'home', label: '概览', icon: 'grid' },
	{ value: 'order', label: '订单', icon: 'list', children: [{ value: 'list', label: '全部订单' }, { value: 'export', label: '导出记录' }] },
	{ value: 'message', label: '消息', icon: 'bell', badge: 12 }
];
</script>

<style scoped>
.menu-flush {
	width: 200px;
	border: 1px solid var(--vc-color-neutral-light);
}
</style>
```
:::

### 跳转与路由

选项的 `to` 交给全局钩子 `VcInstance.options.Menu.to`，返回值不为 `undefined` 时视为已接管；没有接管时，函数直接调用，带协议的地址在新窗口打开。

```js
VcInstance.configure({
	Menu: {
		to: ({ value }) => {
			if (typeof value !== 'string' || /^https?:/.test(value)) return;
			router.push(value);
			return true;
		}
	}
});
```

- **高亮跟随路由**：写 `:model-value="route.path"`，不写 `v-model`。传了 `modelValue` 就始终以它为准，路由守卫取消跳转后，高亮不会停在没进去的菜单上。
- 点已选中的项也会跳转：内页高亮的是上级菜单时，点它可以回到列表。
- **链接**：有 `href` 时渲染成 `<a>`，中键、Ctrl / Cmd 点击与右键菜单由浏览器处理。同时有 `to` 时，普通点击由 `to` 跳转。
- **分支带 `to` 或 `href`**：点标题跳转，点箭头只展开；都没有时，整行都可展开。

### 扩展

插槽只替换对应的部分，点击、键盘与选中样式仍由组件处理。下例为行尾加收藏按钮、点击前确认、在右键菜单里操作。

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
	<div class="menu-extend">
		<Menu
			:model-value="value"
			:data="data"
			@change="handleChange"
			@item-contextmenu="handleContextmenu"
		>
			<template #extra="{ item }">
				<button type="button" class="menu-extend__star" @click="star = item.value">
					{{ star === item.value ? '★' : '☆' }}
				</button>
			</template>
		</Menu>
	</div>
	<p>{{ message }}</p>
</template>

<script setup>
import { ref } from 'vue';
import { Dropdown, Menu } from '@deot/vc';

const value = ref('a');
const star = ref('b');
const message = ref('点击后 1 秒才切换；在菜单上点右键');
const data = [
	{ value: 'a', label: '页面一', icon: 'grid' },
	{ value: 'b', label: '页面二', icon: 'list' },
	{ value: 'c', label: '页面三', icon: 'calendar' }
];

// 状态受控：不更新 value，选中就不变
const handleChange = (next) => {
	message.value = '正在确认…';
	setTimeout(() => {
		value.value = next;
		message.value = '已切换';
	}, 1000);
};
const handleContextmenu = ({ item, event }) => {
	Dropdown.open({
		event,
		data: [{ value: 'open', label: '新窗口打开', icon: 'share' }, { value: 'copy', label: '复制链接', icon: 'link' }],
		onClick: e => (message.value = `${item.label}：${e.item.label}`)
	});
};
</script>

<style scoped>
.menu-extend {
	width: 200px;
	border: 1px solid var(--vc-color-neutral-light);
}

.menu-extend__star {
	color: var(--vc-color-warning);
	cursor: pointer;
	background: none;
	border: 0;
}
</style>
```
:::

| 要做什么 | 做法 |
| --- | --- |
| 拦截一次点击 | `item-click` 里 `event.preventDefault()`：选中、展开、跳转、关闭面板都不执行 |
| 异步决定（确认、权限） | 只传 `modelValue` / `expandedValues`，在 `change` / `update:expandedValues` 里决定是否更新 |
| 加自己的按钮 | `#extra`：在可点元素之外，点它不会触发该项；`showExtra` 为 `hover` 时悬停才显示 |
| 自定义整个弹出面板 | `#popover`，用 `close` 关闭 |
| 加属性、监听、埋点 | 选项的 `attrs`，如 `{ 'data-tracking': 'export', target: '_blank' }`；弹出面板与“更多”里同样保留 |
| 接口返回的树 | `keyValue` 映射字段，不必转换；事件与插槽里仍是原对象 |

顺序固定为 `attrs.onClick` → `item-click` → `change` → `to`。

## 移动端

`MMenu` 与 `Menu` 的数据、事件、插槽、方法相同，只有原地展开：不提供 `type`、`collapsed`、`showExtra`、`popoverOptions`、`#popover`、`#more` 与 `closePopover`。尺寸按 750 稿设计，`indent` 也是 750 稿的长度。放进 [MLayoutSidebar](../layout/README.md#移动端) 即为抽屉菜单，选中后自动收起。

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
	<MMenu v-model="value" :data="data" default-expand-all />
</template>

<script setup>
import { ref } from 'vue';
import { MMenu } from '@deot/vc';

const value = ref('list');
const data = [
	{ value: 'home', label: '概览', icon: 'grid' },
	{ value: 'order', label: '订单', icon: 'list', children: [{ value: 'list', label: '全部订单' }, { value: 'export', label: '导出记录' }] },
	{ value: 'message', label: '消息', icon: 'bell', badge: 12 }
];
</script>
```
:::

## 键盘与无障碍

结构为 `<nav>` 与列表，展开状态写在 `aria-expanded`，选中项带 `aria-current="page"`；不使用 `role="menu"`（操作菜单的语义）。

| 按键 | 作用 |
| --- | --- |
| Tab | 逐项移动，跳过禁用项 |
| Enter / 空格 | 触发该项；分支展开、收起，或打开面板并进入 |
| → / ↓（与面板的弹出方向一致） | 打开面板并聚焦第一项 |
| ↑ / ↓、Home / End | 在面板内移动 |
| Esc | 关闭面板，焦点回到触发项 |

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-menu-<参数>` 覆盖。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-dark-light | 选中项的上级展开后的文字 | 亮色：`#080F20`；暗色：`#E8E8E8` |
| color-dark-lightest | 文字：与 `color-dark-light` 按 75% 混合 | 亮色：`#64758B`；暗色：`#C9C9C9` |
| color-neutral-deep | 图标、箭头、分组标题；悬停（10%）与选中（16%）的底色 | `#86909C` |
| color-primary | 选中项的文字、上级的图标、选中线、聚焦描边 | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-dark-extralight | 禁用 | 亮色：`#909399`；暗色：`#B9B9B9` |
| color-neutral-light | 下级的引导线、`divider` 与收起后分组之间的分割线 | 亮色：`#EDEFF1`；暗色：`#3B4354` |

### 局部

| 参数 | 使用位置 | 默认值 |
| --- | --- | --- |
| padding / gap | 四周留白 / 行间距 | `8px` / `4px` |
| item-height / sub-item-height | 第一级 / 下级的行高 | `36px` / `36px` |
| item-padding | 行内左右边距 | `8px` |
| radius | 行的圆角 | `6px` |
| font-size / active-font-weight | 字号 / 选中项的字重（展开的上级不加粗） | `14px` / `500` |
| icon-size / icon-width / icon-gap | 图标大小 / 占位的宽高 / 与文字的间距 | `16px` / `16px` / `12px` |
| item-color / icon-color / arrow-color | 文字 / 图标 / 箭头颜色，箭头比图标浅 | 见上 |
| item-hover-background / item-active-background | 悬停 / 选中底色，可以写渐变 | 见上 |
| item-active-color / parent-active-color | 选中项 / 它的上级展开后的文字颜色 | 见上 |
| title-height / title-font-size / title-color | 分组标题 | `32px` / `12px` / 见上 |
| title-gap | 分组与上一组的间距 | `12px` |
| guide-color | `showLine` 时下级左侧的引导线，对着上级的图标 | 见上 |
| popover-min-width / popover-padding / popover-gap / popover-radius / popover-item-height | 弹出面板的最小宽度 / 四周留白 / 行间距 / 圆角 / 行高 | `160px` / `6px` / `2px` / `8px` / `36px` |
| horizontal-height / horizontal-item-height / horizontal-item-padding / horizontal-icon-gap | 横向的高（放在 LayoutHeader 里时与顶栏同高） / 可点区域的高 / 左右边距 / 图标与文字的间距 | `48px` / `32px` / `12px` / `8px` |
| line-size | 选中线的粗细：在菜单左边缘，`showLine` 时下级的在引导线上；`flush` 时占整行高，横向 `flush` 时在底部；不需要时写 `0px` | `3px` |

默认的四周留白、边距与图标占位相加为 48px，即 LayoutSidebar 的收起宽度：收起时图标不移动。改其中一项时，一起调整 `collapsedWidth`。

菜单自身没有底色，由所在容器决定。深色侧栏在侧栏上写 `data-vc-theme="dark"`；弹出面板挂在 `body` 下，要一起变深时用 `popoverOptions.portalClass`。

固定的状态类：`.vc-menu__item` 上的 `is-active`（自己或下级被选中）、`is-selected`（选中项）、`is-expanded`、`is-disabled`、`is-branch`、`is-group`；根节点上的 `is-inline`、`is-popover`、`is-horizontal`、`is-collapsed`、`is-flush`、`is-line`、`is-columns`。

## API

### Menu 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue | 选中项，支持 `v-model`；传了就以它为准，没传时由组件记录 | `string \| number` | - | - |
| data | 菜单数据 | `MenuOption[]` | - | `[]` |
| type | 形态：原地展开、右侧弹出面板、顶部横向 | `string` | `inline` / `popover` / `horizontal` | `inline` |
| collapsed | 只显示图标：分支悬停弹出面板，叶子悬停显示名称；不传时跟随所在的 LayoutSidebar。横向时无效 | `boolean` | - | - |
| expandedValues | 展开的分支，支持 `v-model:expandedValues`；规则同 `modelValue` | `(string \| number)[]` | - | - |
| defaultExpandAll | 默认全部展开；后到的数据同样生效，手动收起过的保持收起。`accordion` 时无效 | `boolean` | - | `false` |
| accordion | 同级只展开一个 | `boolean` | - | `false` |
| collapsible | 为 `false` 时分支始终展开、标题不可点 | `boolean` | - | `true` |
| columns | 分组下叶子的列数；收起后为一列，弹出面板里仍是多列 | `number` | - | `1` |
| indent | 每级缩进（px）；第二级与第一级的文字对齐 | `number` | - | `16`（MMenu 为 `32`） |
| flush | 底色贴到两侧边缘：没有四周留白、行间距与圆角 | `boolean` | - | `false` |
| showLine | 原地展开的下级左侧显示引导线，标出所属的上级；`flush` 时不显示 | `boolean` | - | `false` |
| showExtra | `#extra` 一直显示，还是在该行悬停、有焦点、选中，或其中的菜单打开时才显示；触屏一直显示 | `string` | `always` / `hover` | `always` |
| popoverOptions | 弹出面板的 [Popover](../popover/README.md) 属性，如 `placement`、`portalClass`、`disabled`、`scrollerOptions` | `object` | - | - |
| keyValue | 字段映射，如 `{ value: 'id', label: 'name', children: 'items' }` | `object` | - | - |

### MenuOption

| 字段 | 说明 | 类型 |
| --- | --- | --- |
| value | 标识，应唯一；没有时：叶子可点但不会选中，分支可展开但不出现在 `expandedValues` 里 | `string \| number` |
| label | 名称；函数的参数与 `#label` 相同 | `string \| ((e) => VNodeChild)` |
| icon | 图标：Icon 的 `type` 或渲染函数；收起后没有图标时，显示名称的第一个字 | `string \| ((e) => VNodeChild)` |
| badge | 徽标：数字、字符串，`true` 为圆点，对象为 Badge 的属性 | `number \| string \| boolean \| object` |
| to | 跳转目标，见[跳转与路由](#跳转与路由) | `string \| object \| (() => any)` |
| href | 链接地址 | `string` |
| disabled | 禁用：没有 `href`，不触发事件 | `boolean` |
| collapsible | 单独覆盖 `collapsible` | `boolean` |
| children | 下级 | `MenuOption[]` |
| divider | 上方显示分割线；第一项、横向的第一级不显示 | `boolean` |
| popoverOptions | 单独覆盖 `popoverOptions` | `object` |
| class / style | 写到这一项的外层元素上 | - |
| attrs | 写到可点的元素上：`class`、`style`、监听与组件的合并，`href`、`aria-*` 以组件为准 | `object` |

其余字段原样保留，在事件与插槽的 `item` 里取用。

### Menu 事件

| 事件名 | 说明 | 回调参数 |
| --- | --- | --- |
| update:modelValue / change | 选中变化 | `value` |
| update:expandedValues | 展开的分支变化 | `values` |
| expand-change | 用户或 `toggle` 展开、收起了原地展开的分支 | `{ item, value, expanded }` |
| item-click | 点击任意未禁用的项，每次都触发 | `{ item, value, event }` |
| item-contextmenu | 在未禁用的项上点右键 | `{ item, value, event }` |

### Menu 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| item | 替换可点元素里的全部内容 | 见下 |
| icon / label / arrow | 只替换这一部分 | 见下 |
| extra | 行尾的附加内容，在可点元素之外；收起后不显示 | 见下 |
| popover | 替换整个弹出面板 | `{ item, close }` |
| more | 横向溢出时的触发内容 | `{ items }` |

前三行的参数为 `{ item, value, index, level, parents, active, expanded, disabled, collapsed, popover, toggle }`：`level` 从 1 开始；`parents` 为祖先选项，由外到内；`active` 表示自己或下级被选中；`popover` 表示在弹出面板内；`toggle(expanded?)` 展开、收起。

### Menu 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| toggle | 展开、收起分支，或打开、关闭它的面板；不传 `expanded` 时取反 | `(value, expanded?)` | - |
| getItemPath | 祖先到自己的选项，可以直接作为面包屑的数据；不存在时为空数组 | `(value)` | `MenuOption[]` |
| scrollToItem | 滚动到该项，不滚动页面 | `(value)` | `Promise<void>` |
| closePopover | 关闭弹出面板 | - | - |

### 使用注意

- **权限**：看不见的菜单不放进 `data`，看得见但不能进的用 `disabled`。隐藏菜单不等于禁止访问，直接输入地址仍要靠路由守卫与接口校验。
- 原地展开的下级在首次展开时才创建，收起后保留；没有展开过的下级不在页面里，服务端渲染的结果中也没有。
- 选中值不在 `data` 里时只是不高亮，不会改选，也不触发事件。
- **埋点**：鼠标与键盘都产生原生 `click`。菜单带徽标时，整行文字会包含数字，按文字匹配不可靠，需要统计的项用 `attrs` 写 `data-*`。
