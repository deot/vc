/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Bar } from './bar';
import type { Props } from '../scroller-props';
import type { useScrollerState } from '../hooks/use-scroller';

/**
 * Scroller 内置的滚动条
 * 尺寸只在这里读取：容器或内容的尺寸改变时（如拖动侧栏）只更新滚动条，不重新渲染 Scroller 的内容
 */
export const StickyBar = defineComponent({
	name: 'vc-scroller-sticky-bar',
	props: {
		scroller: {
			type: Object as PropType<ReturnType<typeof useScrollerState>>,
			required: true
		},
		options: {
			type: Object as PropType<Props>,
			required: true
		}
	},
	setup(props) {
		return () => {
			const { scroller, options } = props;
			const { bar, wrapper, content, wrapperW, wrapperH, wrapperPadding, contentW, contentH, handleBarChange } = scroller;
			if (!wrapper.value || !content.value) return null;
			return (
				<Bar
					ref={bar}
					mode="sticky"
					wrapperW={wrapperW.value}
					wrapperH={wrapperH.value}
					wrapperPadding={wrapperPadding.value}
					contentW={contentW.value}
					contentH={contentH.value}
					native={false}
					to={options.barTo}
					trigger={options.barTriggerElement}
					always={options.always}
					thumbMinSize={options.thumbMinSize}
					thumbStyle={options.thumbStyle}
					thumbClass={options.thumbClass}
					trackStyle={options.trackStyle}
					trackClass={options.trackClass}
					trackOffsetX={options.trackOffsetX}
					trackOffsetY={options.trackOffsetY}
					onChange={handleBarChange}
				/>
			);
		};
	}
});
