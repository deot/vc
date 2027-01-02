/** @jsxImportSource vue */

import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { Popover } from '../../popover';
import { Icon } from '../../icon';
import { useLocale } from '../../locale';
import type { EditorComponents } from '../types';
import { getIcon } from './utils';
import type { FormatValue } from './utils';
import { defineEvents } from '../../_internal/events';

interface Events {
	change: [value: FormatValue];
}

const emits = defineEvents<Events>({ change: null });

const COMPONENT_NAME = 'vc-editor-color';

// 按下色块不让编辑区失焦
const handlePrevent = (e: MouseEvent) => e.preventDefault();

/**
 * 工具栏的文字颜色、背景色：触发按钮下方的色条显示当前颜色，面板为色块网格；false 为默认（清除颜色）
 * 桌面端面板为浮层；传入 Popup（移动端）时用底部弹出层
 */
export const EditorColor = defineComponent({
	name: COMPONENT_NAME,
	props: {
		name: {
			type: String as PropType<'color' | 'background'>,
			required: true
		},
		options: {
			type: Array as PropType<FormatValue[]>,
			default: () => []
		},
		// 选中内容有多种颜色时为数组，视为没有当前颜色
		value: [String, Array],
		disabled: Boolean,
		components: Object as PropType<EditorComponents>
	},
	emits,
	setup(props, { emit }) {
		const { t } = useLocale();
		const isActive = ref(false);
		const getCurrent = () => (typeof props.value === 'string' ? props.value : undefined);

		const renderColors = (current: string | undefined, onSelect: (value: FormatValue) => void) => (
			<div class="vc-editor-color" onMousedown={handlePrevent}>
				{
					props.options.map(option => (
						<button
							type="button"
							key={String(option)}
							class={[
								'vc-editor-color__item',
								{
									'is-default': option === false,
									'is-selected': option === false ? !current : option === current
								}
							]}
							style={typeof option === 'string' ? { background: option } : undefined}
							onClick={() => onSelect(option)}
						/>
					))
				}
			</div>
		);

		const handleSelect = (value: FormatValue) => {
			isActive.value = false;
			emit('change', value);
		};

		const openPopup = () => {
			const current = getCurrent();
			const leaf = props.components!.Popup!.open({
				title: t(`vc.Editor.${props.name}`),
				closable: true,
				contentClass: 'vcm-editor-color-popup',
				content: () => renderColors(current, (value) => {
					leaf?.wrapper?.toggle?.(false);
					emit('change', value);
				})
			});
		};

		const renderTrigger = (onClick?: () => void) => {
			const current = getCurrent();
			return (
				<button
					type="button"
					class={['vc-editor__tool', 'vc-editor__color', `is-${props.name}`, { 'is-active': isActive.value }]}
					disabled={props.disabled}
					onClick={onClick}
				>
					<Icon type={getIcon(props.name)} class="vc-editor__icon" />
					<span class="vc-editor__color-bar" style={current ? { background: current } : undefined} />
				</button>
			);
		};

		return () => {
			if (props.components?.Popup) return renderTrigger(openPopup);
			return (
				<Popover
					v-model={isActive.value}
					trigger="click"
					placement="bottom-left"
					disabled={props.disabled}
					portalClass={['is-padding-none', 'vc-editor-color-wrapper']}
				>
					{{
						default: () => renderTrigger(),
						content: () => renderColors(getCurrent(), handleSelect)
					}}
				</Popover>
			);
		};
	}
});
