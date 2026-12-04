export type ChartTheme = string | Record<string, any>;

/**
 * Provider 创建实例时拿到的上下文
 */
export interface ChartProviderContext {
	// 图表容器（组件根节点）
	el: HTMLElement;
	// 创建时的容器尺寸；resize 为 false 且容器为 0 尺寸时可能为 0
	width: number;
	height: number;
	// 已取原始对象（toRaw）的配置
	options: Record<string, any>;
	theme?: ChartTheme;
	initOptions?: Record<string, any>;
}

/**
 * Provider 返回的操作句柄：组件只通过它操作图表，不直接接触图表库
 */
export interface ChartHandle {
	// 图表库的实例：组件 ref 的 chart、ready 事件的 instance
	instance: any;
	// 用到的图表库（模块或全局对象），按名称索引，如 { echarts }：原样作为 ready 事件的 dependencies
	dependencies: Record<string, any>;
	/**
	 * 更新配置
	 * @param options 已取原始对象的配置
	 * @param context ~
	 * @param context.replace 为 true 时整体替换（引用变化），否则合并（同一对象的深层变化）
	 */
	update: (options: Record<string, any>, context: { replace: boolean }) => void;
	/**
	 * 容器尺寸变化：组件已忽略 0 尺寸、并只在与上次不同时调用
	 */
	resize: (size: { width: number; height: number }) => void;
	/**
	 * 监听图表库事件，返回取消函数；事件名为组件上监听的原名（@legendselectchanged → legendselectchanged）
	 */
	on: (event: string, handler: (...args: any[]) => void) => () => void;
	destroy: () => void;
	// 原地切换主题；不实现时组件销毁并重建实例
	setTheme?: (theme?: ChartTheme) => void;
	// 显示 / 隐藏加载态；不实现时组件在图表上盖一层 Spin，loadingOptions 作为 Spin 的属性
	setLoading?: (loading: boolean, options?: Record<string, any>) => void;
}

/**
 * 图表库接入协议：加载图表库，在容器上创建实例并返回操作句柄
 * 	- 可以是异步的：组件会等待，期间卸载则立即 destroy 返回的句柄
 */
export type ChartProvider = (context: ChartProviderContext) => ChartHandle | Promise<ChartHandle>;
