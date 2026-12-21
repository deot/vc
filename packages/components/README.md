# @deot/vc-components

`@deot/vc-components` 提供 `@deot/vc` 的桌面端与移动端组件。移动端组件通常使用 `M` 前缀，并与桌面端组件从同一入口导出。

## 安装

```bash
pnpm add @deot/vc-components @deot/vc-locale vue lodash-es
```

`vue` 与 `lodash-es` 是必需的 peer 依赖，项目里已有时直接复用项目里的版本；npm 7+ / pnpm 8+ 缺失时会自动安装，Yarn 需手动安装。

以下 peer 依赖为可选，只有用到对应组件时才需要安装，组件运行时按需加载：

| 依赖 | 组件 | 说明 |
| --- | --- | --- |
| `echarts` | Chart | — |
| `quill` | Editor、MEditor | 也可在页面全局提供 `window.quill` |
| `@zumer/snapdom` | Snapshot | 也可在页面全局提供 `window.snapdom` |

## 使用

```ts
import { Button, MButton } from '@deot/vc-components';
```

各组件的示例与 API 按使用场景收录在文档站侧栏中。应用项目通常可以直接从聚合包 `@deot/vc` 引入。

也可以从组件子入口引入，`/mobile` 对应移动端组件；与根入口混用时仍是同一份实现：

```ts
import { Button } from '@deot/vc-components/button';
import { MButton } from '@deot/vc-components/button/mobile';
```

## 样式

样式随组件自动引入，无需手动引入 CSS：每个组件在 JS 中 import 自己及依赖组件的样式，全局变量与 reset 随任一组件一起带上，未使用组件的样式不会进入产物。消费方的打包工具需要支持 JS 中的 CSS import（Vite、webpack 等）。

| 入口 | 说明 |
| --- | --- |
| `@deot/vc-components`、`@deot/vc-components/<name>`、`@deot/vc-components/<name>/mobile` | 按需样式 |
| `@deot/vc-components/legacy` | 单文件、不含 CSS import，与改造前的产物一致 |
| `@deot/vc-components/style.css` | 完整样式，配合 `legacy` 使用 |

不支持 JS 中 CSS import 的环境（Node 直接加载、SSR、Jest 等），使用 `legacy` 并手动引入 `style.css`。两套产物不要在同一应用中混用：实例、状态和类型会分成两份；按需入口再引入 `style.css` 也会让样式重复。

## VcInstance

完整的配置契约、运行时示例与 API 请参阅 [全局配置（VcInstance）](./vc/README.md)。

`VcInstance` 用于统一配置语言、主题变量和组件的全局默认行为。`configure()` 可以多次调用，每次只更新传入的顶层配置项。

```ts
import { VcInstance } from '@deot/vc-components';
import { enUS } from '@deot/vc-locale';

VcInstance.configure({
	locale: enUS,
	Theme: {
		variables: {
			brandColor: '#456cf6'
		}
	}
});
```

也可以从聚合包引入：

```ts
import { VcInstance, enUS } from '@deot/vc';
```

组件专属的全局配置使用组件名作为键，例如 `Theme`、`Image`、`Upload` 和 `RecycleList`。局部 props 可以继续覆盖对应组件的全局默认值。

`FilePreview` 的配置由 FilePreview、UploadPicker 与 Editor 共用，用于自定义文件类型识别、文件名推导和接管预览（Editor 不使用 `enhancer`）：

```ts
VcInstance.configure({
	FilePreview: {
		// 返回空值时回退内置规则
		getFileType: ({ source }) => (/\.jpg!/.test(source) ? 'image' : undefined),
		// 数据未提供名称时调用，返回空值时回退内置规则
		getFileName: ({ source }) => decodeURIComponent(source.split('/').pop()).replace(/^\d+_/, ''),
		// 返回真值（或 resolve 真值）表示已接管，不再执行内置预览
		enhancer: ({ current, data, instance }) => {
			const item = data[current];
			if (item.type !== 'file') return false;
			window.open(`https://view.example.com/?src=${encodeURIComponent(item.source)}`);
			return true;
		}
	}
});
```
