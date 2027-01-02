/** @jsxImportSource vue */

import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Icon } from '../../icon';
import { Dropdown, DropdownMenu, DropdownItem } from '../../dropdown';
import { useLocale } from '../../locale';
import type { EditorComponents } from '../types';
import { getIcon } from './utils';
import type { FormatValue } from './utils';
import { defineEvents } from '../../_internal/events';

interface Events {
	change: [value: FormatValue];
}

const emits = defineEvents<Events>({ change: null });

const COMPONENT_NAME = 'vc-editor-select';

type Translate = ReturnType<typeof useLocale>['t'];

// 各格式的显示方式；没有列出的直接显示取值
const FORMATS: Record<string, {
	// 只显示图标
	icon?: boolean;
	// 触发器文字的前缀
	prefix?: `vc.${string}`;
	getLabel?: (value: FormatValue, t: Translate) => string;
	getStyle?: (value: FormatValue) => Record<string, string> | undefined;
}> = {
	'align': { icon: true },
	'header': { getLabel: (value, t) => (value ? t('vc.Editor.heading', { level: value as number }) : t('vc.Editor.text')) },
	// 选项按各自的字体显示
	'font': {
		getLabel: (value, t) => t(`vc.Editor.${value || 'font'}`),
		getStyle: value => (value ? { fontFamily: String(value) } : undefined)
	},
	'size': { getLabel: (value, t) => t(`vc.Editor.${value || 'text'}`) },
	'line-height': { prefix: 'vc.Editor.lineHeight' },
	'letter-spacing': { prefix: 'vc.Editor.letterSpacing' }
};

// 选项在 DropdownItem 上的取值：false（默认）为 ''
const toKey = (value: FormatValue) => (value === false ? '' : String(value));

/**
 * 工具栏的选择项（标题、字体、字号、对齐等）：桌面端为下拉菜单；传入 ActionSheet（移动端）时用动作面板
 */
export const EditorSelect = defineComponent({
	name: COMPONENT_NAME,
	props: {
		name: {
			type: String,
			required: true
		},
		options: {
			type: Array as PropType<FormatValue[]>,
			default: () => []
		},
		// 当前格式；未设置时为 undefined，选中内容有多种取值时为数组
		value: null as unknown as PropType<any>,
		disabled: Boolean,
		components: Object as PropType<EditorComponents>
	},
	emits,
	setup(props, { emit }) {
		const { t } = useLocale();

		const getFormat = () => FORMATS[props.name] || {};
		const getCurrent = () => toKey(props.value ?? false);
		const getLabel = (value: FormatValue) => {
			const { getLabel: format } = getFormat();
			if (format) return format(value, t);
			return value === false ? t('vc.Editor.text') : String(value);
		};

		const renderIcon = (value: FormatValue) => <Icon type={getIcon(props.name, value)} class="vc-editor__icon" />;

		const renderOption = (option: FormatValue) => {
			const { icon, getStyle } = getFormat();
			if (icon) return renderIcon(option);
			return (
				<span class={[`vc-editor-dropdown__${props.name}`, `is-${toKey(option) || 'default'}`]} style={getStyle?.(option)}>
					{getLabel(option)}
				</span>
			);
		};

		// 未设置时显示第一个选项
		const renderTrigger = () => {
			const { icon, prefix } = getFormat();
			if (icon) return renderIcon(props.value ?? false);
			const value = props.options.find(option => toKey(option) === getCurrent()) ?? props.options[0];
			return (
				<span class="vc-editor__select-label">
					{`${prefix ? t(prefix) : ''}${value === undefined ? '' : getLabel(value)}`}
				</span>
			);
		};

		// 动作面板列出选项，当前值高亮；不 await，取消时不产生未处理的拒绝
		const openSheet = () => {
			const { options, components } = props;
			const current = getCurrent();
			components!.ActionSheet!.open({
				data: options.map(option => ({
					content: () => renderOption(option),
					class: ['vcm-editor-option', { 'is-selected': toKey(option) === current }]
				})),
				cancelText: t('vc.Editor.cancel'),
				onOk: (_: any, index: number) => emit('change', options[index])
			});
		};

		const renderMenu = () => {
			const current = getCurrent();
			return (
				<DropdownMenu>
					{
						props.options.map(option => (
							<DropdownItem key={toKey(option)} value={toKey(option)} selected={toKey(option) === current}>
								{renderOption(option)}
							</DropdownItem>
						))
					}
				</DropdownMenu>
			);
		};

		const handleSelect = (key: string | number | undefined) => emit('change', props.options.find(option => toKey(option) === key) ?? false);

		return () => {
			const { disabled } = props;
			const caret = !getFormat().icon;
			const classes = ['vc-editor__select', `is-${props.name}`];
			if (props.components?.ActionSheet) {
				return (
					<button type="button" class={[classes, { 'is-disabled': disabled }]} disabled={disabled} onClick={openSheet}>
						{renderTrigger()}
						{ caret && <Icon type="triangle-down" class="vc-editor__caret" /> }
					</button>
				);
			}
			return (
				<Dropdown
					trigger="click"
					placement="bottom-left"
					caret={caret}
					class={classes}
					disabled={disabled}
					portalClass="vc-editor-dropdown"
					// keepFocus 透传给 Popover；click 为 Dropdown 的菜单项事件
					{...{ keepFocus: true, onClick: handleSelect }}
				>
					{{ default: renderTrigger, content: renderMenu }}
				</Dropdown>
			);
		};
	}
});
