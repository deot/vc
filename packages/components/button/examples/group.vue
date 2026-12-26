<!-- 按钮组：type、size、disabled 统一下发，按钮自己设置的优先；放入 Dropdown 组成分裂按钮 -->
<template>
	<div class="button-group-demo">
		<div class="button-group-demo__controls">
			<Select
				v-for="item in CONTROLS"
				:key="item.key"
				v-model="controls[item.key]"
				:data="item.data"
				:label="item.label"
			/>
		</div>

		<h3>统一下发</h3>
		<ButtonGroup v-bind="controls">
			<Button>选项一</Button>
			<Button>选项二</Button>
			<Button>选项三</Button>
		</ButtonGroup>

		<h3>按钮自己的设置优先</h3>
		<ButtonGroup v-bind="controls" disabled>
			<Button>禁用</Button>
			<Button :disabled="false">
				可用
			</Button>
			<Button type="error" :disabled="false">
				error
			</Button>
		</ButtonGroup>

		<h3>分裂按钮</h3>
		<div class="button-group-demo__row">
			<ButtonGroup v-for="solid in [false, true]" :key="solid" v-bind="controls">
				<Button :solid="solid">
					操作
				</Button>
				<Dropdown trigger="click" placement="bottom-right">
					<Button icon="down" aria-label="更多操作" :solid="solid" />
					<template #content>
						<DropdownMenu>
							<DropdownItem value="1" label="操作一" />
							<DropdownItem value="2" label="操作二" />
						</DropdownMenu>
					</template>
				</Dropdown>
			</ButtonGroup>
		</div>

		<h3>long：撑满父元素并等分</h3>
		<ButtonGroup v-bind="controls" long>
			<Button>短</Button>
			<Button>较长的按钮文字</Button>
			<Button icon="search">
				图标
			</Button>
		</ButtonGroup>
	</div>
</template>
<script setup>
import { reactive } from 'vue';
import { Button, ButtonGroup } from '..';
import { Dropdown, DropdownItem, DropdownMenu } from '../../dropdown';
import { Select } from '../../select';

const toData = values => values.map(value => ({ value, label: String(value) }));
const CONTROLS = [
	{ key: 'type', label: 'type', data: toData(['default', 'primary', 'text', 'success', 'error', 'warning']) },
	{ key: 'size', label: 'size', data: toData(['mini', 'small', 'medium', 'large']) },
	{ key: 'circle', label: 'circle', data: toData([false, true]) },
	{ key: 'vertical', label: 'vertical', data: toData([false, true]) }
];
const controls = reactive({ type: 'primary', size: 'medium', circle: false, vertical: false });
</script>

<style lang="scss">
.button-group-demo {
	padding: 20px;

	&__controls,
	&__row {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}

	&__controls {
		.vc-select {
			width: 200px;
		}
	}
}
</style>
