<!-- 移动端：侧栏盖在页面上，点击遮罩或向左滑动关闭；选中菜单后收起 -->
<template>
	<MLayout class="m-layout-example" fullscreen>
		<MLayoutSidebar v-model:collapsed="collapsed">
			<template #header>管理后台</template>
			<MMenu v-model="value" :data="menus" flush @change="collapsed = true" />
		</MLayoutSidebar>
		<MLayout>
			<MLayoutHeader>
				<button type="button" class="m-layout-example__toggle" aria-label="展开侧栏" @click="collapsed = false">
					<MIcon type="indent" />
				</button>
				<b>{{ getPath(value).at(-1).label }}</b>
			</MLayoutHeader>
			<MLayoutContent>
				<MList class="m-layout-example__list">
					<MListItem
						v-for="index in 20"
						:key="index"
						:label="`示例记录 ${index}`"
						:description="`10-${String(index).padStart(2, '0')} 12:30`"
						:extra="index % 3 ? '处理中' : '已完成'"
						:arrow="false"
					/>
				</MList>
			</MLayoutContent>
		</MLayout>
	</MLayout>
</template>
<script setup>
import { ref } from 'vue';
import { MIcon } from '../../icon/index.m';
import { MList, MListItem } from '../../list/index.m';
import { MMenu } from '../../menu/index.m';
import { MLayout, MLayoutContent, MLayoutHeader, MLayoutSidebar } from '../index.m';
import { getPath, menus } from './data';

const collapsed = ref(true);
const value = ref('service-list');
</script>
<style>
.m-layout-example__toggle {
	display: flex;
	padding: 4px;
	font-size: 18px;
	color: inherit;
	background: none;
	border: 0;
}

.m-layout-example__list {
	flex: 1;
}
</style>
