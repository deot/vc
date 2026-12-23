import { VcInstance } from '@deot/vc';

// 全局弹层挂载点由所有手机框共用：只记一份原值，多个手机框同时切换时也能正确还原
let restore: (() => void) | undefined;
let timer: ReturnType<typeof setTimeout>;

export const restorePortal = () => {
	clearTimeout(timer);
	restore?.();
};

/**
 * 当前这一轮事件处理与更新里，弹层挂到指定元素；结束后还原
 * @param element 挂载点
 */
export const placePortal = (element: HTMLElement) => {
	const { Portal } = VcInstance.options as any;
	restore ||= () => {
		VcInstance.configure({ Portal } as any);
		restore = undefined;
	};
	VcInstance.configure({ Portal: { ...Portal, element } } as any);
	clearTimeout(timer);
	timer = setTimeout(restorePortal, 0);
};
