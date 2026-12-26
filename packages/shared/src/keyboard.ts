export type KeyboardHandler = (event: KeyboardEvent) => boolean | void;

// 可编辑元素（输入框、下拉原生控件、可编辑区域）：键盘处理遇到它们时通常让出按键
export const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/**
 * 事件目标是否在可编辑元素里（见 EDITABLE_SELECTOR）
 * @param target 事件目标
 * @returns 是否可编辑
 */
export const isEditableTarget = (target: EventTarget | null) => !!(target as Element | null)?.closest?.(EDITABLE_SELECTOR);

type Subscription = {
	key?: string;
	handler: KeyboardHandler;
	isActive: boolean;
};
const modifiers = ['ctrl', 'shift', 'alt', 'meta'] as const;

// 系统的主修饰键：苹果设备为 Cmd，其它为 Ctrl
const getMod = () => (/mac|iphone|ipad|ipod/i.test(navigator.platform) ? 'meta' : 'ctrl');

// 组合键的写法 → 修饰键与主键；最后一段为空表示加号
const parse = (key: string) => {
	const parts = key.split('+').map(part => part === ' ' ? part : part.trim());
	const value = parts.pop() || '+';
	return { parts, value };
};

const ARIA_NAMES: Record<string, string> = { 'ctrl': 'Control', 'shift': 'Shift', 'alt': 'Alt', 'meta': 'Meta', ' ': 'Space', '+': 'Plus' };

/**
 * 组合键 → aria-keyshortcuts 的写法；mod 因系统而异，两种都列出，服务端与客户端一致
 * @param key 按键组合，写法同 Keyboard.on
 * @returns 如 mod+b → Meta+B Control+B
 */
export const toAriaKeyShortcuts = (key: string) => {
	const { parts, value } = parse(key);
	const keys = parts.filter(Boolean).map(it => it.toLowerCase());
	const format = (mod: string) => [
		...keys.map(it => ARIA_NAMES[it === 'mod' ? mod : it]),
		ARIA_NAMES[value.toLowerCase()] || (value.length === 1 ? value.toUpperCase() : value)
	].join('+');
	return keys.includes('mod') ? `${format('meta')} ${format('ctrl')}` : format('');
};

class KeyboardManager {
	private subscriptions: Subscription[] = [];

	private matches(key: string, event: KeyboardEvent) {
		const { parts, value } = parse(key.toLowerCase());
		parts.includes('mod') && parts.push(getMod());
		return value === event.key.toLowerCase()
			&& modifiers.every((modifier) => {
				const pressed = parts.includes(modifier) || value === (modifier === 'ctrl' ? 'control' : modifier);
				return event[`${modifier}Key`] === pressed;
			});
	}

	private dispatch = (event: KeyboardEvent) => {
		for (const subscription of [...this.subscriptions].reverse()) {
			if (!subscription.isActive) continue;
			if (subscription.key && !this.matches(subscription.key, event)) continue;
			if (subscription.handler(event) === true) {
				event.preventDefault();
				event.stopImmediatePropagation();
				break;
			}
		}
	};

	on(handler: KeyboardHandler): () => void;
	on(key: string, handler: KeyboardHandler): () => void;
	/**
	 * 注册键盘监听。
	 * @param keyOrHandler 按键组合或原生事件回调；组合里的 mod 在苹果设备上为 Cmd，其它为 Ctrl
	 * @param handler 按键组合对应的回调
	 * @returns 取消本次注册的函数
	 */
	on(keyOrHandler: string | KeyboardHandler, handler?: KeyboardHandler) {
		const subscription: Subscription = {
			key: typeof keyOrHandler === 'string' ? keyOrHandler : undefined,
			handler: typeof keyOrHandler === 'function' ? keyOrHandler : handler!,
			isActive: true
		};
		if (!this.subscriptions.length && typeof document !== 'undefined') {
			document.addEventListener('keydown', this.dispatch, true);
		}
		this.subscriptions.push(subscription);
		return () => this.remove(subscription);
	}

	/**
	 * 恢复回调的全部订阅，不改变 DOM 焦点和分发顺序。
	 * @param handler 已注册的回调
	 */
	focus(handler: KeyboardHandler) {
		for (const subscription of this.subscriptions) {
			if (subscription.handler === handler) subscription.isActive = true;
		}
	}

	/**
	 * 暂停回调的全部订阅，不移除注册或改变 DOM 焦点。
	 * @param handler 已注册的回调
	 */
	blur(handler: KeyboardHandler) {
		for (const subscription of this.subscriptions) {
			if (subscription.handler === handler) subscription.isActive = false;
		}
	}

	private remove(subscription: Subscription) {
		const index = this.subscriptions.indexOf(subscription);
		if (index === -1) return;
		subscription.isActive = false;
		this.subscriptions.splice(index, 1);
		if (!this.subscriptions.length && typeof document !== 'undefined') {
			document.removeEventListener('keydown', this.dispatch, true);
		}
	}

	off(handler: KeyboardHandler): void;
	off(key: string, handler: KeyboardHandler): void;
	/**
	 * 移除匹配的键盘监听。
	 * @param keyOrHandler 按键组合或原生事件回调
	 * @param handler 按键组合对应的回调
	 */
	off(keyOrHandler: string | KeyboardHandler, handler?: KeyboardHandler) {
		const key = typeof keyOrHandler === 'string' ? keyOrHandler : undefined;
		const callback = typeof keyOrHandler === 'function' ? keyOrHandler : handler;

		this.subscriptions.filter(item => (key === undefined || item.key === key) && item.handler === callback)
			.forEach(subscription => this.remove(subscription));
	}
}

export const Keyboard = new KeyboardManager();
