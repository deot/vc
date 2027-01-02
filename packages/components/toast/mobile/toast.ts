import { Portal } from '../../portal';
import { MToastView } from './toast-view.tsx';
import type { Props } from './toast-view-props';
import { toOptions } from '../../customer/utils';

const MToast$ = new Portal(MToastView, {
	multiple: true,
	autoDestroy: false
});

type Options = Partial<Props & { onClose: (...args: any[]) => any }>;

/* @__NO_SIDE_EFFECTS__ */
const create = (options: Options) => (...params: Array<Options[keyof Options] | Options>) => {
	const options$ = toOptions(params, ['content', 'duration', 'onClose', 'maskClosable'], options);

	// 执行弹窗
	return MToast$.popup({
		...options$,
		onFulfilled: options$.onClose,
		// 当组件内使用emit('close')，避免重复触发
		onClose: null
	});
};

export const destroy = () => MToast$.destroy();
export const info = create({ mode: 'info' });
export const success = create({ mode: 'success' });
export const loading = create({ mode: 'loading', duration: 0, maskClosable: false });
export const warning = create({ mode: 'warning' });
export const error = create({ mode: 'error' });

export const MToast = Object.assign(MToastView, { destroy, info, success, loading, warning, error });
