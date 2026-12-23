/**
 * Provider 创建编辑器时拿到的上下文
 */
export interface EditorProviderContext {
	// 编辑区容器（空节点，由组件创建并负责滚动）
	el: HTMLElement;
	// 初始内容（HTML），空内容为 ''；可能由其它编辑器库保存，Provider 不认识的格式会在编辑后丢失，需要时在此转换
	value: string;
	// 默认、全局与组件合并后的 options，含 toolbar、placeholder；其余字段由 Provider 解释
	options: Record<string, any>;
	disabled: boolean;
	// 组件的 register 属性，由 Provider 解释（内置的 quillProvider 在创建前以 Quill 构造器调用）
	register?: (...args: any[]) => any;
}

/**
 * 选区：由 Provider 定义内容，组件只读 collapsed，其余原样交回，不做位置运算
 */
export interface EditorRange {
	// 没有选中内容（只是光标）
	collapsed: boolean;
	[key: string]: any;
}

/**
 * 插入的内容
 */
export type EditorNode
	= | { type: 'text'; value: string }
		// 带链接的文字，附件也是这种：value 为地址，label 为文字
		| { type: 'link'; value: string; label: string }
		// iframe：工具栏「视频」输入的嵌入地址；video：上传的视频文件
		| { type: 'image' | 'audio' | 'iframe' | 'formula'; value: string }
		| { type: 'video'; value: string; poster?: string }
		| { type: 'mention'; value: string; label: string; prefix: string };

/**
 * 光标所在段落的文字，用于提及
 */
export interface EditorLine {
	// 嵌入节点（图片、提及等）各按一个非空白的占位字符计
	text: string;
	// 光标在 text 中的位置
	offset: number;
	// text 中 [start, end) 对应的选区；内容应是可比较的数据：组件以 toRange(0, 0) 是否相等判断光标有没有换到另一段
	toRange: (start: number, end: number) => EditorRange;
}

export type EditorBounds = Record<'top' | 'left' | 'width' | 'height', number>;

/**
 * Provider 返回的操作句柄：组件只通过它操作编辑器，不直接接触编辑器库
 */
export interface EditorHandle {
	// 编辑器库的实例：组件 ref 的 editor、事件与 toolbar 插槽的 editor、ready 事件的 instance
	instance: any;
	// 用到的编辑器库，按名称索引，如 { quill }：原样作为 ready 事件的 dependencies
	dependencies: Record<string, any>;

	// 当前内容（HTML），空文档返回 ''
	getValue: () => string;
	// 替换全部内容；不应抢占焦点（未聚焦时光标位置移到文末），内容变化照常触发 change
	setValue: (value: string) => void;
	setDisabled: (disabled: boolean) => void;
	// 占位由 Provider 显示（初始文案为 options.placeholder）；不实现时，文案变化（如切换语言）后不更新
	setPlaceholder?: (value: string) => void;

	/**
	 * 聚焦；同步生效：组件随后立即读取 getSelection、应用格式
	 * @param range 传入时光标放到它的末尾；不传时恢复最后一次的选区，从未聚焦过时为文末
	 */
	focus: (range?: EditorRange) => void;
	// 当前选区；未聚焦时返回 null
	getSelection: () => EditorRange | null;
	// 选区在视口中的位置（同 getBoundingClientRect），无法计算时返回 null
	getBounds: (range: EditorRange) => EditorBounds | null;

	// 当前选区的格式；名称与取值同 options.toolbar 的配置，如 { bold: true, header: 1, list: 'check' }
	getFormats: () => Record<string, any>;
	/**
	 * 应用格式
	 * @param name 格式名，同 options.toolbar 的配置
	 * @param value 取值；false 为清除
	 * @param range 作用范围；不传时为当前选区
	 */
	format: (name: string, value: any, range?: EditorRange) => void;
	// 清除选中内容的格式；没有选中内容时只清除光标处的行内格式
	clearFormat: () => void;
	// 选区所在的链接与它的完整范围；选中的内容超出链接时返回 null
	getLink: (range: EditorRange) => { href: string; range: EditorRange } | null;
	/**
	 * 是否支持某个工具，不支持的不显示；不实现时全部显示。撤销、重做必须实现（见 undo / redo），不会询问
	 * @param name 工具名，同 options.toolbar 的配置，如 bold、header、upload/image
	 * @param value 工具的取值，如 header 的 1；询问整个工具时不传
	 */
	supports?: (name: string, value?: any) => boolean;

	/**
	 * 插入内容，光标移到其后
	 * @param node 内容
	 * @param range 被替换的范围；不传时为当前选区，未聚焦时为最后一次的选区，从未聚焦过时为文末
	 */
	insert: (node: EditorNode, range?: EditorRange) => void;
	undo: () => void;
	redo: () => void;

	// 光标所在的段落，没有光标或有选中内容时返回 null；不实现则不支持提及（mentionOptions）
	getLine?: () => EditorLine | null;

	/**
	 * 监听变化，返回取消函数
	 * - change：内容变化
	 * - selection：选区变化
	 */
	on: (event: 'change' | 'selection', handler: () => void) => () => void;
	destroy: () => void;
}

/**
 * 编辑器库接入协议：加载编辑器库，在容器内创建实例并返回操作句柄
 * 	- 可以是异步的：组件会等待，期间卸载则立即 destroy 返回的句柄
 */
export type EditorProvider = (context: EditorProviderContext) => EditorHandle | Promise<EditorHandle>;
