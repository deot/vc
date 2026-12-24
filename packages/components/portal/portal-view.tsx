import { defineComponent, Fragment, h, Teleport } from 'vue';
import type { SlotsType } from 'vue';
import { props as portalProps } from './portal-view-props';
import { getPortalElement } from './utils';
import { useHydrating } from '../vc/hydration';

export type Slots = SlotsType<{
	default?: () => any;
	content?: () => any;
}>;

const COMPONENT_NAME = 'vc-portal-view';

/**
 * 写法不同，但与vue@2.x 保持一致
 */
export const PortalView = defineComponent({
	name: COMPONENT_NAME,
	props: portalProps,
	slots: Object as Slots,
	setup(props, { slots }) {
		// 服务端不输出 content：水合时挂载点里还有别的节点，找不到起点
		const isHydrating = useHydrating();
		return () => {
			/**
			 * 考虑占位的情况下需要渲染default
			 */
			return h(
				Fragment,
				[
					h(props.tag, { class: 'vc-portal-view' }, slots?.default?.()),
					isHydrating.value ? null : h(Teleport as any, { to: getPortalElement() }, slots?.content?.())
				]
			);
		};
	}
});
