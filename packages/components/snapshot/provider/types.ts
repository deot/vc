/**
 * Provider 返回的一次采集结果；只有 toCanvas 必须实现，其余缺省时由组件基于画布导出
 */
export interface SnapshotCapture {
	// 截图库的原始结果，如 snapdom 的快照对象、html2canvas 的画布
	instance: any;
	toCanvas: () => Promise<HTMLCanvasElement>;
	/**
	 * 生成图片地址
	 * @param type 图片格式；不传时为截图库的默认格式，不支持的格式应抛错
	 */
	toDataURL?: (type?: string) => Promise<string>;
	/**
	 * 下载图片，完成后兑现
	 * @param options 调用组件 download() 时传入的参数，如 { format, filename, quality }
	 */
	download?: (options?: any) => Promise<any>;
}

/**
 * 组件对外的采集结果（refresh 的返回值、组件 ref 的 snapshot）：任何 Provider 下方法都齐全
 */
export type SnapshotResult = Required<SnapshotCapture>;

/**
 * Provider 返回的操作句柄：组件只通过它采集，不直接接触截图库
 */
export interface SnapshotHandle {
	// 用到的截图库（模块或全局对象），按名称索引，如 { snapDOM }：原样作为 ready 事件的 dependencies
	dependencies: Record<string, any>;
	/**
	 * 采集一次
	 * @param context ~
	 * @param context.el 需要采集的节点（组件根节点）
	 * @param context.options 全局与组件 options 合并后的采集配置
	 */
	capture: (context: { el: HTMLElement; options: Record<string, any> }) => Promise<SnapshotCapture>;
}

/**
 * 截图库接入协议：加载截图库并返回操作句柄，可以是异步的
 */
export type SnapshotProvider = () => SnapshotHandle | Promise<SnapshotHandle>;
