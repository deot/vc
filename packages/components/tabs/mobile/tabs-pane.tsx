/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { props as tabsPaneProps } from '../tabs-pane-props';
import { useTabsPane } from '../use-tabs-pane';
import type { DefaultSlots } from '../../_internal/slots';

const COMPONENT_NAME = 'vcm-tabs-pane';

export const MTabsPane = defineComponent({
	name: COMPONENT_NAME,
	props: tabsPaneProps,
	slots: Object as DefaultSlots,
	setup(props, { slots }) {
		const tabsPane = useTabsPane(props);
		return () => {
			return (
				<div
					class="vcm-tabs-pane"
					{...tabsPane.attrs}
					style={tabsPane.style.value}
					name={tabsPane.currentValue.value}
				>
					{ tabsPane.isReady.value && slots.default?.() }
				</div>
			);
		};
	}
});
