import { defineEvents } from '../../_internal/events';

interface Events {
	pick: [dates: Date[], oldDate?: Date];
	// 没有选过时间直接确定时为空
	ok: [dates: Date[] | undefined];
	clear: [];
}

// 各面板共有的事件
export const emits = defineEvents<Events>({ pick: null, ok: null, clear: null });
