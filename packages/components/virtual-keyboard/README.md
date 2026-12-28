## 虚拟键盘（VirtualKeyboard）

页面内的数字键盘，代替系统键盘。只有移动端：`MVirtualKeyboard` 从屏幕底部弹出，`MVirtualKeyboardView` 直接嵌在页面里；`VirtualKeyboard`、`VirtualKeyboardView` 是相同实现的别名。

### 何时使用

- 金额、数量、编号等以数字为主的输入，需要固定的按键与「确定」。
- 支付密码、验证码等需要打乱数字的场景；格子直接用 [MInputCode](../input/README.md#验证码)，放进默认插槽即可。
- 只需要系统自带的数字键盘时，用输入框的 `inputmode` 即可，不需要本组件。

### 配合输入框

把输入框放进默认插槽：聚焦时弹出键盘并且不再弹出系统键盘，按键在光标处输入、删除，也可以替换选中的内容。值仍由输入框自己的 `v-model` 管理，小数位、千分位、`maxlength` 与表单校验都按输入框原有的规则处理。

- 一个键盘可以包住多个输入框，在它们之间切换时键盘不收起；
- 支持 MInput、MInputNumber、MInputCode、MTextarea 与原生 `input`、`textarea`；只读、禁用的输入框不弹出；
- 插槽内的文本输入框都会改用这个键盘，需要系统键盘的不要放进来；
- 输入框会被键盘挡住时，自动滚动到键盘上方。

:::playground
<!--
<config lang="json5">
{
	mobile: true,
	local: false
}
</config>
-->
```vue
<template>
	<div class="m-virtual-keyboard-demo">
		<MVirtualKeyboard :extra-keys="['.']" confirm="right" @ok="handleOk">
			<MInputNumber v-model="amount" :step="0" :precision="2" placeholder="两位小数" />
			<MInput v-model="code" :maxlength="6" placeholder="最多 6 位" />
			<MInputCode v-model="password" class="m-virtual-keyboard-demo__code" type="password" />
		</MVirtualKeyboard>
		<p class="m-virtual-keyboard-demo__result">{{ result }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MInput, MInputCode, MInputNumber, MVirtualKeyboard } from '@deot/vc';

const amount = ref();
const code = ref('');
const password = ref('');
const result = ref('点击输入框');

const handleOk = (value) => {
	result.value = `确定：${value}`;
};
</script>

<style scoped>
.m-virtual-keyboard-demo__code {
	margin: calc(var(--vc-rem) * 32);
}

.m-virtual-keyboard-demo__result {
	padding-inline: calc(var(--vc-rem) * 32);
	font-size: calc(var(--vc-rem) * 28);
	color: var(--vc-color-dark-extralight);
}
</style>
```
:::

### 自绘显示

没有默认插槽时，值用 `v-model`、显示用 `v-model:visible` 控制，由页面自己显示输入的内容。`maxlength` 限制长度；`shuffle` 打乱 0–9，每次打开重新排列。发出的值始终是字符串，保留开头的 0。由点击打开时，被点的元素如果会被键盘挡住，同样自动滚动到键盘上方。

:::playground
<!--
<config lang="json5">
{
	mobile: true,
	local: false
}
</config>
-->
```vue
<template>
	<div class="m-virtual-keyboard-demo">
		<div class="m-virtual-keyboard-demo__cells" @click="visible = true">
			<span v-for="i in 6" :key="i">{{ value[i - 1] ? '●' : '' }}</span>
		</div>
		<MVirtualKeyboard
			v-model="value"
			v-model:visible="visible"
			:maxlength="6"
			shuffle
			title="安全键盘"
			@change="handleChange"
		/>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MVirtualKeyboard } from '@deot/vc';

const value = ref('');
const visible = ref(false);

const handleChange = (v) => {
	if (v.length === 6) visible.value = false;
};
</script>

<style scoped>
.m-virtual-keyboard-demo__cells {
	display: flex;
	gap: calc(var(--vc-rem) * 16);
	padding: calc(var(--vc-rem) * 32);
}

.m-virtual-keyboard-demo__cells span {
	display: flex;
	height: calc(var(--vc-rem) * 96);
	border: 1px solid var(--vc-border-color);
	border-radius: calc(var(--vc-rem) * 16);
	flex: 1;
	align-items: center;
	justify-content: center;
}
</style>
```
:::

### 按键

- 默认：0 的左侧为「收起键盘」，右侧为「删除」；长按「删除」连续删除。
- `extraKeys`：0 两侧的按键。默认取第一个放在左侧，代替「收起键盘」；`confirm` 为 `'right'` 时可以放两个。
- `confirm`：`'top'`（同 `true`）把「确定」放在顶部右侧；`'right'` 放在右侧一列，「删除」移到它的上方。
- `sideKeys`：右侧一列按键，如运算符，最多 4 个；`confirm` 为 `'right'` 时这一列已被占用，不生效。
- `title`、`closable`：顶部的标题与收起按钮。
- `key` 插槽替换任意按键的内容，返回空时显示默认内容。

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
	<div class="m-virtual-keyboard-demo">
		<p>{{ value || '在下面输入' }}</p>
		<MVirtualKeyboardView v-model="value" :extra-keys="['00', '.']" confirm="right" :ok-disabled="!value">
			<template #key="{ type }">
				<span v-if="type === 'ok'">提交</span>
			</template>
		</MVirtualKeyboardView>
		<MVirtualKeyboardView
			v-model="value"
			title="计算"
			confirm="top"
			:extra-keys="[{ value: '.', label: '点' }]"
			:side-keys="['+', '-', '×', '÷']"
		/>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MVirtualKeyboardView } from '@deot/vc';

const value = ref('');
</script>

<style scoped>
.m-virtual-keyboard-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 32);
}

.m-virtual-keyboard-demo p {
	margin: 0;
	padding-inline: calc(var(--vc-rem) * 32);
}
</style>
```
:::

## 收起

以下操作会收起键盘，配合输入框时同时让输入框失焦：

- 点「收起键盘」、顶部的收起按钮或「确定」；
- 点键盘与默认插槽以外的地方；拖动页面不会收起。不需要时设置 `closeOnClickOutside` 为 `false`；
- 输入框失焦，或把 `visible` 设为 `false`。

键盘没有遮罩，不锁定页面滚动。放在 MPopup、MPopover 等弹层里使用时，点键盘不算点弹层外面。

## 尺寸

长度按 750 稿书写并随 `--vc-rem` 缩放；括号内为 375 宽下的 px。

| 部位 | 值 |
| --- | --- |
| 按键高度 / 间距 / 圆角 | 96（48）/ 12（6）/ 16（8） |
| 数字字号 | 48（24） |
| 底部 | 另加安全区 `env(safe-area-inset-bottom)` |

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，组件级覆盖使用 `--vc-virtual-keyboard-<参数>`。键盘弹出时渲染在 `body` 下，局部参数设在 `MVirtualKeyboard` 的 `style` 或 `:root` 上。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| foreground-color | 按键文字与图标 | 随主题 |
| color-light-deeper | 面板底色 | 亮色：`#EBEDEF`；暗色：`#3B4354` |
| background-color-lightest | 按键底色 | 亮色：`#FFFFFF`；暗色：`#252B3A` |
| color-primary | 「确定」 | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-contrast-light | 右侧「确定」的文字 | `#FFFFFF`（亮暗主题相同） |
| color-dark-lighter | 标题与顶部的收起按钮 | 随主题 |

### 局部

| 参数 | 说明 | 默认值 |
| --- | --- | --- |
| background / key-background | 面板 / 按键底色 | 同上 |
| gap | 按键之间与四周的间距 | `remfix(12)` |
| key-height / key-radius | 按键高度 / 圆角 | `remfix(96)` / `remfix(16)` |
| key-font-size / key-icon-size | 数字字号 / 图标大小 | `remfix(48)` |
| ok-font-size | 「确定」的字号 | `remfix(32)` |
| header-height / header-padding | 顶部栏高度 / 两侧按钮的内边距 | `remfix(88)` / `remfix(20)` |
| title-font-size / close-size | 标题字号 / 顶部收起图标大小 | `remfix(30)` / `remfix(44)` |

## API

### 共有属性

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| type | 键盘类型，目前只有数字 | `string` | `number` | `number` |
| modelValue | 值，支持 `v-model`；`MVirtualKeyboard` 有默认插槽时不使用 | `string \| number` | - | `''` |
| maxlength | 最大长度；有默认插槽时以输入框自己的为准 | `number` | - | - |
| extraKeys | 0 两侧的按键，见「按键」 | `Array<string \| VirtualKeyboardKey>` | - | `[]` |
| sideKeys | 右侧一列按键，最多 4 个 | `Array<string \| VirtualKeyboardKey>` | - | `[]` |
| shuffle | 打乱 0–9 | `boolean` | - | `false` |
| confirm | 「确定」的位置，`true` 同 `'top'` | `boolean \| 'top' \| 'right'` | - | `false` |
| okText | 「确定」的文案，默认取语言包 | `string` | - | - |
| okDisabled | 禁用「确定」 | `boolean` | - | `false` |
| title | 顶部标题，也可传渲染函数或 `{ type, value }`，见 [Customer](../customer/README.md) | `string \| number \| Function \| object` | - | - |

### MVirtualKeyboard 属性

除共有属性外：

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| visible | 是否弹出，支持 `v-model:visible`；有默认插槽时，设为 `true` 会聚焦第一个可用的输入框 | `boolean` | - | `false` |
| closable | 顶部左侧显示收起按钮 | `boolean` | - | `false` |
| closeOnClickOutside | 点键盘与默认插槽以外的地方时收起 | `boolean` | - | `true` |
| zIndex | 键盘的层级 | `number` | - | `1000` |

`class`、`style` 等属性加在键盘面板上。

### 事件

| 事件名 | 说明 | 回调参数 |
| --- | --- | --- |
| update:modelValue | 值变化时触发，有默认插槽时不触发 | `(value: string)` |
| change | 同上 | `(value: string)` |
| press | 按下数字、自定义按键或「删除」时触发，「删除」为 `'Backspace'`；已到最大长度时也触发 | `(key: string)` |
| ok | 点「确定」时触发；有默认插槽时，参数为当前输入框显示的文字 | `(value: string)` |
| update:visible | 仅 `MVirtualKeyboard`，弹出、收起时触发 | `(visible: boolean)` |
| visible-change | 仅 `MVirtualKeyboard`，弹出、收起时触发 | `(visible: boolean)` |
| close | 仅 `MVirtualKeyboard`，收起动画结束后触发 | - |

### 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| default | 仅 `MVirtualKeyboard`，使用这个键盘的输入框 | - |
| title | 顶部标题 | - |
| key | 按键的内容 | `{ value, type }`，`type` 为 `default`、`backspace`、`hide`、`ok` |

### VirtualKeyboardKey

| 字段 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| value | 输入的内容，可以是多个字符，如 `'00'` | `string` | - |
| label | 显示的内容，也可传渲染函数或 `{ type, value }` | `string \| number \| Function \| object` | 同 `value` |
| class / style | 加在按键上 | - | - |
