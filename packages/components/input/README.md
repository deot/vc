## 输入框（Input）
通过鼠标或键盘输入内容，是最基础的表单域的包装。

移动端入口导出的 `MInput`、`MInputNumber`、`MInputCode`、`MInputSearch`、`MInputTag` 有独立的移动端实现，尺寸按 750 稿随 `--vc-rem` 缩放，见 [移动端](#移动端)。

### 何时使用
- 需要用户输入表单域内容时。
- 提供组合型输入框，带搜索的输入框。
- 需要逐格输入验证码、邀请码、支付密码时。
- 需要自由输入多个值，如关键词、批量编号时。

### 基础用法
使用 `v-model` 实现输入数据的双向绑定；`focusEnd` 让聚焦时光标移到文字末尾。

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
	<div class="input-demo">
		<Input v-model="text" placeholder="请输入内容" />
		<Input v-model="tail" focus-end placeholder="聚焦时光标在末尾" />
		<p class="input-demo__result">当前值：{{ text || '（空）' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Input } from '@deot/vc';

const text = ref('');
const tail = ref('一段已有的文字');
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

### 数字输入框
`InputNumber` 输入时处理数字与小数位数；失焦、回车和步进操作时按 `min`、`max` 校正范围，超出边界时发出 `tip`。`step` 设置步长，`false` 或 `0` 时不显示步进按钮；`precision` 限制小数位数，失焦、回车和步进后按它补齐末尾的 0，`trimZeros` 改为去掉末尾的 0。`output` 设置输出类型，`nullValue` 设置 number 输出时空值的结果，`required` 在失焦或回车时把空值归整为 `min`。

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
	<div class="input-demo">
		<InputNumber v-model="count" :min="1" :max="10" placeholder="1 到 10" @tip="handleTip" />
		<InputNumber v-model="decimal" :step="0.5" :precision="2" placeholder="步长 0.5，两位小数" />
		<InputNumber v-model="text" :step="false" output="string" placeholder="无步进按钮，输出字符串" />
		<InputNumber v-model="nullable" :null-value="null" placeholder="清空后为 null" clearable />
		<InputNumber v-model="fallback" :min="5" required placeholder="必填，空值归整为 5" />
		<p class="input-demo__result">{{ tip }}</p>
		<p class="input-demo__result">
			值：{{ count }} / {{ decimal }} / {{ JSON.stringify(text) }} / {{ String(nullable) }} / {{ fallback }}
		</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { InputNumber } from '@deot/vc';

const count = ref(1);
const decimal = ref(0.5);
const text = ref('');
const nullable = ref(3);
const fallback = ref(6);
const tip = ref('超出范围时在这里提示');

const handleTip = ({ type, message, tag }) => {
	tip.value = `${type}（${tag}）：${message}`;
};
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

### 千分位
`separator` 设置千分位分隔符，边输入边分组，默认 `''` 不分组。分隔符只用于显示：`v-model` 与事件参数中的值不含分隔符，粘贴带分隔符的文字时会自动去掉，在分隔符旁删除时删掉相邻的数字。`plaintext` 同样按分组显示。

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
	<div class="input-demo">
		<InputNumber v-model="amount" separator="," :step="100" />
		<InputNumber v-model="decimal" separator="," :precision="2" :step="false" clearable placeholder="两位小数">
			<template #append>
				<span class="input-demo__addon">元</span>
			</template>
		</InputNumber>
		<InputNumber v-model="amount" separator=" " :step="false" placeholder="以空格分隔" />
		<p class="input-demo__result">
			只读文字：<InputNumber :model-value="amount" separator="," plaintext extra="-" />
		</p>
		<p class="input-demo__result">值：{{ amount }} / {{ decimal }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { InputNumber } from '@deot/vc';

const amount = ref(1234567);
const decimal = ref(9876543.21);
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__addon {
	padding-inline: 8px;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

### 数字输入框的回调
`before` 在步进更新前调用，返回 `false` 或拒绝的 Promise 阻止本次更新；`after` 在失焦、回车或步进停止 500ms 后调用，返回 `false` 时回滚。`plus`、`minus` 覆盖默认的增减逻辑，跳过内部边界判断、`before` 和 `after`。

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
	<div class="input-demo">
		<InputNumber v-model="guarded" :step="2" :max="20" @before="handleBefore" @after="handleAfter" />
		<InputNumber v-model="custom" @plus="handlePlus" @minus="handleMinus" />
		<p class="input-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { InputNumber } from '@deot/vc';

const guarded = ref(2);
const custom = ref(10);
const status = ref('第一个步进超过 10 时被阻止，输入奇数时回滚；第二个每次加减 10');

const handleBefore = (value) => {
	if (value <= 10) return true;
	status.value = `before：${value} 大于 10，已阻止`;
	return false;
};

const handleAfter = (value) => {
	if (value % 2 === 0) {
		status.value = `after：${value} 已确认`;
		return true;
	}
	status.value = `after：${value} 不是偶数，已回滚`;
	return false;
};

const handlePlus = () => {
	custom.value += 10;
};

const handleMinus = () => {
	custom.value = Math.max(0, custom.value - 10);
};
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

### 禁用与可清空
`disabled` 禁用输入框。`clearable` 提供清空图标：有值时才显示（`0` 也算有值），桌面端悬停时显示，移动端聚焦时显示；点击清空时发出 `clear`。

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
	<div class="input-demo">
		<Input model-value="禁用时不能输入" disabled />
		<Input v-model="text" placeholder="请输入内容" clearable @clear="handleClear" />
		<p class="input-demo__result">清空 {{ count }} 次</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Input } from '@deot/vc';

const text = ref('悬停后点击右侧图标清空');
const count = ref(0);

const handleClear = () => {
	count.value++;
};
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

### 密码输入框
通过原生 `type="password"` 隐藏输入内容。组件没有额外的密码显示切换属性。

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
	<div class="input-demo">
		<Input v-model="password" type="password" placeholder="请输入密码" />
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Input } from '@deot/vc';

const password = ref('');
</script>

<style scoped>
.input-demo {
	width: 300px;
	max-width: 100%;
}
</style>
```
:::

### 输入长度限制
`indicator` 显示字数统计，需配合 `maxlength` 使用：`inline` 在框内显示，`inverted` 显示剩余数量，`indicateClass` 设置计数元素的 class。`bytes` 按字节计算长度：可打印 ASCII 按 1 字节，其他字符按 2 字节，每个长度单位为 2 字节。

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
	<div class="input-demo">
		<Input
			v-model="inline"
			:indicator="{ inline: true, inverted: false }"
			:maxlength="10"
			placeholder="框内计数"
		/>
		<Input
			v-model="outside"
			:indicator="{ inline: false, inverted: true }"
			:maxlength="10"
			indicate-class="input-demo__indicator"
			placeholder="框外显示剩余数量"
		/>
		<Input
			v-model="bytes"
			:indicator="{ inline: true, inverted: false }"
			:maxlength="4"
			bytes
			placeholder="最多 8 个字节"
		/>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Input } from '@deot/vc';

const inline = ref('');
const outside = ref('');
const bytes = ref('');
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo :deep(.input-demo__indicator) {
	color: var(--vc-color-primary);
}
</style>
```
:::

### 前缀和后缀
`prepend`、`append` 设置前后缀图标，同名插槽可自定义内容并优先于属性；`afloat` 提升桌面端前后缀的层级。`content` 插槽替换原生输入区域，替换后没有内置的输入交互。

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
	<div class="input-demo">
		<Input v-model="amount" prepend="rmb" placeholder="前缀图标" />
		<Input v-model="keyword" append="search" afloat placeholder="后缀图标" />
		<Input v-model="unit" placeholder="插槽前后缀">
			<template #prepend>
				<span class="input-demo__addon">数量</span>
			</template>
			<template #append>
				<span class="input-demo__addon">件</span>
			</template>
		</Input>
		<Input>
			<template #content>
				<span class="input-demo__content">content 插槽替换输入区域</span>
			</template>
		</Input>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Input } from '@deot/vc';

const amount = ref('');
const keyword = ref('');
const unit = ref('');
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__addon {
	padding-inline: 8px;
}

.input-demo__content {
	padding-inline: 8px;
	line-height: 30px;
}
</style>
```
:::

### 事件与方法
`focus`、`blur`、`enter`、`paste` 及 `keydown`、`keypress`、`keyup` 透出原生交互，`input`、`change` 与 `update:modelValue` 同步触发。通过组件 ref 调用 `focus`、`blur`、`click`。`id` 设置包装元素的 id，`inputId` 设置原生 input 的 id，可与 `<label for>` 关联；`inputStyle` 设置原生 input 的样式。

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
	<div class="input-demo">
		<label class="input-demo__label" for="input-demo-native">点击这段文字也能聚焦输入框</label>
		<Input
			id="input-demo-wrapper"
			ref="inputRef"
			v-model="text"
			input-id="input-demo-native"
			:input-style="{ textAlign: 'center' }"
			placeholder="输入、粘贴或回车"
			@focus="handleFocus"
			@blur="handleBlur"
			@enter="handleEnter"
			@paste="handlePaste"
			@change="handleChange"
			@keydown="handleKey"
			@keypress="handleKey"
			@keyup="handleKey"
		/>
		<div class="input-demo__row">
			<Button size="small" @click="handleCallFocus">focus()</Button>
			<Button size="small" @click="handleCallBlur">blur()</Button>
			<Button size="small" @click="handleCallClick">click()</Button>
		</div>
		<p class="input-demo__result">{{ log }}</p>
		<p class="input-demo__result">按键事件 {{ keyCount }} 次</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Input, Button } from '@deot/vc';

const inputRef = ref();
const text = ref('');
const log = ref('等待操作');
const keyCount = ref(0);

const handleFocus = (event, value) => {
	log.value = `focus：${value || '（空）'}`;
};

const handleBlur = (event, value, focusValue) => {
	log.value = `blur：聚焦时为「${focusValue || ''}」，现在为「${value || ''}」`;
};

const handleEnter = () => {
	log.value = `enter：${text.value}`;
};

const handlePaste = (event, content) => {
	log.value = `paste：${content}`;
};

const handleChange = (value) => {
	log.value = `change：${value}`;
};

const handleKey = () => {
	keyCount.value++;
};

const handleCallFocus = () => {
	inputRef.value.focus();
};

const handleCallBlur = () => {
	inputRef.value.blur();
};

const handleCallClick = () => {
	inputRef.value.click();
};
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__label {
	cursor: pointer;
}

.input-demo__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

### 受控与原生渲染
默认为半受控：输入的内容立即显示，`modelValue` 变化后再跟随（没有传 `modelValue` 时即非受控）；父组件没有接受这次输入时，显示的内容会与 `modelValue` 不一致。需要过滤、改写或拒绝输入时设置 `controlled`：输入只触发事件，始终显示 `modelValue`，必须写回。下例在 `input` 中把输入转为大写后写回。`styleless` 直接渲染原生 input，不渲染包装、清空图标、计数或插槽，`class`、`style` 作用于原生 input。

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
	<div class="input-demo">
		<Input
			:model-value="upper"
			controlled
			placeholder="输入的字母转为大写"
			@input="handleInput"
		/>
		<Input v-model="raw" styleless class="input-demo__native" placeholder="原生 input" />
		<p class="input-demo__result">受控：{{ upper || '（空）' }}；原生：{{ raw || '（空）' }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { Input } from '@deot/vc';

const upper = ref('');
const raw = ref('');

const handleInput = (value) => {
	upper.value = String(value).toUpperCase();
};
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__native {
	padding: 4px 8px;
	border: 1px dashed var(--vc-border-color);
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

### 只读文字
`plaintext` 时只显示 `v-model` 的值，不渲染输入框：输出一个没有样式的 `<span class="vc-input-plaintext">`（移动端为 `vcm-input-plaintext`），不能交互，`class`、`style` 等 attribute 落在它上面。与 `styleless`（直接渲染原生 input，仍可输入）不同。

- `prepend` / `append` 插槽的内容放在文字前后（如单位），`prepend` / `append` 属性是图标名，不渲染。
- 没有值时只显示 `extra`（不带前后缀），未传时为空。
- `InputNumber` / `MInputNumber` 同样支持：显示内容与输入框一致（按 `precision` 补零，设置了 `trimZeros` 时去掉末尾的 0，设置了 `separator` 时按千分位分组），不带步进按钮。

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
	<dl class="input-demo">
		<dt>文字</dt>
		<dd><Input model-value="一段文字" plaintext /></dd>
		<dt>金额</dt>
		<dd>
			<InputNumber :model-value="100" plaintext>
				<template #append>元</template>
			</InputNumber>
		</dd>
		<dt>空值</dt>
		<dd><Input extra="-" plaintext /></dd>
	</dl>
</template>

<script setup>
import { Input, InputNumber } from '@deot/vc';
</script>

<style scoped>
.input-demo {
	display: grid;
	grid-template-columns: auto 1fr;
	gap: 16px;
	margin: 0;
}

.input-demo dd {
	margin: 0;
}
</style>
```
:::

### 验证码
`InputCode` 一格一个字符，用于验证码、邀请码、支付密码。默认 6 格、只收数字；填满时发出 `complete`。

- 只有一个原生输入框，透明地盖在格子上：短信验证码自动填充、整段粘贴、读屏都可用，可放进 [虚拟键盘](../virtual-keyboard/README.md)；
- 点击空格子时停在第一个空格子；点击已填的格子选中该位，再输入即替换，没填满时随后回到第一个空格子；`←` `→` `Home` `End` 逐格移动；
- 只能从末尾往前删，中间的格子只能替换，后面的字符不会错位；全选后可以一次清空；
- 粘贴从当前格开始填入，先按 `pattern` 过滤再截断，`123-456` 得到 `123456`，当前格之后的旧内容不保留。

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
	<div class="input-demo">
		<InputCode v-model="code" :error="error" @change="error = false" @complete="handleComplete" />
		<InputCode v-model="code" theme="fill" size="large" placeholder="0" />
		<InputCode v-model="password" type="password">
			<template #separator="{ index }">
				<span v-if="index === 2">-</span>
			</template>
		</InputCode>
		<InputCode v-model="invite" :maxlength="4" :pattern="pattern" />
		<InputCode model-value="123" disabled />
		<p class="input-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { InputCode } from '@deot/vc';

const code = ref('');
const password = ref('');
const invite = ref('');
const error = ref(false);
const status = ref('正确的验证码是 123456；第四个首位为字母，其余为数字');

const pattern = ({ value, index }) => (index ? /\d/ : /[a-z]/i).test(value);

const handleComplete = (value) => {
	error.value = value !== '123456';
	status.value = error.value ? '验证码错误' : '验证通过';
};
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 16px;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

`error` 由关到开时整组轻抖一次，保持为 `true` 不会再抖；接口再次返回错误前先改回 `false`，如上例在 `change` 里重置。

### 标签输入
`InputTag` 把输入的文字变成一个个标签，用于关键词、批量编号、邮箱等没有固定选项的多个值；从已有数据中选择时用 [Select](../select/README.md) 的多选。

- 回车、输入 `splitter` 中的字符（默认中英文逗号）或失焦时添加；`addOnBlur` 为 `false` 时，失焦会清空未提交的文字；
- 粘贴的文字按 `splitter` 和换行拆开，一次添加多个，可直接粘贴表格中的一列；
- 自动去掉首尾空格，空的和重复的不添加；输入框为空时，退格删除最后一个标签；
- `beforeAdd` 在添加前校验或改写：返回 `false` 或 Promise 拒绝时不添加，返回字符串时用它代替。单个输入没通过时文字留在输入框，便于修改；粘贴多个时丢弃没通过的；
- `max` 限制标签个数，`0` 为不限。选满后不能再输入，仍可删除；
- 标签默认自动换行；设置 `maxTagLines` 或 `maxTags` 后，放不下的折叠为 `+N`，悬停查看。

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
	<div class="input-demo">
		<InputTag v-model="tags" clearable placeholder="输入后按回车，可粘贴多行" />
		<InputTag v-model="codes" :before-add="handleBeforeAdd" placeholder="只接受数字，不足 4 位时补 0" />
		<InputTag v-model="text" :max="3" placeholder="最多 3 个" />
		<InputTag v-model="many" :max-tag-lines="1" :tag-options="{ color: 'auto' }" />
		<InputTag :model-value="tags" disabled />
		<p class="input-demo__result">{{ tags }} / {{ codes }} / "{{ text }}"</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { InputTag } from '@deot/vc';

// 传入数组时更新为数组，传入字符串时更新为字符串
const tags = ref(['标签一', '标签二']);
const codes = ref([]);
const text = ref('a,b');
const many = ref(Array.from({ length: 20 }, (_, i) => `标签 ${i + 1}`));

const handleBeforeAdd = ({ value }) => /^\d+$/.test(value) && value.padStart(4, '0');
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

`beforeAdd` 返回 Promise 时，等待期间可以继续输入，之后添加的按顺序排队。

### 标签拖拽排序
设置 `draggable` 后，按住标签拖动可以调整顺序（触摸设备需长按约 300ms），竖线标出落点；按 Esc 取消。有折叠时只在显示的标签之间移动。排序只触发 `update:modelValue` 与 `change`。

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
	<div class="input-demo">
		<InputTag v-model="tags" draggable />
		<p class="input-demo__result">{{ tags }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { InputTag } from '@deot/vc';

const tags = ref(['标签一', '标签二', '一个比较长的标签', '标签四']);
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

### 搜索框
`InputSearch` 在后缀显示搜索区域，回车或点击搜索区域时发出 `enter`。`enterText` 为 `true` 时显示搜索图标，为字符串时显示文字，为 `false` 时不显示内容；`append` 插槽替换搜索区域。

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
	<div class="input-demo">
		<InputSearch v-model="keyword" placeholder="请输入关键词" @enter="handleEnter" />
		<InputSearch v-model="keyword" enter-text="搜索" placeholder="文字按钮" @enter="handleEnter" />
		<InputSearch v-model="keyword" placeholder="自定义搜索区域">
			<template #append>
				<Button type="primary" @click="handleEnter">查询</Button>
			</template>
		</InputSearch>
		<p class="input-demo__result">{{ status }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { InputSearch, Button } from '@deot/vc';

const keyword = ref('');
const status = ref('回车或点击搜索');

const handleEnter = () => {
	status.value = `搜索：${keyword.value || '（空）'}`;
};
</script>

<style scoped>
.input-demo {
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 300px;
	max-width: 100%;
}

.input-demo__result {
	margin: 0;
}
</style>
```
:::

## 移动端

`MInput`、`MInputNumber`、`MInputSearch` 沿用桌面端的通用属性、事件和方法，根节点为 `.vcm-input`、`.vcm-input-number`、`.vcm-input-search`。`MInput` 另有 `right`（文字右对齐），`MInputNumber` 在两侧显示步进按钮并支持 `theme`、`shape`，`MInputSearch` 聚焦时显示取消操作（`cancelText`、`cancel` 事件），并支持 `theme`、`shape`；`MInputCode`、`MInputTag` 的属性与桌面端相同，`MInputTag` 没有折叠用的 `maxTags`、`maxTagLines`。尺寸按 750 稿设计，写为 `calc(var(--vc-rem) * n)`，随 `--vc-rem` 缩放；底栏切换 `rem` 可查看不同屏宽下的效果。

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
	<div class="m-input-demo">
		<div class="m-input-demo__group">
			<MInput v-model="text" clearable placeholder="请输入内容" />
			<MInput v-model="keyword" prepend="search" clearable placeholder="前置图标" />
			<MInput v-model="code" :maxlength="6" placeholder="请输入编号">
				<template #append>
					<MButton size="small" type="primary">获取</MButton>
				</template>
			</MInput>
			<MInput v-model="amount" right placeholder="右对齐" />
			<MInput model-value="不可编辑的内容" disabled />
			<MInputTag v-model="tags" draggable clearable placeholder="输入后按完成" />
		</div>
		<MList>
			<MListItem label="默认步进器" :arrow="false">
				<template #extra>
					<MInputNumber v-model="counts[0]" :max="5" @tip="handleTip" />
				</template>
			</MListItem>
			<MListItem label="允许负数" :arrow="false">
				<template #extra>
					<MInputNumber v-model="counts[1]" :min="-5" :max="5" />
				</template>
			</MListItem>
			<MListItem
				v-for="item in styles"
				:key="item.label"
				:label="item.label"
				:arrow="false"
			>
				<template #extra>
					<MInputNumber v-model="item.value" :theme="item.theme" :shape="item.shape" :max="10" />
				</template>
			</MListItem>
		</MList>
		<MInputNumber v-model="counts[2]" :step="false" clearable placeholder="无步进按钮时与 MInput 一致" />
		<div class="m-input-demo__group">
			<MInputSearch v-model="search" clearable placeholder="搜索" @enter="handleEnter" @cancel="handleCancel" />
			<MInputSearch v-model="search" theme="inverted" cancel-text="关闭" placeholder="inverted" />
			<MInputSearch v-model="search" shape="square" placeholder="square" />
		</div>
		<div class="m-input-demo__codes">
			<MInputCode v-model="verification" />
			<MInputCode v-model="verification" theme="fill" size="large" type="password" />
		</div>
		<p class="m-input-demo__result">{{ log }}</p>
	</div>
</template>

<script setup>
import { ref } from 'vue';
import { MInput, MInputCode, MInputNumber, MInputSearch, MInputTag, MButton, MList, MListItem } from '@deot/vc';

const text = ref('一段输入内容');
const keyword = ref('');
const code = ref('');
const amount = ref('');
const tags = ref(['标签一', '标签二']);
const counts = ref([1, 0, undefined]);
const search = ref('');
const verification = ref('');
const styles = ref([
	{ label: 'fill + circle', theme: 'fill', shape: 'circle', value: 2 },
	{ label: 'border + square', theme: 'border', shape: 'square', value: 3 },
	{ label: 'border + circle', theme: 'border', shape: 'circle', value: 10 }
]);
const log = ref('回车、取消或超出范围时在这里显示');

const handleTip = ({ message }) => {
	log.value = `tip：${message}`;
};

const handleEnter = () => {
	log.value = `搜索：${search.value || '（空）'}`;
};

const handleCancel = () => {
	log.value = '已取消搜索';
};
</script>

<style scoped>
.m-input-demo {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 32);
	background: var(--vc-background-color-light);
}

.m-input-demo__group {
	display: flex;
	flex-direction: column;
	gap: 1px;
}

.m-input-demo__codes {
	display: flex;
	flex-direction: column;
	gap: calc(var(--vc-rem) * 32);
	padding: calc(var(--vc-rem) * 32);
	background: var(--vc-background-color-lightest);
}

.m-input-demo__result {
	margin: 0;
	padding-inline: calc(var(--vc-rem) * 32);
	font-size: calc(var(--vc-rem) * 28);
	color: var(--vc-color-dark-extralight);
}
</style>
```
:::

`MInput` 单独使用时为一整行，尺寸如下（括号内为 375 宽下的 px）：

| 项 | 值 |
| --- | --- |
| 行 | 高 108（54），左右内边距 32（16） |
| 文字 | 字号 32（16），行高 44（22），上下内边距 24（12）；光标为主色 |
| 前置 / 后置图标 | 36（18）；前置与文字间距 24（12），后置与文字间距 32（16） |
| 清空图标 | 36（18），与文字间距 32（16）；聚焦且有值时显示 |

- 清空图标阻止 `touchstart` 的默认行为：点击时输入框不失焦、键盘不收起；`mousedown` 同样可以清空，便于在桌面浏览器中调试。
- 禁用时设置 `-webkit-text-fill-color`，iOS 上禁用文字的颜色与 `color-dark-extralight` 一致。
- 在 `MForm` 中去掉行高与左右内边距，与标签、其他控件对齐；`MInputNumber`、`MInputSearch` 使用各自的尺寸。

`MInputNumber` 有步进按钮时为紧凑的步进器（根节点带 `is-stepper`）；`step` 为 `0`、`false`、`null` 时没有步进按钮，样式与 `MInput` 一致（整行、白底、左对齐，在 `MForm` 中同 `MInput`），与桌面端 `InputNumber` 无步进按钮时即 `Input` 的样式一致。步进器（375 宽下）：按钮 28 × 28，输入区 40 × 28、与按钮间隔 1，字号 14；按钮与输入区为浅灰底（`background-color`），加减号与文字同色，到达边界时变浅，按下时为主色浅底。不允许负数（`min >= 0`）时设置 `inputmode`，弹出数字键盘，`precision` 大于 0 时带小数点；允许负数时保持文本键盘（iOS 的数字键盘没有负号）。可通过 attrs 传入 `inputmode` 覆盖。

`MInputSearch`（375 宽下）：栏高 68、内边距 16、白底；输入框高 36、左右内边距 14、浅灰底、胶囊圆角，字号 14；搜索图标 16，与文字间距 9。清空图标在有值时显示，不要求聚焦；取消按钮为主色、字号 15，与输入框间距 16，按下即取消并让输入框失焦（阻止 `touchstart` 的默认行为，`mousedown` 同样可用）。

`MInputCode` 的尺寸（括号内为 375 宽下的 px），圆角、间距都是 16（8）：

| size | 格子 | 字号 |
| --- | --- | --- |
| small | 72（36） | 36（18） |
| medium | 88（44） | 44（22） |
| large | 96（48） | 48（24） |

`MInputTag`（375 宽下）：单行高 54，与 `MInput` 一致，标签高 24、字号 14，标签之间、两行之间间隔 8；只换行，不折叠。没有聚焦时点关闭图标只删除标签，不弹出键盘；聚焦时点关闭图标，键盘不收起。在 `MForm` 中去掉内边距，与其他控件对齐。

## 主题与局部覆盖

全局参数通过 `--vc-<参数>` 配置，单个组件通过 `--vc-input-<参数>` 覆盖。同一参数可能作用于多个状态；多命名空间时在使用位置中标明。

同时覆盖 Input、InputNumber、InputCode、InputSearch、InputTag 的桌面和移动端样式；内嵌组件沿用各自主题入口。

### 全局

| 参数 | 使用位置 | 值 |
| --- | --- | --- |
| color-dark-light | 输入文字 | 亮色：`#080F20`；暗色：`#E8E8E8` |
| color-dark-extralight | 占位文字、数字按钮及附加图标 | 亮色：`#909399`；暗色：`#B9B9B9` |
| color-disabled | 禁用输入区、附加区及数字按钮背景 | 亮色：`#EBEEF5`；暗色：`#2D3444` |
| color-error | 错误边框 | `#F53F3F` |
| color-light-deep | InputCode `theme="fill"` 的格子背景 | 亮色：`#F3F4F6`；暗色：`#2D3444` |
| color-light-extradeep | 桌面端搜索区域文字、移动端步进按钮禁用文字 | 亮色：`#B9B9B9`；暗色：`#737D8C` |
| color-neutral-light | 移动端步进器 `theme="border"` 的边框 | 亮色：`#EDEFF1`；暗色：`#3B4354` |
| color-primary | 聚焦及悬停边框；InputTag 拖拽的插入线；移动端光标及搜索取消文字 | 亮色：`#456CF6`；暗色：`#6D8CFF` |
| color-primary-light | 数字按钮悬停图标 | `#4A96FF` |
| color-primary-lighter | 焦点阴影及移动端步进按钮激活背景 | `rgba(45, 140, 240, 0.2)` |
| background-color | 移动端数字输入区及按钮背景、搜索输入框背景 | 亮色：`#F5F6FA`；暗色：`#252B3A` |
| background-color-lightest | 输入区、附加区及桌面端数字按钮背景；InputTag 拖拽中跟随标签的底色 | 亮色：`#FFFFFF`；暗色：`#252B3A` |
| border-color | 桌面端输入边框及数字按钮的纵向、横向分隔线 | 亮色：`#D5D9E1`；暗色：`#4C566B` |
| foreground-color | 附加区文字及移动端附加图标 | 亮色：`#080F20`；暗色：`#F8F8F8` |
| box-shadow-floating | InputTag 拖拽中跟随标签的阴影 | 亮色：`0 4px 12px rgb(0 0 0 / 12%)`；暗色：`0 4px 12px rgb(0 0 0 / 32%)` |

### 局部

`InputCode` 的尺寸通过 `--vc-input-code-<参数>` 覆盖，其余组件没有额外的局部参数。

| 参数 | 说明 | 默认值（桌面端） |
| --- | --- | --- |
| gap | 格子间距 | `8px` |
| radius | 格子圆角 | `8px` |
| caret-width | 光标宽度，高度同字号 | `2px` |
| small-size / medium-size / large-size | 格子边长；容器过窄时只变窄 | `28px` / `32px` / `40px` |
| small-font-size / medium-font-size / large-font-size | 字号 | `14px` / `16px` / `20px` |

## API

### Input 属性

以下通用属性也由 `MInput`、`InputNumber`、`MInputNumber`、`InputSearch`、`MInputSearch` 接收，变体差异见对应章节；`InputCode`、`InputTag` 的属性单独列出。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue | 绑定值；数组主要供组合组件保存临时值，普通输入输出字符串 | `string \| number \| any[]` | - | `undefined` |
| disabled | 禁用原生输入框 | `boolean` | - | `false` |
| maxlength | 最大输入长度 | `number` | - | - |
| focusEnd | 聚焦时光标移至末尾，需原生类型支持文本选择 | `boolean` | - | `false` |
| clearable | 非空且未禁用时提供清空图标 | `boolean` | - | `false` |
| prepend | 前缀图标名称 | `string` | - | - |
| append | 后缀图标名称 | `string` | - | - |
| afloat | 提升桌面端前后缀层级 | `boolean` | - | `false` |
| id | 包装元素 id | `string` | - | - |
| inputId | 原生 input 的 id | `string` | - | - |
| inputStyle | 原生 input 样式 | `StyleValue` | - | - |
| allowDispatch | 向所在 FormItem 通知值变化和失焦 | `boolean` | - | `true` |
| bytes | 调整 maxlength：可打印 ASCII 按 1 字节，其他 UTF-16 码元按 2 字节，每个长度单位为 2 字节 | `boolean` | - | `false` |
| styleless | 直接渲染原生 input，不渲染包装、清空图标、计数或插槽 | `boolean` | - | `false` |
| plaintext | 只显示值的文字（带上 prepend / append 插槽的内容），不渲染输入框，没有样式、不能交互；见[只读文字](#只读文字)。InputSearch 不支持 | `boolean` | - | `false` |
| extra | `plaintext` 没有值时显示的文字 | `string` | - | `''` |
| controlled | 为 true 时受控：始终显示 modelValue，输入只触发事件，写回后才改变；为 false 时半受控：先显示输入的内容，modelValue 变化后再跟随（没有传 modelValue 时即非受控） | `boolean` | - | `false` |
| indicator | 桌面端计数；inline 控制框内显示，inverted 显示剩余数量；需 maxlength，数组不计数 | `boolean \| { inline: boolean; inverted: boolean }` | - | `false` |
| indicateClass | 桌面端计数元素 class | `string` | - | - |

`append` 插槽或图标优先于框内计数。`type`、`placeholder`、`readonly`、`name`、`autofocus`、`autocomplete`、`spellcheck` 等 attrs 传入原生 input。`type` 默认为 `text`，其余未由组件设置默认值。`class`、`style` 默认作用于包装元素，styleless 时作用于原生 input。

### Input 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue | 同步绑定值 | `(value, event)` | 输入值及触发事件 |
| input | 输入值更新 | `(value, event)` | 一般为字符串；清空时为 `''` |
| change | 与 input 同步触发，并非原生失焦 change | `(value, event)` | 输入值及触发事件 |
| focus | 聚焦 | `(event, value)` | FocusEvent、当前值 |
| blur | 失焦 | `(event, value, focusValue)` | FocusEvent、原生输入值、聚焦时的值 |
| clear | 清空 | `(event)` | 合成对象 `{ target: { value: '' } }` |
| paste | 粘贴 | `(event, text)` | ClipboardEvent、剪贴板文本 |
| keydown / keypress / keyup | 键盘事件 | `(event)` | KeyboardEvent |
| enter | keyup 时检测到回车 | `(event)` | KeyboardEvent |

### Input 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| prepend | 前缀，优先于同名图标属性 | - |
| append | 后缀，优先于同名图标属性 | - |
| content | 替换原生输入区域，替换后没有内置原生输入交互 | - |

### Input 方法

以下方法也适用于全部变体，通过组件 ref 调用。

| 方法名 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| focus | 聚焦原生输入框 | `(options?: FocusOptions)` | `void` |
| blur | 使原生输入框失焦 | - | `void` |
| click | 触发原生点击并聚焦 | - | `void` |

### MInput 属性

沿用 Input 通用属性、事件、插槽和方法，不提供 indicator、indicateClass；afloat 不改变移动端样式。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| right | 文字右对齐（只改对齐，不改颜色） | `boolean` | - | `false` |

### InputNumber / MInputNumber 属性

沿用通用属性。`controlled` 时输入过程中仍显示输入的内容，失焦、回车后才显示 modelValue。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| min | 最小值 | `number \| string` | - | `0` |
| max | 最大值；未设置时为 `Number.MAX_SAFE_INTEGER`，`output="string"` 时不限制 | `number \| string` | - | - |
| step | 步长；0 或 false 隐藏按钮，true 按 1 计算 | `number \| string \| boolean` | - | `1` |
| required | 失焦或回车归整空值时使用 min | `boolean` | - | `false` |
| precision | 小数位数：输入时超出的位数直接截断，不四舍五入；不足时补 0。为 `0` 时忽略输入的小数点，粘贴的小数部分整个丢弃 | `number` | - | `0` |
| trimZeros | 去掉小数末尾的 0，如 `10.90` 为 `10.9`、`10.00` 为 `10`；默认按 `precision` 补零 | `boolean` | - | `false` |
| separator | 千分位分隔符，空字符串不分组；只能是一个字符，不能是小数点、负号或数字 | `string` | - | `''` |
| output | 输入、步进和归整时转换输出 | `string \| Function` | `'number'`、`'string'`、函数 | `'number'` |
| nullValue | number 输出模式下空值或无效值的结果 | `number \| string \| object` | - | `undefined` |

`MInputNumber` 另有以下属性，只在有步进按钮时生效（没有步进按钮时与 `MInput` 一致）：

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| theme | 填充方案：`fill` 按钮与输入区为浅灰底；`border` 透明底加 1px 边框（方角时整体外框、输入区两侧分隔线，圆形时每个按钮各自描边） | `string` | `'fill'`、`'border'` | `'fill'` |
| shape | 步进按钮的形状：`square` 方角；`circle` 圆形按钮、输入区透明 | `string` | `'square'`、`'circle'` | `'square'` |

`output="string"` 的空值结果为 `''`。`modelValue` 为 `null` 且没有编辑时，失焦或回车保持 `null`（`required` 时归整为 `min`）。自定义 `output(value)` 接收字符串或数字（步进结果超出数字精度时为字符串），返回值作为输出。初始值不会自动归整，范围校正在失焦、回车和步进时执行。

步进按十进制精确计算，`0.1` 加 `0.2` 得到 `0.3`；很小或很大的数字不显示为指数形式。数字本身只能准确表示约 15 位有效数字，更长的数值使用 `output="string"`，并以字符串传入 `modelValue`：输入、失焦、步进与边界比较都不转为数字，不丢失精度；`min`、`max`、`step` 本身超出数字精度时同样传字符串。

末尾的 0 在失焦、回车、步进时处理，输入过程中不改动文字：

| `precision` 为 2 时输入 | `output` | 默认 | `trimZeros` |
| --- | --- | --- | --- |
| `10.9` | `'number'` | 值 `10.9`，显示 `10.90` | 值 `10.9`，显示 `10.9` |
| `10.90` | `'string'` | 值 `'10.90'`，显示 `10.90` | 值 `'10.9'`，显示 `10.9` |
| `10` | `'string'` | 值 `'10.00'`，显示 `10.00` | 值 `'10'`，显示 `10` |

- 没有编辑时只影响显示，聚焦再失焦不触发更新。
- 传入的值小数位数超过 `precision` 时完整显示，不截断。
- 自定义 `output` 收到的值不处理末尾的 0。

设置 `separator` 或 `precision` 后，`maxlength` 仍只限制数字本身，分隔符和小数末尾的 0 不占长度；`indicator` 按显示的文字计数（含分隔符），上限随之增加。原生 input 的值是分组后的文字，直接提交原生表单时需自行处理。需要文本类型的 input，`type="number"` 不能显示分隔符。分组会改写输入框的文字，改写后浏览器自带的撤销（⌘Z / Ctrl+Z）不起作用。

### InputNumber / MInputNumber 事件

沿用输入事件和方法，其中 input、change、update:modelValue 的值为转换后的结果；步进更新的 event 可为 `{}`。focus 只传事件，blur 为 `(event, value, focusValue)`；失焦、回车事件受 after 结果影响。

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| tip | 超出边界或无法继续步进 | `({ type, message, value?, tag })` | type 为 `'max' \| 'min'`；message 为本地化提示；value 为校正前的值（已到边界的按钮操作不传）；tag 为 `'input' \| 'button'` |
| before | 步进更新前回调，对应 onBefore | `(value)` | 接收转换后的值，可返回 Promise；返回 false 或 Promise 拒绝时阻止本次更新 |
| after | 失焦、回车或步进停止 500ms 后回调，对应 onAfter | `(value)` | 失焦/回车接收归整结果，步进接收最后一次校正并转换后的值；返回 false 或 Promise 拒绝时回滚 |
| plus / minus | 覆盖默认增减逻辑，对应 onPlus / onMinus | `()` | 直接执行调用方逻辑，跳过内部边界判断、before 和 after |

before、after、plus、minus 是读取 attrs 后调用的回调，不是普通通知事件。桌面端到达边界的按钮由 CSS 禁止指针事件，移动端由处理函数发出 tip。

### InputNumber / MInputNumber 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| prepend | 桌面端前缀；移动端在 step 有效时替换减按钮 | - |
| append | 桌面端替换步进区域；移动端在 step 有效时替换加按钮 | - |

两个组件不转发 content 插槽。移动端 step 为 0 或 false 时不渲染前后缀插槽。

### InputCode / MInputCode 属性

两端相同。不接收 Input 的通用属性，`name`、`autofocus`、`inputmode`、`aria-label` 等其他 attrs 传给原生输入框，`class`、`style` 作用于根节点。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue | 绑定值；发出的始终是字符串，保留开头的 0；超出格数的部分不显示 | `string \| number` | - | `''` |
| maxlength | 格数，即最多输入的字符数 | `number` | - | `6` |
| pattern | 每个字符是否允许，输入、粘贴、自动填充都按它过滤：正则，或返回布尔值的函数，`value` 为当前字符，`index` 为它要落入的格子（从 0 开始） | `RegExp \| ((e: { value: string; index: number }) => boolean)` | - | `/\d/` |
| type | 原生输入框的类型；`password` 显示为圆点，系统也不允许复制 | `string` | `'text'`、`'password'` | `'text'` |
| placeholder | 空格子的占位：一个字符时每格相同，多个字符时逐位对应 | `string` | - | - |
| theme | 填充方案：`border` 描边；`fill` 浅灰底，聚焦、出错时才有边框 | `string` | `'border'`、`'fill'` | `'border'` |
| size | 格子大小 | `string` | `'small'`、`'medium'`、`'large'` | `'medium'` |
| error | 错误态；所在 FormItem 校验出错时也会显示 | `boolean` | - | `false` |
| disabled | 禁用 | `boolean` | - | `false` |
| readonly | 只读，可以聚焦和复制 | `boolean` | - | `false` |
| id / inputId | 根节点的 id / 原生 input 的 id | `string` | - | - |

- `pattern` 只检查用户输入的字符，由代码设置的值不检查。
- `maxlength` 不写到原生输入框上，否则浏览器会在过滤前截断粘贴的内容。
- `pattern` 为不接受字母的正则时 `inputmode` 为 `numeric`，其余为 `text`；用函数限制为纯数字时可自行传入 `inputmode="numeric"`。
- 需要转大写时在更新时改写：`:model-value="code" @update:model-value="v => (code = v.toUpperCase())"`。

### InputCode / MInputCode 事件

`update:modelValue`、`input`、`change`、`focus`、`blur`、`paste`、`keydown`、`keypress`、`keyup`、`enter` 的参数同 Input，方法同 Input。

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| complete | 用户输入、粘贴或自动填充使内容填满时触发，填满后改动其中一位也会再次触发；由代码改值不触发 | `(value)` | 填满后的字符串 |

### InputCode / MInputCode 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| separator | 显示在第 `index` 格之后，最后一格之后不调用；内容为空时不占位 | `{ index }` |

### InputTag / MInputTag 属性

两端相同，标注“桌面端”的除外。`disabled`、`clearable`、`id`、`inputId`、`prepend`、`append`、`afloat`、`allowDispatch`、`plaintext`、`extra` 同 Input；`name`、`autofocus`、`inputmode` 等其他 attrs 传给原生输入框，`class`、`style` 作用于根节点。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| modelValue | 绑定值：数组，或以 `separator` 连接的字符串；更新时形状与传入的一致，没有传时为字符串 | `string \| number \| any[]` | - | `undefined` |
| separator | `modelValue` 为字符串时各项之间的连接符 | `string` | - | `','` |
| nullValue | 清空时返回的值；`modelValue` 为数组时返回 `[]` | `number \| string \| object` | - | `undefined` |
| splitter | 输入、粘贴时遇到这些字符就拆成多个；粘贴时换行总是拆，`modelValue` 不是数组时 `separator` 也总是拆 | `string \| string[]` | - | `[',', '，']` |
| beforeAdd | 添加前逐个调用，`value` 为要添加的文字，`values` 为已有的值（含同一批里已通过的）；返回 `false` 或 Promise 拒绝时不添加，返回字符串时用它代替 | `(e: { value: string; values: any[] }) => boolean \| string \| void \| Promise<boolean \| string \| void>` | - | - |
| addOnBlur | 失焦时添加未提交的文字；`false` 时清空它 | `boolean` | - | `true` |
| max | 最多几个标签，`0` 不限 | `number` | `>= 0` | `0` |
| maxlength | 单个标签的最大长度，超出的部分截掉 | `number` | - | - |
| draggable | 拖拽标签排序 | `boolean` | - | `false` |
| tagOptions | 标签的 [Tag 属性](../tag/README.md)，或按标签返回的函数，同 [Select](../select/README.md#标签样式)；尺寸、文字与关闭按钮不能设置 | `TagProps \| ((e: { value: any; label: string }) => TagProps \| null \| undefined)` | - | - |
| maxTags | 桌面端，最多显示的标签数，其余折叠为 `+N`；不传表示不限 | `number` | `>= 0` | `undefined` |
| maxTagLines | 桌面端，标签最多占用的行数，放不下的折叠为 `+N`；`0` 不限，随内容换行 | `number` | `>= 0` | `0` |
| placeholder | 没有标签时的占位文字 | `string` | - | - |
| readonly | 只读，不能添加、删除和排序 | `boolean` | - | `false` |

### InputTag / MInputTag 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| update:modelValue / change | 添加、删除、清空或排序后触发；粘贴多个时只触发一次 | `(value)` | 新的值 |
| add | 添加后触发 | `({ values })` | `values`：实际添加的值 |
| remove | 点关闭图标或退格删除后触发 | `({ value, index })` | 被删除的值与它原来的位置 |
| input | 输入框中的文字变化 | `(value)` | 未提交的文字 |
| focus / blur | 输入框聚焦 / 失焦 | `(event)` | FocusEvent |
| clear | 点击清空图标 | `()` | - |

方法同 Input。

### InputTag / MInputTag 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| prepend | 前缀 | - |
| append | 后缀 | - |

### InputSearch 属性

沿用通用属性、Input 事件和方法。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| enterText | true 显示搜索图标，字符串显示文字，false 不显示内容但保留后缀区域 | `string \| boolean` | - | `true` |

### InputSearch 事件

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| enter | 回车或点击搜索区域 | `(event)` | KeyboardEvent 或 MouseEvent，不附带关键词 |

disabled 禁用输入，搜索区域仅有禁用外观，当前仍会发出点击 enter；需要禁止提交时，在业务回调中检查禁用状态。

### InputSearch 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| prepend | 前缀 | - |
| append | 替换搜索区域，提交交互由插槽内容自行处理 | - |

### MInputSearch 属性

沿用通用属性和方法。原生 type 默认为 search，可通过 attrs 覆盖。接收 enterText，但不使用它渲染按钮。

| 属性 | 说明 | 类型 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| cancelText | 聚焦时显示的取消文字，空字符串隐藏操作 | `string` | - | 当前 locale 的“取消” |
| theme | 填充方案：`fill` 白底、输入框浅灰底；`inverted` 浅灰底、输入框白底 | `string` | `'fill'`、`'inverted'` | `'fill'` |
| shape | 输入框的形状：`circle` 胶囊；`square` 方角 | `string` | `'circle'`、`'square'` | `'circle'` |

### MInputSearch 事件

沿用 Input 输入和键盘事件；focus、blur 只传 FocusEvent。取消在 touchstart（桌面浏览器为 mousedown）时触发，依次发出 `update:modelValue('')`、`input('')`、`cancel()`，不发出 change，随后让输入框失焦。

| 事件名 | 说明 | 回调参数 | 参数说明 |
| --- | --- | --- | --- |
| cancel | 按下取消操作 | `()` | - |
| enter | 回车 | `(event)` | KeyboardEvent |

### MInputSearch 插槽

| 名称 | 说明 | 参数 |
| --- | --- | --- |
| prepend | 替换默认搜索图标 | - |
| append | 后缀 | - |

搜索组件不转发 content 插槽。

### 主题与语言

组件族沿用 `--vc-input-*` 覆盖入口，并回退到共享主题变量。

数字提示使用 `vc.InputNumber.*`，移动搜索取消文字使用 `vc.MInputSearch.cancelText`，随 `VcInstance.configure({ locale })` 更新。调用方传入的 placeholder、搜索文字和插槽内容由调用方负责翻译。
