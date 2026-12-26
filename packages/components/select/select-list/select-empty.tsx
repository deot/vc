/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Customer } from '../../customer/index';
import type { CustomerContent } from '../../customer/types';
import { Spin } from '../../spin/index';
import './select-empty.scss';

const COMPONENT_NAME = 'vc-select-empty';

/**
 * 桌面端弹层里没有选项时的内容（Select、SelectPaths）：等待远程搜索的结果时为加载图标，否则为提示文字
 */
export const SelectEmpty = defineComponent({
	name: COMPONENT_NAME,
	props: {
		loading: Boolean,
		// 提示文字，见 useEmpty；加载中不调用
		getEmpty: Function as PropType<() => CustomerContent>
	},
	setup(props) {
		return () => {
			return (
				<div class="vc-select-empty">
					{
						props.loading
							? (<Spin size={16} />)
							: (<Customer wrap class="vc-select-empty__content" render={props.getEmpty?.()} />)
					}
				</div>
			);
		};
	}
});
