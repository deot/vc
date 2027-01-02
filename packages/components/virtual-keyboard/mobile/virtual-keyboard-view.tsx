/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import { pick } from 'lodash-es';
import { defineEvents } from '../../_internal/events';
import { props as viewProps } from './virtual-keyboard-view-props';
import { VirtualKeyboardPanel, panelKeys } from './virtual-keyboard-panel';
import type { Slots } from './virtual-keyboard-panel';
import { useValue } from './use-value';

interface Events {
	'update:modelValue': [value: string];
	'change': [value: string];
	'press': [key: string];
	'ok': [value: string];
}

const emits = defineEvents<Events>({ 'update:modelValue': null, 'change': null, 'press': null, 'ok': null });

/**
 * 嵌在页面里的键盘面板
 */
export const MVirtualKeyboardView = defineComponent({
	name: 'vcm-virtual-keyboard-view',
	props: viewProps,
	emits,
	slots: Object as Slots,
	setup(props, { emit, slots }) {
		const { currentValue, press } = useValue(props, (value) => {
			emit('update:modelValue', value);
			emit('change', value);
		});

		const handlePress = (key: string) => {
			emit('press', key);
			press(key);
		};

		return () => (
			<VirtualKeyboardPanel
				{...pick(props, panelKeys)}
				onPress={handlePress}
				onOk={() => emit('ok', currentValue.value)}
			>
				{{ title: slots.title, key: slots.key }}
			</VirtualKeyboardPanel>
		);
	}
});
