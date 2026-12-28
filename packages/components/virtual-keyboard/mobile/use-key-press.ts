import { onBeforeUnmount } from 'vue';
import type { KeyCell } from './use-keys';

// 删除键按住多久后开始连续删除、每次的间隔（ms）
const REPEAT_DELAY = 500;
const REPEAT_INTERVAL = 100;
// 按下时已经响应过的，随后这段时间内的 click 不再响应（ms）
const CLICK_GUARD = 800;

/**
 * 按键的响应
 * 	- 数字与删除在 pointerdown 时响应：双手快速输入时，第二根手指的点按不一定产生 click，等 click 会丢键
 * 	- 确定与收起在 click 时响应：按下就收起的话，随后的 click 会落到键盘下面的内容上
 * 	- 按下的样式用类名而不是 :active：:active 同一时间只跟随一根手指，快速连按时会停在前一个键上
 * 	- 读屏软件、实体键盘只触发 click：没有经过 pointerdown 的 click 也响应
 * @param options ~
 * @param options.press 普通按键与删除键
 * @param options.action 确定与收起
 * @returns 取某个按键的监听
 */
export const useKeyPress = (options: { press: (cell: KeyCell) => void; action: (cell: KeyCell) => void }) => {
	let timer: ReturnType<typeof setTimeout> | undefined;
	let pressedAt = -Infinity;

	const stop = () => {
		clearTimeout(timer);
		timer = undefined;
	};

	const repeat = (cell: KeyCell, delay: number) => {
		timer = setTimeout(() => {
			options.press(cell);
			// press 里可能卸载
			timer !== undefined && repeat(cell, REPEAT_INTERVAL);
		}, delay);
	};

	// 直接改类名：不为每次按下重新渲染整个键盘
	const mark = (e: PointerEvent, isPressed: boolean) => {
		(e.currentTarget as HTMLElement).classList.toggle('is-pressed', isPressed);
	};
	const leave = (e: PointerEvent) => {
		mark(e, false);
		stop();
	};
	const release = (e: PointerEvent) => {
		pressedAt = e.timeStamp;
		leave(e);
	};

	onBeforeUnmount(stop);

	return (cell: KeyCell) => {
		if (cell.type === 'ok' || cell.type === 'hide') {
			return {
				onPointerdown: (e: PointerEvent) => mark(e, true),
				onPointerup: leave,
				onPointercancel: leave,
				onPointerleave: leave,
				onClick: () => options.action(cell)
			};
		}
		return {
			onPointerdown: (e: PointerEvent) => {
				if (e.button !== 0) return;
				stop();
				mark(e, true);
				pressedAt = e.timeStamp;
				cell.type === 'backspace' && repeat(cell, REPEAT_DELAY);
				options.press(cell);
			},
			onPointerup: release,
			onPointercancel: release,
			onPointerleave: leave,
			onClick: (e: MouseEvent) => {
				e.timeStamp - pressedAt > CLICK_GUARD && options.press(cell);
			}
		};
	};
};
