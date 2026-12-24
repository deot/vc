/**
 * 仅供库内的 TSX 使用，不随包发布
 * 运行时本就支持的写法，Vue 的 JSX 类型没有覆盖
 */
export {};

type Handler = (...args: any[]) => any;

declare module 'vue' {
	// 原生元素
	interface HTMLAttributes {
		vShow?: unknown;
		// li / div / label 上用于样式或语义的属性
		disabled?: unknown;
		name?: string;
		for?: string;
		onTouchstartPassive?: Handler;
		onTouchmovePrevent?: Handler;
	}

	// 组件：指令，以及透传到根元素的原生事件、属性
	interface ComponentCustomProps {
		vShow?: unknown;
		type?: unknown;
		disabled?: unknown;
		placeholder?: unknown;
		readonly?: boolean;
		spellcheck?: boolean;
		autocomplete?: string;
		appear?: boolean;
		onClick?: Handler;
		onClickCapture?: Handler;
		onMousedown?: Handler;
		onMouseenter?: Handler;
		onMouseleave?: Handler;
		onMousemove?: Handler;
		onTouchstart?: Handler;
		onTouchstartPassive?: Handler;
		onKeydown?: Handler;
		onAfterLeave?: Handler;
	}
}
