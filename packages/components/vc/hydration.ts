import { getCurrentInstance, onMounted, shallowRef, useId } from 'vue';
import { getUid } from '@deot/helper-utils';
import { IS_SERVER } from '@deot/vc-shared';

// 普通的客户端渲染：各组件共用，不创建响应式对象
const SETTLED = { value: false };

/**
 * 当前组件的首次渲染是否要与服务端输出一致：在服务端渲染，或正在水合（Vue 水合前已把服务端的节点写到 vnode.el 上）
 * 复用已卸载的 vnode 时 el 也有值，但节点已脱离文档，以 parentNode 区分
 * @returns 是否一致
 */
const isServerRendered = () => IS_SERVER || !!getCurrentInstance()!.vnode.el?.parentNode;

/**
 * 服务端与水合的首次渲染为 true，挂载后变为 false；普通的客户端渲染始终为 false，没有额外开销
 * 用于依赖浏览器环境、服务端给不出的内容：为 true 时渲染与服务端相同的结果，之后再换成实际的
 * @returns 只在 setup 中调用；侦听时传 getter
 */
export const useHydrating = (): { readonly value: boolean } => {
	if (!isServerRendered()) return SETTLED;
	const isHydrating = shallowRef(true);
	onMounted(() => (isHydrating.value = false));
	return isHydrating;
};

/**
 * 会渲染到节点上的唯一标识：服务端与水合时用 Vue 的 useId，两端一致；其它时候用 getUid
 * 不全用 useId：它只在一个应用内唯一，而命令式弹层（Portal）各是一个应用，会与页面里的重复
 * @param prefix 前缀
 * @returns 标识；只在 setup 或 props 的默认值函数中调用
 */
export const useUid = (prefix: string): string => {
	return isServerRendered() ? `${prefix}-${useId()}` : getUid(prefix);
};
