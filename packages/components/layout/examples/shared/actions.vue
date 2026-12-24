<!-- 布局示例共用的顶栏右侧：菜单的 flush 开关与用户操作 -->
<template>
	<div class="layout-actions">
		<label class="layout-actions__switch">flush <Switch v-model="flush" size="small" /></label>
		<Badge dot>
			<Icon type="inform" />
		</Badge>
		<User v-if="user" />
	</div>
</template>
<script setup>
import { Badge } from '../../../badge';
import { Icon } from '../../../icon';
import { Switch } from '../../../switch';
import User from './user.vue';

defineProps({ user: { type: Boolean, default: true } });
const flush = defineModel('flush', { type: Boolean });
</script>
<style scoped>
.layout-actions {
	display: flex;
	margin-left: auto;
	font-size: 14px;
	color: var(--vc-color-dark-lighter);
	flex: none;
	align-items: center;
	gap: 20px;
}

.layout-actions__switch {
	display: flex;
	font-size: 13px;
	align-items: center;
	gap: 8px;
}
</style>
