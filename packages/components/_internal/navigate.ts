// 字符串、路由对象交给业务的全局钩子；函数直接调用；http 链接没有接管时在新窗口打开
export type NavigateTo = string | Record<string, any> | (() => any);

const HTTP_REGEX = /^[a-z][a-z\d+\-.]*:\/\//i;

/**
 * 跳转：全局钩子的返回值不为 undefined 时视为已接管，否则函数直接调用、http 链接新窗口打开
 * @param to 为 undefined、null 时不处理
 * @param hook 业务配置的全局钩子（如 VcInstance.options.MTabBar.to）
 * @param payload 钩子的参数，value 为 to
 * @param event 点击事件：链接同时有 href 时，由 to 跳转，阻止浏览器的默认行为
 */
export const navigate = <T extends object>(
	to: NavigateTo | null | undefined,
	hook: ((payload: T & { value: any }) => any) | undefined,
	payload: T,
	event?: Event
) => {
	if (to === void 0 || to === null) return;
	// 只有链接有默认行为要阻止；在其它元素上阻止，会被外层当成“不要关闭”
	(event?.currentTarget as Element | null)?.tagName === 'A' && event!.preventDefault();
	if (typeof hook === 'function' && typeof hook({ ...payload, value: to }) !== 'undefined') return;
	if (typeof to === 'function') {
		to();
	} else if (typeof to === 'string' && HTTP_REGEX.test(to)) {
		window.open(to);
	}
};

/**
 * 带修饰键的点击：在链接上由浏览器处理（新标签页、新窗口打开，下载）；中键不产生 click
 * @param e ~
 * @returns ~
 */
export const isModifiedClick = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

/**
 * 选项能不能跳转
 * @param item ~
 * @param item.href ~
 * @param item.to ~
 * @returns ~
 */
export const hasLink = ({ href, to }: { href?: string; to?: NavigateTo | null }) => !!href || (to !== void 0 && to !== null);

/**
 * 链接只响应回车，空格补上；产生原生的 click，与鼠标点击走同一条路径
 * @param e ~
 * @returns 是否已处理
 */
export const handleLinkKeydown = (e: KeyboardEvent) => {
	const el = e.currentTarget as HTMLElement;
	if (e.key !== ' ' || el.tagName !== 'A') return false;
	e.preventDefault();
	el.click();
	return true;
};
