# @deot/vc

`@deot/vc` 是 Vue 3 组件库的聚合入口，统一导出组件、Hooks、语言包和共享工具。

## 安装

```bash
pnpm add @deot/vc vue lodash-es
```

`vue` 与 `lodash-es` 是必需的 peer 依赖，项目里已有时直接复用项目里的版本；npm 7+ / pnpm 8+ 缺失时会自动安装，Yarn 需手动安装。

以下 peer 依赖为可选，只有用到对应组件时才需要安装，组件运行时按需加载：

| 依赖 | 组件 | 说明 |
| --- | --- | --- |
| `echarts` | Chart | — |
| `quill` | Editor、MEditor | 也可在页面全局提供 `window.quill` |
| `@zumer/snapdom` | Snapshot | 也可在页面全局提供 `window.snapdom` |

## 入口

| 入口 | 说明 | tree-shaking |
| --- | --- | --- |
| `@deot/vc` | 导出组件、Hooks、语言包和共享工具 | 支持 |
| `@deot/vc/full` | 在 `@deot/vc` 的基础上提供注册桌面端与移动端全部组件的 `createVcPlugin()` | 不支持 |
| `@deot/vc/desktop` | 同上，仅注册桌面端组件（如 `Button`） | 不支持 |
| `@deot/vc/mobile` | 同上，仅注册移动端组件（如 `MButton`） | 不支持 |

样式随组件自动引入：只用到 `Button` 时，产物里只有 `Button` 及其依赖组件的样式与全局变量，无需手动引入 CSS。`full` / `desktop` / `mobile` 会引用全部组件，样式也随之接近完整样式。

消费方的打包工具需要支持 JS 中的 CSS import（Vite、webpack 等）。不支持的环境（Node 直接加载、SSR、Jest 等）改用 `@deot/vc-components/legacy` 并手动引入完整样式 `@deot/vc-components/style.css`，详见 [@deot/vc-components](../components/README.md#样式)。

## 按需使用

```ts
import { Button } from '@deot/vc';
```

需要通过插件注册组件时，使用 `defineVcPlugin()` 自行挑选组件，未挑选的组件不会进入产物：

```ts
import { createApp } from 'vue';
import { defineVcPlugin, Button, MButton, zhCN } from '@deot/vc';
import App from './App.vue';

const createVcPlugin = defineVcPlugin({ Button, MButton });

createApp(App)
	.use(createVcPlugin({ locale: zhCN }))
	.mount('#app');
```

## 全量注册

`createVcPlugin()` 会引用入口内的全部组件，因此这些入口不会被 tree-shaking。

```ts
import { createApp } from 'vue';
import { createVcPlugin, zhCN } from '@deot/vc/full'; // 或 '@deot/vc/desktop'、'@deot/vc/mobile'
import App from './App.vue';

createApp(App)
	.use(createVcPlugin({ locale: zhCN }, name => `V${name}`))
	.mount('#app');
```

| 名称 | 说明 | 类型 |
| --- | --- | --- |
| createVcPlugin | 创建注册当前入口全部组件的 Vue 插件；同时调用 `VcInstance.configure(options)` 并挂载 `$vc`，组件名转换函数返回空值时保留原名 | `(options?: VcOptions, transfromComponentKey?: (name: string) => string) => { install: (app: App) => void }` |
| Components | 当前入口注册的组件集合 | `Record<string, Component>` |

### 全局组件的类型提示

全局注册的组件在模板里没有类型，需要在项目的类型文件（如 `src/components.d.ts`）里声明一次，之后属性、事件和插槽的参数都有提示和检查：

```ts
import type { VcGlobalComponents } from '@deot/vc';

declare module 'vue' {
	interface GlobalComponents extends VcGlobalComponents<'V'> {}
}
```

`VcGlobalComponents<Prefix>` 包含桌面端与移动端的全部组件；`Prefix` 与 `createVcPlugin` 的组件名转换一致，没有加前缀时写 `VcGlobalComponents`。需要编辑器的 Vue 扩展或 `vue-tsc`。

需要更细粒度的依赖边界时，可分别使用 `@deot/vc-components`、`@deot/vc-hooks`、`@deot/vc-locale` 和 `@deot/vc-shared`。

## AI 编码助手

`@deot/vc` 随包附带与版本一致的 LLM 文档，索引为 `node_modules/@deot/vc/docs/llms.txt`。在项目的 `AGENTS.md`、`CLAUDE.md` 等规则文件中加入：

```md
本项目使用 @deot/vc（Vue 3 组件库）。编写或修改用到它的代码前，先读 node_modules/@deot/vc/docs/llms.txt，再读其中链接的对应组件文档；属性、事件、插槽和默认值以文档为准，不要按其他组件库的经验推测。
```

在线地址、各工具的规则文件和常见问题见 [AI 编码助手](../../docs/llms.md)。

## 迁移

`createVcPlugin` 与 `Components` 已从主入口移至 `@deot/vc/full`：

```diff
- import { createVcPlugin } from '@deot/vc';
+ import { createVcPlugin } from '@deot/vc/full';
```
