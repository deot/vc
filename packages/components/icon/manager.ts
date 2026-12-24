import { VcError } from '../vc/error';

const svgReg = /.*<svg>(.*)<\/svg>.*/g;
const basicReg = /.*id="icon-([^"]+).*viewBox="([^"]+)(.*)/g;
const symbolReg = /<symbol.*?<\/symbol>/gi;
const pathReg = /<path.*?<\/path>/gi;
const fillReg = /fill="[^"]/;
const basicUrl = '//at.alicdn.com/t/c/font_5263618_5g59pt2h0un.js';
const prefix = '@deot/vc-icon:';
const IS_DEV = process.env.NODE_ENV === 'development';

// 开发环境：图标等待多久仍没有加载，视为名称写错（留出时间给随后才开始加载的图标集）
const MISSING_DELAY = 1000;

const IS_SERVER = typeof document === 'undefined';

/**
 * 取最后一个非空的属性值（取到下一个引号或结尾），不存在时返回原字符串
 * 结果与 str.replace(/.*key="([^"]+).*\/g, '$1') 一致，但避免了 `.*` 的回溯：
 * 匹配失败时会从每个位置重试，长 path 上为 O(n²)
 * @param str 单个 path 字符串
 * @param key 属性名
 * @returns 属性值
 */
// 图标中的一条 path：fill 为空字符串时继承文字颜色
export type IconPath = { d: string; fill: string };

const getAttr = (str: string, key: string) => {
	const token = `${key}="`;
	let index = str.lastIndexOf(token);
	while (index !== -1) {
		const start = index + token.length;
		// 空值（如 fill=""）继续向前找
		if (start < str.length && str[start] !== '"') {
			const end = str.indexOf('"', start);
			return str.slice(start, end === -1 ? str.length : end);
		}
		index = index === 0 ? -1 : str.lastIndexOf(token, index - 1);
	}
	return str;
};

class Manager {
	icons: { [key: string]: { viewBox: string; path: IconPath[] } } = {};

	events: { [key: string]: Function[] } = {};

	sourceStatus: { [key: string]: Promise<void> } = {};

	basicStatus?: Promise<void>;

	// 进行中的图标集加载数
	loading = 0;

	// 是否有图标集加载失败：失败时无法判断名称是否存在
	private failed = false;

	// 已提示过不存在的 type
	private warned = new Set<string>();

	private missingTimer?: ReturnType<typeof setTimeout>;

	constructor() {
		/**
		 * 初始化加载, Storage.version设置问题需要使用异步
		 */
		setTimeout(() => {
			this.basicStatus = this.load(basicUrl);
		}, 0);
	}

	load(url: string): Promise<void> {
		if (url in this.sourceStatus) return this.sourceStatus[url];

		this.loading++;
		this.sourceStatus[url] = new Promise<void>((resolve, reject) => {
			(async () => {
				try {
					if (IS_SERVER || !/.js$/.test(url)) {
						return reject(new VcError('icon', 'invaild url'));
					}
					const key = `${prefix}${url}`;

					const cache = window.localStorage.getItem(key);
					let icons = JSON.parse(cache || '""') as typeof IconManager['icons'];

					/* istanbul ignore next -- @preserve */
					if (!icons) {
						const data = await new Promise<string>((resolve$, reject$) => {
							const request = new XMLHttpRequest();
							request.onreadystatechange = () => {
								if (request.readyState !== 4) return;
								if (request.status >= 200 && request.status <= 400) {
									resolve$(request.responseText || request.response);
								} else {
									// 请求失败也要结束加载：否则加载计数不归零，等待上限一直不生效
									reject$(`load ${url} failed (${request.status})`);
								}
							};
							request.open('GET', `${window.location.protocol.replace(/[^:]+/, 'https')}${url}`);
							request.send();
						});

						// 等待解析
						icons = await this.parser(data, url);

						try {
							window.localStorage.setItem(key, JSON.stringify(icons));
						} catch {
							// 内存溢出，删除老缓存, 延迟3秒清理，重新设置
							setTimeout(() => {
								this.clearResource();
								// 如果还存在溢出，项目内自行处理吧
								window.localStorage.setItem(key, JSON.stringify(icons));
							}, 3000);
						}
					}

					// 重构图标
					this.icons = {
						...this.icons,
						...icons,
					};
					// 执行
					Object.keys(this.events).forEach((type) => {
						const fns = this.events[type];
						if (this.icons[type] && fns) {
							fns.forEach((fn: Function) => fn());
							delete this.events[type];
						}
					});

					// 结束
					resolve();
				} catch (e) {
					/* istanbul ignore next -- @preserve */
					reject(new VcError('icon', e));
				}
			})();
		});

		// 加载结束（成功或失败）：图标集都已加载完时，检查仍在等待的 type
		const settle = () => {
			this.loading--;
			/* istanbul ignore else -- @preserve */
			if (!IS_SERVER) {
				Object.keys(this.events).forEach((type) => {
					this.limit(type) && new VcError('icon', `${type} nonexistent`);
				});
				this.checkMissing();
			}
		};
		this.sourceStatus[url].then(settle, () => {
			this.failed = true;
			settle();
		});
		return this.sourceStatus[url];
	}

	parser(svgStr: string, url: string): Promise<typeof IconManager['icons']> {
		return new Promise((resolve, reject) => {
			const icons = {};
			setTimeout(() => {
				try {
					/* istanbul ignore next -- @preserve */
					IS_DEV && console.time(url);
					svgStr.replace(svgReg, '$1')?.match(symbolReg)?.forEach(
						(i: string) => i.replace(basicReg, (_: string, ...args: any[]): string => {
							const [$1, $2, $3] = args;
							// 每个 symbol 只判断一次：symbol 内没有 fill 时，所有 path 的 fill 都为 ''
							const hasFill = fillReg.test($3);
							icons[`${$1}`] = {
								viewBox: $2,
								path: $3?.match(pathReg)?.map((j: string) => ({
									d: getAttr(j, 'd'),
									// path 自身没有 fill 时为整个 path 字符串（保持原有结果）
									fill: hasFill ? getAttr(j, 'fill') : ''
								}))
							};
							return '';
						})
					);
					/* istanbul ignore next -- @preserve */
					IS_DEV && console.timeEnd(url);
					resolve(icons);
				} catch (e) {
					/* istanbul ignore next -- @preserve */
					reject(new VcError('icon', e));
				}
			}, 0);
		});
	}

	on(type?: string, fn?: Function) {
		/* istanbul ignore next -- @preserve */
		if (typeof type !== 'string' || typeof fn !== 'function') return this;

		/* istanbul ignore else -- @preserve */
		if (this.limit(type) && !IS_SERVER) {
			throw new VcError('icon', `${type} nonexistent`);
		}

		(this.events[type] = this.events[type] || []).push(fn);
		this.checkMissing();

		return this;
	}

	/**
	 * 开发环境提示：图标集都已加载完，仍有挂载中的图标在等待的 type，每个 type 只提示一次
	 * 加载中不判断，加载结束时会再次调用
	 */
	private checkMissing() {
		if (process.env.NODE_ENV !== 'development' || IS_SERVER || this.missingTimer) return;
		this.missingTimer = setTimeout(() => {
			this.missingTimer = undefined;
			if (!this.basicStatus || this.loading > 0 || this.failed) return;
			Object.keys(this.events).forEach((type) => {
				if (!this.events[type]?.length || this.warned.has(type)) return;
				this.warned.add(type);
				new VcError('icon', `图标「${type}」不存在，请检查名称，或确认它所在的图标集已加载`);
			});
		}, MISSING_DELAY);
	}

	/**
	 * 等待队列上限：超出时清空该 type 的等待队列
	 * - 客户端: Icon 卸载或切换 type 时会 off, 队列长度即当前仍挂载且在等待该 type 的图标数,
	 *   图标集都已加载完时仍有 100 个图标在等待同一 type 基本意味着该 type 不存在(如拼写错误或未加载对应图标集), 由调用方提示;
	 *   图标集加载中(含基础图标集尚未开始加载)时不判定: 长列表首屏会有大量同一 type 的图标同时等待, 加载结束时再检查
	 * - 服务端: 图标不会加载且不执行卸载钩子, 单例上的队列会跨请求累积, 这里清空以限制内存
	 * @param type 图标类型
	 * @returns 是否超出上限
	 */
	private limit(type: string) {
		const loading = !this.basicStatus || this.loading > 0;
		if ((this.events[type]?.length || 0) < 100 || (!IS_SERVER && loading)) return false;
		delete this.events[type];
		return true;
	}

	off(type?: string, fn?: Function) {
		/* istanbul ignore next -- @preserve */
		if (typeof type !== 'string' || typeof fn !== 'function') return this;

		this.events[type] = this.events[type]?.filter((i: Function) => i != fn);

		return this;
	}

	/* istanbul ignore next -- @preserve */
	private clearResource() {
		const needs = Object.keys(this.sourceStatus);
		Object.keys(window.localStorage).forEach((item) => {
			if (item.includes(prefix)) {
				const key = item.split(prefix).pop();
				key && !needs.includes(key)
				&& window.localStorage.removeItem(item); // 这里需要使用localStorage
			}
		});
	}
}

export const IconManager = new Manager();
