/** @jsxImportSource vue */

import { computed } from 'vue';
import type { SetupContext, SlotsType } from 'vue';
import type { Props } from './result-props';
import { Customer } from '../customer';
import { hasCustomerValue } from '../customer/utils';
import type { CustomerContent } from '../customer/types';
import { Icon } from '../icon';
import type { IconName } from '../icon/icon-names';
import { useLocale } from '../locale';

export type Slots = SlotsType<{
	default?: () => any;
	icon?: () => any;
	title?: () => any;
	description?: () => any;
	footer?: () => any;
}>;

interface Preset {
	icon: IconName;
	// 颜色，对应根节点的 is-<status>
	status: 'info' | 'success' | 'warning' | 'error' | 'empty';
	// 语言包 vc.Result 下有默认标题
	titled?: boolean;
}

const PRESETS: Record<string, Preset> = {
	info: { icon: 'info-mark', status: 'info' },
	success: { icon: 'check', status: 'success' },
	warning: { icon: 'exclamation-mark', status: 'warning' },
	error: { icon: 'close', status: 'error' },
	empty: { icon: 'inbox', status: 'empty', titled: true },
	403: { icon: 'lock', status: 'warning', titled: true },
	404: { icon: 'file-search', status: 'info', titled: true },
	500: { icon: 'server', status: 'error', titled: true }
};

/**
 * Result 与 MResult 共用
 * @param props ~
 * @param context ~
 * @param context.slots ~
 * @param options ~
 * @param options.mobile 移动端（MResult）：根节点加标记类 vcm-result，尺寸由 mobile/style.scss 覆盖局部变量
 * @returns render
 */
export const useResult = (props: Props, { slots }: SetupContext<{}, Slots>, options: { mobile?: boolean } = {}) => {
	const name = options.mobile ? 'vc-result vcm-result' : 'vc-result';
	const { t } = useLocale();

	const preset = computed(() => PRESETS[props.type] || PRESETS.error);
	const title = computed<CustomerContent | undefined>(() => {
		if (props.title !== void 0) return props.title;
		return preset.value.titled ? t(`vc.Result.${props.type}`) : void 0;
	});

	const renderIcon = () => {
		if (slots.icon) return (<div class="vc-result__media">{slots.icon()}</div>);
		if (props.icon === false) return null;
		return (
			<div class="vc-result__icon">
				<Icon type={typeof props.icon === 'string' && props.icon ? props.icon : preset.value.icon} />
			</div>
		);
	};

	const renderText = (content: CustomerContent | undefined, className: string) => {
		return hasCustomerValue(content) && (<Customer wrap class={className} render={content} />);
	};

	return () => (
		<div class={[name, `is-${preset.value.status}`, `is-${props.size}`, props.vertical ? 'is-vertical' : 'is-horizontal']}>
			{ renderIcon() }
			<div class="vc-result__body">
				{ renderText(slots.title || title.value, 'vc-result__title') }
				{ renderText(slots.description || props.description, 'vc-result__desc') }
				{ slots.default && (<div class="vc-result__content">{slots.default()}</div>) }
				{ slots.footer && (<div class="vc-result__footer">{slots.footer()}</div>) }
			</div>
		</div>
	);
};
