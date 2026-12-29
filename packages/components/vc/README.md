## 全局配置（VcInstance）

通过共享的响应式单例配置语言、上传处理、文件预览、弹层安装等组件行为；桌面端与移动端使用同一个 `VcInstance`。

### 何时使用

在应用初始化时统一设置语言或组件配置，或在运行时切换语言。使用按需引入时可以直接调用 `configure()`，无需注册插件。

### 基础用法

```ts
import { VcInstance, enUS } from '@deot/vc';
import type { VcOptions } from '@deot/vc';

const options: VcOptions = { locale: enUS };
VcInstance.configure(options);
```

也可以从 `@deot/vc-components` 引入 `VcInstance`、`VcError` 和 `VcOptions`，从 `@deot/vc-locale` 引入语言对象。

`configure()` 只更新传入的顶层键，未传入的配置保留。传入的嵌套对象会整体替换，不做深度合并。例如，重新配置 `Upload` 时，需要同时提供希望保留的上传回调。

`configure()` 不传参数时保留全部配置，返回单例自身；它不是重置方法。`locale: undefined` 同样保留当前语言，其他顶层键没有这一保护。

### 通过插件统一初始化

使用全量入口 `@deot/vc/full` 的 `createVcPlugin()`（或用 `defineVcPlugin()` 自行挑选组件得到的插件工厂）时，安装插件会将同一份配置交给 `VcInstance.configure()`，并将单例挂到 `app.config.globalProperties.$vc`。第二个参数可以统一转换注册到 Vue app 的组件名。

下面通过插件设置默认语言。注册名称加上 `V` 前缀后，可在模板中使用 `VButton` 等名称；按需导入的组件名不受影响。各组件的配置在下方独立说明。

```ts
import { createApp } from 'vue';
import { createVcPlugin, zhCN } from '@deot/vc/full';

const app = createApp({});
const vc = createVcPlugin({
	locale: zhCN
}, name => `V${name}`);

app.use(vc);
```

后续也可以直接调用 `VcInstance.configure()` 更新配置；每项配置的读取时机由对应组件决定。

### 运行时切换语言

默认语言为 `zhCN`。传入完整的语言对象后，使用 `useLocale()` 的组件会响应语言变化；不会自动合并缺失的翻译。组件的显式文案属性仍按各组件的规则覆盖默认翻译。

下面将语言配置放在 `locale.js`，页面通过 `useLocale()` 读取当前语言名称。切换全局配置后状态同步更新，示例卸载时恢复原语言。

:::playground
<!--
<config lang="json5">
{
	entry: 'App.vue',
	previewInset: 16
}
</config>
-->
```vue App.vue
<template>
	<div class="vc-demo">
		<div class="vc-demo__row">
			<Button @click="handleChinese">简体中文</Button>
			<Button @click="handleEnglish">English</Button>
		</div>
		<p class="vc-demo__result">当前语言：{{ lang }}</p>
	</div>
</template>

<script setup>
import { onBeforeUnmount } from 'vue';
import { Button, useLocale } from '@deot/vc';
import { handleChinese, handleEnglish, restoreLocale } from './locale.js';

const { lang } = useLocale();

onBeforeUnmount(restoreLocale);
</script>

<style scoped>
.vc-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.vc-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.vc-demo__result {
	margin: 0;
}
</style>
```
```js locale.js
import { VcInstance, enUS, zhCN } from '@deot/vc';

const originalLocale = VcInstance.options.locale;

export const handleChinese = () => VcInstance.configure({ locale: zhCN });
export const handleEnglish = () => VcInstance.configure({ locale: enUS });
export const restoreLocale = () => VcInstance.configure({ locale: originalLocale });
```
:::

## API

### VcInstance 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| options | 当前共享的响应式配置对象 | `VcOptions & { locale: Language }` | - | 见下方配置项 |

`VcInstance` 在模块加载时创建，多个 Vue 应用和同一服务端进程中的调用会共享此单例。它不提供应用级或请求级隔离。

### VcInstance 方法

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| configure | 按顶层键替换配置；省略参数或传入 `locale: undefined` 时保留当前语言 | `options?: VcOptions` | `typeof VcInstance`，可链式调用 |

### VirtualElement

元素的替身：只有一个固定的盒子，可以代替元素给出位置，用作弹窗、预览的 `triggerElement`，如选中文字的位置 `new VirtualElement(range.getBoundingClientRect())`、图表上的一个点；宽高为 0 时就是一个点（如光标），从这一点展开。弹窗、预览不传 `triggerElement` 时，用 `VirtualElement.fromClick()` 取最近一次点击的位置。

| 成员 | 说明 | 类型 |
| --- | --- | --- |
| constructor | 由盒子创建；`element` 可选，弱引用，只用来补充位置以外的信息 | `(rect: RectLike, element?: Element \| null)` |
| getBoundingClientRect | 返回创建时的盒子，之后不变 | `() => RectLike` |
| contextElement | 对应的元素，可能已不在文档里或已被回收 | `Element \| undefined` |
| fromClick | 静态方法：最近一次点击的位置。点击时只记下点中的按钮、链接（文字、图标取整个按钮、链接，否则取元素本身；弱引用）和点下的坐标，不读布局；调用时才量：按钮还在取它此刻的盒子，已被移除或隐藏时取点下的那个点（如请求回来时下拉菜单已收起）；还没有点击、点在页面空白处、键盘点击后按钮已不在时为 `null`。点击记录在模块加载时自动开始 | `() => VirtualElement \| null` |
| fromEvent | 静态方法：由一个鼠标事件量出替身，调用时就量（如右键菜单、自己的点击处理里、`await` 之前）；点中的按钮、链接还在时取它此刻的盒子，否则取点下的那个点，都没有时为 `null` | `(e: MouseEvent) => VirtualElement \| null` |

`RectLike` 为 `{ left, top, width, height }`。

### VcOptions 配置项

`VcOptions` 是可选配置对象，允许以组件名为键传入配置。配置是否生效、局部属性的优先级及回调契约由对应组件决定；`configure()` 本身不校验或补全配置。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| locale | 设置默认文案使用的完整语言对象；使用 `useLocale()` 的组件响应语言切换 | `Language` | `zhCN`、`enUS` 或自定义语言对象 | `zhCN` |
| sanitize | 写入 HTML 前的清洗，返回清洗后的 HTML；组件库内所有按 HTML 渲染的内容都会经过 | `(data: { value: string; instance: object }) => string` | - | `undefined` |
| searchMatch | 搜索关键词的分隔符，见[搜索全局配置](#搜索全局配置) | `{ and?: string \| string[]; or?: string \| string[] }` | - | `undefined`，按 `{ and: ' ', or: [',', '，'] }` |
| searchMode | `searchable` 为 `true` 时搜索框的位置，见[搜索全局配置](#搜索全局配置) | `string` | `inline`、`popover` | `undefined`，按 `'inline'` |
| renderEmpty | 空状态的内容，见[空状态全局配置](#空状态全局配置) | `(data: { name: string; type: string; mobile: boolean; instance: object }) => any` | - | `undefined`，显示内置文案 |

小写开头的键由多个组件共用，大写开头的键（如 `Select`）只配置该组件。`Language` 由 `@deot/vc-locale` 导出。以下列出常用配置，每个代码块都是配置伪代码；其中的路由、资源库、鉴权、导出等业务依赖由应用提供。配置是否即时生效、局部覆盖规则及完整参数见对应组件文档。

### HTML 清洗（sanitize）

组件库里只有 `{ type: 'html', value }` 以及 EditorView / Print 的 `value`、Countdown 的默认展示会按 HTML 写入，字符串和数字永远是文本。`sanitize` 在写入之前统一清洗这些内容，`instance.parent` 是使用它的组件，可据此为富文本放行更多标签。详见 [Customer](../customer/README.md)。

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	sanitize: ({ value, instance }) => {
		const isRichText = instance.parent?.type.name === 'vc-editor-view';
		return clean(value, isRichText ? RICH_TEXT_RULES : STRICT_RULES);
	}
});
```

### Calendar / DatePicker 全局配置

统一设置每周第一天和 DatePicker 的快捷项，组件上的 `firstDayOfWeek`、`shortcuts` 优先，运行时修改会即时生效。两个组件各用一个键；MCalendar 读取 `Calendar`，MDatePicker 没有星期表头和快捷栏，不受影响。详见 [Calendar](../calendar/README.md)、[DatePicker](../date-picker/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| Calendar.firstDayOfWeek | Calendar / MCalendar 的每周第一天，`1` 至 `7` 表示周一至周日 | `undefined`，组件回退为 `7` |
| DatePicker.firstDayOfWeek | DatePicker 日期面板（含范围）的每周第一天 | `undefined`，组件回退为 `7` |
| DatePicker.shortcuts | DatePicker 的快捷项：数组所有 `type` 共用；函数按 `{ type, instance }` 返回 `DatePickerShortcut[]`，返回 `undefined` 不显示。组件传了 `shortcuts`（含 `[]`）时不读取，不合并，见 [DatePicker 快捷项](../date-picker/README.md#快捷项) | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Calendar: {
		firstDayOfWeek: 1
	},
	DatePicker: {
		firstDayOfWeek: 1,
		// 按类型返回快捷项；月份范围只给月份口径
		shortcuts: ({ type }) => {
			if (type !== 'monthrange') return;
			const now = new Date();
			return [
				{ text: '本月', value: () => [now, now] },
				{ text: '今年', value: () => [new Date(now.getFullYear(), 0, 1), now] }
			];
		}
	}
});
```

### 搜索全局配置

Select、TreeSelect、Cascader、AutoComplete 共用一份搜索配置，移动端（MSelect、MTreeSelect、MCascader、MAutoComplete）读同一份；运行时修改即时生效。

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	// 空格也表示任一命中：输入「A B」同时列出 A 和 B
	searchMatch: { or: [' ', ',', '，'] },
	// 写了 searchable 的组件，搜索框都放在弹层顶部
	searchMode: 'popover',
	// 单独配置某个组件，优先于上面共用的
	Cascader: { searchMode: 'inline' }
});
```

| 配置项 | 具体作用 | 优先级（高 → 低） |
| --- | --- | --- |
| searchMatch | 关键词的分隔符：`and` 分开的词都要命中，`or` 分开的组命中任一即可；整个对象替换默认值，不按键合并。规则见 [Select 搜索规则](../select/README.md#搜索规则) | 组件的 `searchMatch` 属性 → `Select.searchMatch` 等组件键 → `searchMatch` → 默认规则 |
| searchMode | `searchable` 为 `true` 时搜索框的位置：`inline` 在输入框内，`popover` 在弹层顶部。用于 Select、TreeSelect、Cascader 桌面端 | `searchable="inline"` / `"popover"` → `Select.searchMode` 等组件键 → `searchMode` → `'inline'` |

- `searchMode` 不会替没有写 `searchable` 的组件开启搜索；移动端的搜索框固定在列表上方，不受影响。
- 组件键：`searchMatch` 支持 `Select`、`TreeSelect`、`Cascader`、`AutoComplete`，`searchMode` 支持前三个；移动端读同名的键。

### 空状态全局配置

统一 Select、TreeSelect、Cascader、Tree、Table 及其移动端没有内容时的显示。组件的 `empty` 插槽、`emptyText` 优先，都没有时才调用。

```jsx
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	renderEmpty: ({ name }) => {
		// 表格的空间大，适合放插图；其余沿用内置文案
		if (name === 'Table') return (<img src="/empty.svg" alt="暂无数据" />);
	}
});
```

需要图标与说明时可以返回 [Result](../result/README.md#用作组件的空状态)（`type="empty"`）。

| 参数 | 说明 | 可选值 |
| --- | --- | --- |
| name | 组件名，不区分两端 | `Select`、`TreeSelect`、`Cascader`、`Tree`、`Table` |
| type | `empty` 为没有数据；`noMatch` 为有搜索词但没有匹配的结果，只出现在 Select、TreeSelect、Cascader | `empty`、`noMatch` |
| mobile | 是否为移动端组件 | `true`、`false` |
| instance | 显示空状态的组件实例；移动端的选择组件为弹层内的视图 | - |

- 返回 `undefined` 时显示内置文案，返回 `null` 时不显示内容；字符串按文本渲染，也可返回 VNode 或 `{ type, value }`。
- 等待远程搜索的结果时不调用，仍显示加载状态。
- 下拉弹层里一行文字高 44px，内容更高时弹层随之变高。Table 的空状态区域高度由 `--vc-table-empty-height` 决定，内容更高时需要调大；该区域不接收指针事件，操作按钮放在表格外。
- RecycleList 使用自己的 `RecycleList.renderEmpty`，见下文。

### 过渡动画全局配置

统一开启 Table、Tree、RecycleList 增删、排序、展开收起时的过渡，组件上的 `animated` 优先，运行时修改从下一次变化起生效；移动端（MTable、MTree、MRecycleList）读同一份。

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Table: { animated: true },
	Tree: { animated: true }
});
```

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| Table.animated | 行的增删、移动与列的换位、显隐，见 [Table 过渡动画](../table/README.md#过渡动画) | `undefined`，组件回退为 `false` |
| Tree.animated | 节点的展开收起、增删、移动，TreeSelect、MTreeSelect 也读这一项，见 [Tree 过渡动画](../tree/README.md#过渡动画) | `undefined`，组件回退为 `false` |
| RecycleList.animated | 直接使用 RecycleList 时行的增删、移动，见 [RecycleList 过渡动画](../recycle-list/README.md#过渡动画) | `undefined`，组件回退为 `false` |

- `RecycleList.animated` 不影响内部用到它的组件：Table、Tree 各看自己的配置，Select、IndexBar 等始终没有过渡。

### Chart 全局配置

替换 Chart 的默认 Provider，组件上的 `provider` 优先。详见 [Chart](../chart/README.md#接入其它图表库)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| provider | 图表库接入：接收容器、尺寸与配置，返回操作句柄 | `undefined`，组件回退为内置的 `echartsProvider` |

```js
import { VcInstance } from '@deot/vc';
// 项目里实现的 Provider，写法见 Chart 的「接入其它图表库」
import { g2Provider } from './g2-provider';

VcInstance.configure({
	Chart: {
		provider: g2Provider
	}
});
```

### Customer 全局配置

在渲染前转换 `{ type, value }` 的内容，用来支持自定义类型。详见 [Customer](../customer/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| formatter | 接收 `{ type, value, instance }`，返回渲染前的内容；只处理 `{ type, value }`，`html` 类型的结果再交给 `sanitize` | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Customer: {
		formatter: ({ type, value }) => (type === 'amount' ? value.toFixed(2) : value)
	}
});
```

### Descriptions 全局配置

注册自定义的值类型，或覆盖内置类型。详见 [Descriptions](../descriptions/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| renderValue | 接收 `{ value, row, index, data, instance }`，类型从 `row.type` 读取；返回 VNode 时使用它，返回 `false` 或空值时使用内置类型。值为空时不调用，显示 `placeholder` | `undefined` |

```js
import { h } from 'vue';
import { VcInstance, Table, TableColumn } from '@deot/vc';

VcInstance.configure({
	Descriptions: {
		renderValue: ({ value, row }) => {
			if (row.type === 'price') return h('span', `¥ ${Number(value).toFixed(2)}`);
			if (row.type === 'table') {
				const { columns, ...rest } = row.options;
				return h(Table, { ...rest, data: value }, () => columns.map(column => h(TableColumn, column)));
			}
		}
	}
});
```

### Image 全局配置

统一转换原图和缩略图地址，例如为相对地址补齐资源服务器前缀。详见 [Image](../image/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| formatter | 接收 `{ value, type, instance }`，`value` 为图片地址，`type` 为 `src` 或 `thumbnail`；返回空值时保留原地址，组件的 `formatter` 优先 | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Image: {
		formatter: ({ value }) => new URL(value, 'https://assets.example.com/').href
	}
});
```

### MListItem 全局配置

接入应用的移动端列表导航。详见 [List](../list/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| to | 接收 `{ value, instance }`，`value` 为当前项的 `to`；返回非 `undefined` 值时终止默认导航，包括 `false` | `undefined` |

```js
import { VcInstance } from '@deot/vc';

// router 为应用的 Vue Router 实例
VcInstance.configure({
	MListItem: {
		to: ({ value }) => {
			if (!value) return;
			router.push(value);
			return false;
		}
	}
});
```

### MNavBar 全局配置

没有监听 `back` 时接管返回。详见 [NavBar](../nav-bar/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| back | 接收 `{ instance }`；返回非 `undefined` 值时视为已接管，否则调用 `window.history.back()` | `undefined` |

```js
import { VcInstance } from '@deot/vc';

// 没有上一页时回到首页
VcInstance.configure({
	MNavBar: {
		back: () => {
			if (window.history.length > 1) return;
			window.location.replace('/');
			return true;
		}
	}
});
```

### MTabBar 全局配置

接入标签栏各项的 `to`。详见 [TabBar](../tab-bar/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| to | 接收 `{ value, instance }`，`value` 为该项的 `to`，`instance` 为被点击的 MTabBarItem；返回非 `undefined` 值时视为已接管，否则函数形式的 `to` 直接调用、带协议的地址用 `window.open` 打开 | `undefined` |

```js
import { VcInstance } from '@deot/vc';

// 站内路径自行跳转，其余交给默认处理
VcInstance.configure({
	MTabBar: {
		to: ({ value }) => {
			if (typeof value !== 'string' || !value.startsWith('/')) return;
			window.location.assign(value);
			return true;
		}
	}
});
```

### Menu、Breadcrumb 全局配置

接入菜单、面包屑各项的 `to`，两者分别配置。详见 [Menu](../menu/README.md)、[Breadcrumb](../breadcrumb/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| Menu.to | 接收 `{ value, item, instance, mobile }`，`value` 为该项的 `to`，`item` 为传入的选项，`mobile` 为是否来自 MMenu；返回值的含义同 MTabBar | `undefined` |
| Breadcrumb.to | 接收 `{ value, item, instance }`，含义同上 | `undefined` |

```js
import { VcInstance } from '@deot/vc';
import { router } from './router';

const to = ({ value }) => {
	if (typeof value === 'function' || /^https?:/.test(value)) return;
	router.push(value);
	return true;
};
VcInstance.configure({ Menu: { to }, Breadcrumb: { to } });
```

### FilePreview 全局配置

FilePreview 与 UploadPicker 共用此配置，Editor 只读取文件类型和名称配置。配置类型可通过 `VcOptions['FilePreview']` 获取。详见 [FilePreview](../file-preview/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| getFileType | 接收 `{ source }`，`source` 为地址或文件名，识别 `image`、`video`、`audio` 或 `file`；返回空值或非法类型时回退内置规则 | `undefined` |
| getFileName | 接收 `{ source }`，从地址推导缺省名称；数据中的显式名称优先，返回空值时回退内置规则 | `undefined` |
| enhancer | 接收 `{ current, data, instance, mobile }`，`mobile` 为是否由移动端入口打开；返回真值或 resolve 真值时接管预览 | `undefined` |
| renderSlide | 接收 `{ type, row, index, active, close, instance, mobile }`，返回 VNode 时替换查看器中的这一页；返回 `false` 或空值时使用内置页 | `undefined` |
| imageOptions | 图片页配置。`fit` 为初始展示：`max-edge` 放大到长边贴齐视口；`actual` 按自然像素，超出视口时同比例缩小。`max`、`min` 为相对初始尺寸的最大、最小倍数 | `{ fit: 'max-edge', max: 10, min: 1 }` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	FilePreview: {
		getFileType: ({ source }) => source.endsWith('.jpg!preview') ? 'image' : undefined,
		getFileName: ({ source }) => decodeURIComponent(source.split('/').pop()).replace(/^\d+_/, ''),
		enhancer: ({ current, data }) => {
			const item = data[current];
			if (item.type !== 'file') return false;
			// 接入业务的文件预览服务
			window.open(`https://viewer.example.com/?src=${encodeURIComponent(item.source)}`);
			return true;
		}
	}
});
```

### Editor 全局配置

设置统一的编辑器库接入、初始化配置和工具栏资源选择方式。详见 [Editor](../editor/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| provider | 编辑器库接入：接收容器、内容与配置，返回操作句柄；组件的 `provider` 优先。写法见 [接入其它编辑器](../editor/README.md#接入其它编辑器) | `undefined`，组件回退为内置的 `quillProvider` |
| options | 工具栏、占位文案与编辑器库的初始化配置（默认为 Quill 的配置），在 Editor 默认配置之后、组件 `options` 之前合并 | `undefined` |
| enhancer | 接收 `{ instance, type, types, mobile }`，`types` 为 `[type]`，`mobile` 为是否为 MEditor；返回真值或 resolve 真值时终止默认工具栏上传；需要组件启用 `enhancer`，缺省回退到 `UploadPicker.enhancer` | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Editor: {
		options: { toolbar: ['bold', 'italic', 'link', 'upload/image', 'undo', 'redo'] },
		enhancer: async ({ instance, type }) => {
			// selectResource 为业务资源库，返回 { source, name } 或空值
			const resource = await selectResource(type);
			if (!resource) return false;
			instance.exposed.add([{ value: resource.source, target: { name: resource.name } }]);
			return true;
		}
	}
});
```

### Portal 全局配置

Portal 的独立 app 不自动继承主应用的插件或 `provide`，可在这里统一安装依赖和配置保活范围。构造或单次调用配置优先于全局配置。详见 [Portal](../portal/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| install | 在独立弹层 app 挂载前调用，接收 `app`，用于安装插件或注入依赖 | `undefined` |
| aliveRules | 在 `alive` 模式下，点击路径中的元素匹配 `className` 或 `id` 正则时不触发外部点击关闭 | 未设置时使用 `{ className: /(vc-portal-alive)/ }` |
| element | 所有弹层的默认挂载点（选择器或元素）：Portal 静态调用、Popover / MDropdown / PortalView 等的 Teleport、Tour、Notice 的容器、MEditor 停靠的工具栏、Watermark 的 fullscreen 都挂到这里；移动端在 JS 里换算 750 稿长度时也在这里测量 `--vc-rem`。组件上显式传的 `to` / `element` 仍然优先 | `'body'` |

```js
import { VcInstance } from '@deot/vc';

// router、store 为主应用已有的路由和状态管理插件
VcInstance.configure({
	Portal: {
		aliveRules: { className: /(vc-portal-alive|vc-modal|vc-drawer)/ },
		install: (app) => {
			app.use(router);
			app.use(store);
			app.provide('appName', 'demo');
		}
	}
});
```

### RecycleList 全局配置

定制各状态的默认内容；对应插槽优先于组件 `render*` 属性，组件属性优先于全局配置。RecycleList 与 MRecycleList 共用这些配置，渲染函数的参数带 `mobile`（MRecycleList 为 `true`）。详见 [RecycleList](../recycle-list/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| renderRefresh | 定制拉动刷新提示，接收 `{ status, type, mobile }` | `undefined` |
| renderPlaceholder | 定制首次加载时的骨架占位内容 | `undefined` |
| renderLoading | 定制列表加载中的内容 | `undefined` |
| renderComplete | 定制加载完成、没有更多数据时的内容 | `undefined` |
| renderEmpty | 定制空列表内容 | `undefined` |
| renderError | 定制请求失败时的内容，另接收 `retry` | `undefined` |
| animated | 增删、排序时是否带过渡，见[过渡动画全局配置](#过渡动画全局配置) | `undefined`，组件回退为 `false` |

```js
import { h } from 'vue';
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	RecycleList: {
		renderRefresh: ({ status }) => h('span', status === 4 ? '正在刷新' : '下拉刷新'),
		renderPlaceholder: () => h('div', '正在准备列表'),
		renderLoading: () => h('span', '正在加载'),
		renderComplete: () => h('span', '已加载全部记录'),
		renderEmpty: () => h('span', '暂无记录')
	}
});
```

### Snapshot 全局配置

替换默认的截图库接入、设置统一的 DOM 采集参数，或接管下载以提供 PDF 等业务导出方式。详见 [Snapshot](../snapshot/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| provider | 截图库接入：加载截图库，返回操作句柄；组件的 `provider` 优先。写法见 [接入其它截图库](../snapshot/README.md#接入其它截图库) | `undefined`，组件回退为内置的 `snapdomProvider` |
| options | 提供 DOM 采集配置，由 Provider 解释，组件 `options` 优先 | `undefined` |
| download | 接收 `{ instance, options }`，组件的 `download` 优先；同步真值、Promise 兑现为真值或 `undefined` 时跳过默认下载，假值继续默认下载 | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Snapshot: {
		options: { fast: false },
		download: async ({ instance, options }) => {
			if (options.format !== 'pdf') return false;
			const snapshot = await instance.exposed.refresh();
			const canvas = await snapshot.toCanvas();
			// exportPdf 为业务项目的 PDF 导出实现
			await exportPdf(canvas, options.filename);
			return true;
		}
	}
});
```

### TableColumn 全局配置

统一设置默认文本行数、注册列类型，`Table` 与 `MTable` 共用，列上的值优先。`configure()` 按顶层键整体替换，几项要一起传。详见 [Table](../table/README.md#自定义列类型)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| line | 设置单元格文本行数，`0` 表示不限行数 | `undefined`，组件回退为不限行数 |
| headerLine | 设置表头文本行数，`0` 表示不限行数 | `undefined`，组件回退为 `1` |
| types | 注册列类型 `{ 类型名: { width, minWidth, align, headerAlign, line, class, formatter, renderCell } }`，列上用 `type` 选择、`options` 传参数；内置类型不能覆盖 | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	TableColumn: {
		line: 1,
		headerLine: 2,
		types: {
			money: {
				align: 'right',
				formatter: ({ value, column }) => (value == null ? '' : `${value.toFixed(column.options?.digits ?? 2)} 元`)
			}
		}
	}
});
```

### Tag 全局配置

注册应用自己的颜色名称，`Tag` 与 `MTag` 共用；与预设同名时覆盖预设，组件的 `color` 优先。详见 [Tag](../tag/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| colors | `{ 名称: CSS 颜色 }`，或 `{ 名称: [背景, 文字, 图标?] }` | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Tag: {
		colors: { vip: '#b8860b', closed: ['#eee', '#999'] }
	}
});
```

### Upload 全局配置

统一处理上传接口、鉴权、响应转换和错误文案，局部对应配置优先。以下回调采用当前对象参数形式。详见 [Upload](../upload/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| onRequest | 请求前接收 `{ requestOptions, instance }`，可同步或异步返回新请求参数；返回空值时使用原参数 | `undefined` |
| onResponse | 接收 `{ request, requestOptions }`，将响应转换成组件使用的结果，例如上传文件的 `source` | `undefined` |
| onMessage | 接收 `{ cause, message }`，返回字符串时覆盖上传失败文案 | `undefined` |
| name | 设置 FormData 的文件字段名，组件非空的 `name` 优先 | 未设置时回退为 `'file'` |
| enhancer | 接收 `{ instance }`，`instance` 为组件内部实例，接管原生文件选择前的操作；跳过选择器的返回值规则见 Upload 文档 | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Upload: {
		name: 'file',
		onRequest: ({ requestOptions }) => ({
			...requestOptions,
			url: requestOptions.url || '/api/files',
			headers: {
				// getAccessToken 为业务鉴权方法
				Authorization: `Bearer ${getAccessToken()}`,
				...requestOptions.headers
			}
		}),
		onResponse: ({ request }) => {
			if (!request) return;
			const result = JSON.parse(request.responseText);
			// 按实际接口字段转换为上传结果
			return { source: result.url };
		},
		onMessage: ({ cause, message }) => cause.message || message
	}
});
```

### UploadPicker 全局配置

接管默认资源选择入口，UploadPicker 与 MUploadPicker 共用；Editor 也将此配置作为资源选择的后备增强器。详见 [UploadPicker](../upload-picker/README.md)。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| enhancer | 接收 `{ instance, type, types }`，`type` 为这次要选的类型（桌面端多种类型一次选择时为空），`types` 为可选类型；同步返回真值时阻止原生选择；需要组件的 `enhancer` 为 `true` | `undefined` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	UploadPicker: {
		enhancer: ({ instance, type }) => {
			// openResourceLibrary 为业务资源库；此回调同步返回 true
			openResourceLibrary(type, (items) => {
				// items 按组件的 keyValue 配置提供 value、label 等字段
				instance.exposed.add(items);
			});
			return true;
		}
	}
});
```

### Theme 全局配置

这里只设置 [Theme 组件族](../theme/README.md) 使用的 JavaScript 映射。组件库的全局主题由 CSS 控制，通过 `--vc-*` CSS 变量及 `data-vc-theme` 切换亮暗主题。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| variables | 供 Theme 组件解析变量名，局部映射中的真值优先；具体用法见 Theme 文档 | `{}` |

```js
import { VcInstance } from '@deot/vc';

VcInstance.configure({
	Theme: {
		variables: { 'brand-text': 'var(--vc-color-primary)' }
	}
});
```

### Tour 全局配置

Tour 的全局配置使用 `VcInstance.configure({ Tour })`，实例使用 `cache: '业务引导-key'` 开启缓存。

| 配置项 | 具体作用 | 默认值 |
| --- | --- | --- |
| cache | 布尔总开关，为 `false` 时禁止所有实例读写缓存 | `true` |
| cacheTypes | 写入缓存的结束类型，可选 `finish`、`skip`、`close` | `['finish', 'skip']` |
| getCache | 接收 `({ cacheKey })`，返回 `boolean` 或 `Promise<boolean>`；未配置时使用页面内存 | `undefined` |
| setCache | 接收 `({ cacheKey, type })`，可返回 `Promise`；未配置时使用页面内存 | `undefined` |
| onOpen | 接收 `({ cacheKey, steps })`，可返回 `Promise`；返回 `false` 阻止打开 | `undefined` |

默认缓存不持久化；缓存失败通过 Tour error 通知。全局打开检查先于实例检查。
更新嵌套配置会整体替换，切换开关可使用 `{ ...VcInstance.options.Tour, cache: false }` 保留回调。
完整用法见 [Tour](../tour/README.md)。

### VcError

`VcError` 是开发诊断对象，不继承原生 `Error`，没有原生错误的 `name`、`stack` 等能力。仅当 `target` 和 `message` 都为真值时，生成 `message`；在 development 环境还会调用 `console.error()`。这不是面向用户的提示组件。

```ts
import { VcError } from '@deot/vc';

const diagnostic = new VcError('example', 'invalid configuration');
// diagnostic.message === '[@deot/vc - example]: invalid configuration'
```

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| new VcError | 创建诊断对象；任一参数为假值时不生成消息 | `target?: string, message?: any` | `VcError`，其 `message` 类型为 `string \| undefined` |

### defineVcPlugin / createVcPlugin

`defineVcPlugin(components)` 基于传入的组件集合返回插件工厂 `createVcPlugin`，自身不引用任何组件，按需引入时只有传入的组件会进入产物。全量入口 `@deot/vc/full` 导出的 `createVcPlugin` 即 `defineVcPlugin(Components)`。插件用于注册组件、应用全局配置，并在主应用上提供 `$vc`；它使用上文同一个 `VcInstance`，不会创建隔离的配置实例。

```ts
import { defineVcPlugin, Button, MButton } from '@deot/vc';

const createVcPlugin = defineVcPlugin({ Button, MButton });
app.use(createVcPlugin());
```

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| defineVcPlugin | 创建插件工厂；键名即注册名 | `components: Record<string, Component>` | `createVcPlugin` |
| createVcPlugin | 创建 Vue 插件；配置在 `app.use()` 安装时应用，组件名转换函数返回空值时保留原名 | `options?: VcOptions, transfromComponentKey?: (name: string) => string`；转换函数缺省为原样返回名称 | `{ install: (app: App) => void }` |
