## 图片生成（Snapshot）

将默认插槽中的 DOM 生成图片并支持下载，通过 Provider 接入截图库（内置 snapdom）。

移动端入口导出的 `MSnapshot` 与 `Snapshot` 是同一实现。

### 何时使用

- 需要将卡片、报表等页面内容保存为图片时。默认由内置的 snapdom Provider 采集；也可以通过 `provider` 接入 html2canvas 等其它截图库，见[接入其它截图库](#接入其它截图库)。

### 基础用法

调用 `toDataURL()` 生成 SVG，传入 `'png'` 则生成 PNG；截图库尚未加载完成时会等待。每次调用都会重新采集当前 DOM；`showLoading` 默认开启，生成期间显示提示。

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
	<div class="snapshot-demo">
		<Snapshot ref="target" @ready="handleReady">
			<div class="snapshot-demo__card">
				<strong>条目统计</strong>
				<p class="snapshot-demo__text">已完成 3 项，共 12 条记录。</p>
			</div>
		</Snapshot>
		<div class="snapshot-demo__row">
			<Button :disabled="!isReady || isGenerating" @click="handleSvg">生成 SVG</Button>
			<Button :disabled="!isReady || isGenerating" @click="handlePng">生成 PNG</Button>
		</div>
		<p class="snapshot-demo__result" role="status">{{ status }}</p>
		<img v-if="src" :src="src" alt="条目统计快照" class="snapshot-demo__preview">
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Snapshot } from '@deot/vc';

const target = ref();
const src = ref('');
const isReady = ref(false);
const isGenerating = ref(false);
const status = ref('正在加载截图依赖…');

const handleReady = () => {
	isReady.value = true;
	status.value = '选择格式生成图片。';
};

const generate = async (type) => {
	isGenerating.value = true;
	try {
		src.value = await target.value.toDataURL(type);
		status.value = '已生成 ' + type.toUpperCase() + ' 图片。';
	} catch (error) {
		status.value = '生成失败：' + error.message;
	} finally {
		isGenerating.value = false;
	}
};

const handleSvg = () => generate('svg');
const handlePng = () => generate('png');
</script>

<style scoped>
.snapshot-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.snapshot-demo__card {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 20px;
	color: #243248;
	background: #edf4ff;
	border-radius: 12px;
}

.snapshot-demo__text,
.snapshot-demo__result {
	margin: 0;
}

.snapshot-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.snapshot-demo__preview {
	max-width: 100%;
}
</style>
```
:::

### 下载与自定义处理

通过模板 ref 调用 `download({ format: 'png', filename: 'snapshot' })`，下载完成后兑现，失败时抛给调用方。PDF 等额外格式需要自行实现。

`download` 属性优先于 `VcInstance.options.Snapshot.download`，回调接收 Vue 内部组件实例和下载参数。同步返回真值会跳过默认下载，假值则继续；返回 Promise 时，兑现为 `undefined` 或真值会跳过，假值则继续。回调出错时不再执行默认下载，错误抛给 `download()` 的调用方。

`lazy` 设为 `false` 时挂载后立即采集一次，`ready` 在首次采集完成后触发，模板 ref 上的 `snapshot` 即为这次结果；`options` 为采集配置，由 Provider 解释，例如 snapdom 的 `scale`；`showLoading` 设为 `false` 时不显示生成提示。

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
	<div class="snapshot-demo">
		<Snapshot
			ref="target"
			:lazy="false"
			:show-loading="false"
			:options="{ scale: 2 }"
			:download="handleDownload"
			@ready="handleReady"
		>
			<div class="snapshot-demo__card">
				<strong>条目一</strong>
				<p class="snapshot-demo__text">第 1 行 · 第 2 行 · 第 3 行</p>
			</div>
		</Snapshot>
		<div class="snapshot-demo__row">
			<Button :disabled="!isReady" @click="handleIntercept">拦截下载</Button>
			<Button :disabled="!isReady" @click="handleDefault">下载 PNG</Button>
		</div>
		<p class="snapshot-demo__result" role="status">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Snapshot } from '@deot/vc';

const target = ref();
const isReady = ref(false);
const isIntercept = ref(false);
const status = ref('正在采集…');

const handleReady = () => {
	isReady.value = true;
	status.value = target.value.snapshot
		? '首次采集完成，snapshot 已就绪'
		: '首次采集未完成';
};

const handleDownload = ({ options }) => {
	if (!isIntercept.value) return false;
	status.value = `已拦截下载：${options.filename}.${options.format}`;
	return true;
};

const handleIntercept = () => {
	isIntercept.value = true;
	target.value.download({ format: 'png', filename: 'snapshot' });
};

const handleDefault = () => {
	isIntercept.value = false;
	status.value = '已交给默认下载';
	target.value.download({ format: 'png', filename: 'snapshot' });
};
</script>

<style scoped>
.snapshot-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.snapshot-demo__card {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 20px;
	color: #243248;
	background: #edf4ff;
	border-radius: 12px;
}

.snapshot-demo__text,
.snapshot-demo__result {
	margin: 0;
}

.snapshot-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}
</style>
```
:::

### 接入其它截图库

`provider` 是一个函数：加载截图库，返回操作句柄（见 [Provider 协议](#provider-协议)）。每次采集只需要给出画布，`toDataURL` 与 `download` 由组件基于画布导出。

下面接入 html2canvas：截图库从 CDN 加载，不进依赖。原版 `html2canvas@1.4.1` 遇到 `color()`、`oklch()` 等颜色函数会报错，而 `color-mix()` 的计算结果就是 `color()`，部分组件的样式用到了它，因此使用接口相同的 `html2canvas-pro`。画布没有 SVG，`toDataURL()` 默认生成 PNG，传入 `'svg'` 会抛错。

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
	<div class="snapshot-demo">
		<Snapshot ref="target" :provider="html2canvasProvider" @ready="handleReady">
			<div class="snapshot-demo__card">
				<strong>条目统计</strong>
				<p class="snapshot-demo__text">已完成 3 项，共 12 条记录。</p>
			</div>
		</Snapshot>
		<div class="snapshot-demo__row">
			<Button @click="handleGenerate">生成 PNG</Button>
			<Button @click="handleDownload">下载 PNG</Button>
		</div>
		<p class="snapshot-demo__result" role="status">{{ status }}</p>
		<img v-if="src" :src="src" alt="条目统计快照" class="snapshot-demo__preview">
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Button, Snapshot } from '@deot/vc';

let loader;
const load = () => {
	loader ||= import('https://unpkg.com/html2canvas-pro@2.6.9/dist/html2canvas-pro.esm.js').then(module => module.default);
	return loader;
};

const html2canvasProvider = async () => {
	const html2canvas = await load();
	return {
		dependencies: { html2canvas },
		capture: async ({ el, options }) => {
			const canvas = await html2canvas(el, options);
			return { instance: canvas, toCanvas: async () => canvas };
		}
	};
};

const target = ref();
const src = ref('');
const status = ref('正在加载截图依赖…');

const handleReady = () => {
	status.value = 'html2canvas 已就绪';
};

const handleGenerate = async () => {
	try {
		src.value = await target.value.toDataURL('png');
		status.value = '已生成 PNG 图片。';
	} catch (error) {
		status.value = '生成失败：' + error.message;
	}
};

const handleDownload = async () => {
	try {
		await target.value.download({ format: 'png', filename: 'snapshot' });
		status.value = '已下载';
	} catch (error) {
		status.value = '下载失败：' + error.message;
	}
};
</script>

<style scoped>
.snapshot-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.snapshot-demo__card {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 20px;
	color: #243248;
	background: #edf4ff;
	border-radius: 12px;
}

.snapshot-demo__text,
.snapshot-demo__result {
	margin: 0;
}

.snapshot-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.snapshot-demo__preview {
	max-width: 100%;
}
</style>
```
:::

## API

### 属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| provider | 截图库接入；不传时为 `VcInstance.options.Snapshot.provider`，再缺省为内置的 `snapdomProvider` | `SnapshotProvider` | - | - |
| lazy | 跳过挂载时的首次采集；依赖仍在挂载时加载 | `boolean` | - | `true` |
| showLoading | 调用 `toDataURL`、`download` 时显示生成提示 | `boolean` | - | `true` |
| options | 采集配置，由 Provider 解释，覆盖全局配置 | `object` | - | `{}` |
| download | 自定义下载回调，`options` 为调用 `download()` 时传入的参数 | `(data: { instance: object; options: any }) => any` | - | - |
| tag | 保留属性，当前渲染固定为 `div` | `string` | - | `'div'` |
| crossOrigin | 保留属性，当前未参与采集或图片属性设置 | `string` | `''`、`'anonymous'`、`'use-credentials'` | `'anonymous'` |

采集配置按 `VcInstance.options.Snapshot.options`、组件 `options` 的顺序合并后交给 Provider。`provider` 变化时重新加载截图库，并再次触发 `ready`；引用变化即视为变化，不要在模板里写内联函数。

### 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| ready | 截图库加载完成；`lazy=false` 时还会等待首次采集完成 | `{ instance, dependencies }` | `instance` 为 Vue 内部组件实例，`dependencies` 由 Provider 提供，内置 Provider 为 `{ snapDOM }` |

### 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 需要采集的 DOM 内容 | - |

### 方法

通过模板 ref 访问以下方法；截图库尚未加载完成时会等待，加载失败时抛错，再次调用会重试。

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| refresh | 等待 Vue DOM 更新后重新采集，不显示生成提示 | - | `Promise<SnapshotResult>` |
| toDataURL | 重新采集并生成图片地址；不支持的格式会抛错 | `type?: string`，支持 `'png'`、`'jpg'`、`'jpeg'`、`'webp'`，内置 Provider 还支持 `'svg'`；不传时为截图库的默认格式，内置 Provider 为 `'svg'`，只提供画布的为 `'png'` | `Promise<string>` |
| download | 执行自定义回调或默认下载，完成后兑现 | `options?: any`，如 `{ format, filename, quality }`；`format` 默认 `'png'` | `Promise<any>`，自定义回调的返回值 |

模板 ref 还暴露 `snapshot`，为最近一次采集结果（`SnapshotResult`）；首次采集前为 `undefined`。

`SnapshotResult` 在任何 Provider 下都一致：

| 名称 | 说明 | 类型 |
| --- | --- | --- |
| instance | 截图库的原始结果，内置 Provider 为 snapdom 的快照对象，如 `snapshot.instance.toRaw()` | `any` |
| toCanvas | 导出画布 | `() => Promise<HTMLCanvasElement>` |
| toDataURL | 生成图片地址，不重新采集 | `(type?: string) => Promise<string>` |
| download | 下载图片，不重新采集，不经过自定义下载回调 | `(options?: any) => Promise<any>` |

### Provider 协议

`provider` 的类型为 `() => SnapshotHandle | Promise<SnapshotHandle>`，在组件挂载后调用。返回的句柄：

| 名称 | 说明 | 类型 |
| --- | --- | --- |
| dependencies | 用到的截图库，按名称索引，原样作为 `ready` 的 `dependencies` | `Record<string, any>` |
| capture | 采集一次；`el` 为组件根节点，`options` 为合并后的采集配置 | `(context: { el: HTMLElement; options: object }) => Promise<SnapshotCapture>` |

`SnapshotCapture` 与 `SnapshotResult` 的成员相同，其中 `toDataURL`、`download` 可选：不实现时组件基于 `toCanvas()` 导出 PNG、JPG、WebP。

全局替换默认 Provider：

```js
import { VcInstance } from '@deot/vc';
// 项目里实现的 Provider，写法见「接入其它截图库」
import { html2canvasProvider } from './html2canvas-provider';

VcInstance.configure({
	Snapshot: {
		provider: html2canvasProvider
	}
});
```

### 使用注意

- 内置的 `snapdomProvider` 从 `@deot/vc` 导出：优先使用 `window.snapdom`，否则动态导入 `@zumer/snapdom`，需要应用提供该依赖；采集配置默认带上 `{ fast: false }`。
- 外部图片、字体等资源仍受浏览器跨域策略和截图库能力限制；`crossOrigin` 属性不会自动解决跨域问题。
- 示例卡片采用固定的图片配色；组件自身不提供背景或前景样式。
