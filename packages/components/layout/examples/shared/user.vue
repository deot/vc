<!-- 布局示例共用的用户入口：顶栏里显示头像与名称；card 用于侧栏底部，收起后只剩头像 -->
<template>
	<Dropdown :placement="card ? 'top-left' : 'bottom'" :class="{ 'layout-user': true, 'is-card': card }">
		<button type="button" class="layout-user__trigger" aria-label="用户">
			<b>用</b>
			<span v-if="!collapsed">用户<small v-if="card">管理员</small></span>
			<Icon v-if="card && !collapsed" type="right" />
		</button>
		<template #content>
			<DropdownMenu>
				<DropdownItem value="account" icon="user">
					个人信息
				</DropdownItem>
				<DropdownItem value="setting" icon="setting">
					设置
				</DropdownItem>
				<DropdownItem value="exit" divider>
					退出
				</DropdownItem>
			</DropdownMenu>
		</template>
	</Dropdown>
</template>
<script setup>
import { Dropdown, DropdownItem, DropdownMenu } from '../../../dropdown';
import { Icon } from '../../../icon';

defineProps({ card: Boolean, collapsed: Boolean });
</script>
<style scoped>
.layout-user.is-card {
	display: block;
}

.layout-user__trigger {
	display: flex;
	padding: 0;
	font-size: 13px;
	line-height: 18px;
	color: var(--vc-color-dark-lighter);
	text-align: left;
	white-space: nowrap;
	cursor: pointer;
	background: none;
	border: 0;
	align-items: center;
	gap: 8px;
}

.layout-user__trigger b {
	width: 24px;
	height: 24px;
	font-size: 12px;
	font-weight: 400;
	line-height: 24px;
	color: var(--vc-color-contrast-light);
	text-align: center;
	background: var(--vc-color-primary);
	border-radius: 50%;
	flex: none;
}

/* 左侧 12 + 头像 24 + 12 = 48：收起后头像居中，不移动 */
.layout-user.is-card .layout-user__trigger {
	width: 100%;
	padding: 12px 16px 12px 12px;
	font-weight: 500;
	color: var(--vc-color-dark-light);
	border-top: 1px solid var(--vc-color-neutral-light);
}

.layout-user__trigger span {
	flex: 1;
}

.layout-user__trigger .vc-icon {
	font-size: 12px;
	color: var(--vc-color-neutral-deep);
}

.layout-user__trigger small {
	display: block;
	font-size: 12px;
	font-weight: 400;
	line-height: 16px;
	color: var(--vc-color-neutral-deep);
}
</style>
