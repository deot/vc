import './components/style';

document.body.style.fontFamily = (
	`Microsoft YaHei, 微软雅黑, Helvetica Neue, Helvetica, PingFang SC, Hiragino Sans GB, Arial, sans-serif`
);

(document.body.querySelector('#app') as HTMLElement).style.backgroundColor = 'var(--vc-background-color-lightest)';

// 设置 viewport 的内容
const metaViewport = document.querySelector('meta[name="viewport"]')!;
metaViewport.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no');

// 调试设置：收进右下角的齿轮，面板只由齿轮开合（点别处、移开都不关闭），便于连续切换
// bottom 留出 96px：不挡底栏，以及同在右下角的 BackTop / FloatButton
const style = document.createElement('style');
style.textContent = `
	.demo-toolbar {
		position: fixed;
		right: 24px;
		bottom: 96px;
		z-index: 999;
		display: flex;
		flex-direction: column;
		gap: 12px;
		align-items: flex-end;
		font-size: 12px;
		line-height: 1.5;
		color: var(--vc-foreground-color);
		pointer-events: none;
	}
	.demo-toolbar [hidden] { display: none !important; }
	.demo-toolbar button {
		padding: 0;
		margin: 0;
		font: inherit;
		color: inherit;
		cursor: pointer;
		background: none;
		border: 0;
	}
	.demo-toolbar__panel, .demo-toolbar .demo-toolbar__trigger, .demo-toolbar .demo-toolbar__perf {
		pointer-events: auto;
		background: var(--vc-background-color-lightest);
		border: 1px solid var(--vc-border-color);
		box-shadow: 0 4px 12px rgb(16 24 40 / 12%);
	}
	.demo-toolbar__panel {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 16px;
		border-radius: 12px;
	}
	.demo-toolbar__row, .demo-toolbar__footer {
		display: flex;
		gap: 16px;
		align-items: center;
		justify-content: space-between;
	}
	.demo-toolbar__footer { gap: 8px; }
	.demo-toolbar__options {
		display: flex;
		padding: 2px;
		background: var(--vc-background-color);
		border: 1px solid var(--vc-border-color);
		border-radius: 6px;
	}
	.demo-toolbar .demo-toolbar__options button { padding: 2px 8px; border-radius: 4px; }
	.demo-toolbar .demo-toolbar__options button[aria-pressed="true"] { color: #fff; background: var(--vc-color-primary); }
	.demo-toolbar .demo-toolbar__perf { padding: 4px 10px; border-radius: 14px; }
	.demo-toolbar .demo-toolbar__trigger {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
	}
`;
document.head.appendChild(style);

const toolbar = document.createElement('div');
toolbar.className = 'demo-toolbar';
toolbar.innerHTML = `
	<div class="demo-toolbar__panel" hidden></div>
	<div class="demo-toolbar__footer">
		<button type="button" class="demo-toolbar__perf" title="最长任务（点击清零）/ JS 堆" hidden></button>
		<button type="button" class="demo-toolbar__trigger" title="调试设置" aria-label="调试设置" aria-expanded="false">
			<svg
				width="18" height="18" viewBox="0 0 24 24"
				fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
			>
				<circle cx="12" cy="12" r="3" />
				<path
					d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0
						1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7
						1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1
						2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0
						1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0
						0 0-1.5 1z"
				/>
			</svg>
		</button>
	</div>
`;
document.body.appendChild(toolbar);

const panel = toolbar.querySelector<HTMLElement>('.demo-toolbar__panel')!;
const trigger = toolbar.querySelector<HTMLElement>('.demo-toolbar__trigger')!;
const pEl = toolbar.querySelector<HTMLElement>('.demo-toolbar__perf')!;

trigger.addEventListener('click', () => {
	panel.hidden = !panel.hidden;
	trigger.setAttribute('aria-expanded', `${!panel.hidden}`);
});

// 面板里的一行：左侧名称，右侧单选；返回名称元素与更新选中项的方法
const createRow = (label: string, options: Array<{ label: string; value: string }>, onSelect: (value: string) => void) => {
	const row = document.createElement('div');
	row.className = 'demo-toolbar__row';
	const labelEl = document.createElement('span');
	labelEl.textContent = label;
	const optionsEl = document.createElement('div');
	optionsEl.className = 'demo-toolbar__options';
	const buttons = options.map((option) => {
		const button = document.createElement('button');
		button.type = 'button';
		button.textContent = option.label;
		button.addEventListener('click', () => onSelect(option.value));
		return button;
	});
	optionsEl.append(...buttons);
	row.append(labelEl, optionsEl);
	panel.appendChild(row);
	return {
		labelEl,
		setValue: (value: string | null) => {
			buttons.forEach((button, index) => button.setAttribute('aria-pressed', `${options[index].value === value}`));
		}
	};
};

// 设置主题：选中项跟随 body 上的属性，示例自己切换主题时也一致
const THEME_KEY = 'data-vc-theme';
const themeRow = createRow(
	'主题',
	[{ label: '亮', value: 'light' }, { label: '暗', value: 'dark' }],
	value => document.body.setAttribute(THEME_KEY, value)
);
new MutationObserver(() => themeRow.setValue(document.body.getAttribute(THEME_KEY)))
	.observe(document.body, { attributes: true, attributeFilter: [THEME_KEY] });
document.body.setAttribute(THEME_KEY, 'light');

// 页面底色与文字色是否使用主题变量
const setVars = (value: string) => {
	const isSet = value === 'set';
	document.body.style.background = isSet ? 'var(--vc-background-color)' : '';
	document.body.style.color = isSet ? 'var(--vc-foreground-color)' : '';
	varsRow.setValue(value);
};
const varsRow = createRow('页面变量', [{ label: '使用', value: 'set' }, { label: '不使用', value: 'unset' }], setVars);
setVars('set');

// 切换移动端的 --vc-rem（750 稿 1 单位的长度）：
// auto 为库的默认值（随视口，480 宽封顶）；375 / 414 / 480 为对应屏宽下的尺寸；
// 1px 放大一倍，便于找出没有跟随缩放的写死 px
let rem = 'auto';
const renderRem = () => {
	const px = getComputedStyle(document.documentElement).getPropertyValue('--vc-rem').trim();
	remRow.labelEl.textContent = `rem（${px}）`;
	remRow.setValue(rem);
};
const remRow = createRow(
	'rem',
	[
		{ label: '自动', value: 'auto' },
		{ label: '375', value: '0.5px' },
		{ label: '414', value: '0.552px' },
		{ label: '480', value: '0.64px' },
		{ label: '1px', value: '1px' }
	],
	(value) => {
		rem = value;
		value === 'auto'
			? document.documentElement.style.removeProperty('--vc-rem')
			: document.documentElement.style.setProperty('--vc-rem', value);
		renderRem();
	}
);
remRow.labelEl.title = '移动端 --vc-rem（750 稿）';
// auto 时的取值随视口变化
window.addEventListener('resize', () => rem === 'auto' && renderRem());
renderRem();

// 性能读数（Chrome）：最长任务（点击清零）与 JS 堆，用于观察 demo 中的卡顿与内存
// 默认不开启，避免给所有 demo 带来常驻的观察与每秒刷新；需要的 demo 调用 window.$perf.observe()，卸载时 disconnect()
let longTask = 0;

const renderPerf = () => {
	const memory = (performance as any).memory;
	const heap = memory ? `${Math.round(memory.usedJSHeapSize / 1048576)}MB` : '-';
	const text = `longtask: ${longTask}ms · heap: ${heap}`;
	// 只在文字变化时写入：数字不变时不触发样式计算与重绘
	pEl.textContent !== text && (pEl.textContent = text);
};

// 观察中时为停止函数
let stop: (() => void) | null = null;

const perf = {
	// 开始观察：长任务与每秒刷新的 JS 堆，并在齿轮旁显示读数
	observe() {
		if (stop) return;
		let observer: PerformanceObserver | undefined;
		try {
			observer = new PerformanceObserver((list) => {
				list.getEntries().forEach((entry) => {
					longTask = Math.max(longTask, Math.round(entry.duration));
				});
				renderPerf();
			});
			observer.observe({ type: 'longtask' });
		} catch {
			// 不支持 longtask 的浏览器只显示 JS 堆
		}
		const timer = setInterval(renderPerf, 1000);
		pEl.hidden = false;
		stop = () => {
			observer?.disconnect();
			clearInterval(timer);
			pEl.hidden = true;
			stop = null;
		};
		perf.reset();
	},
	disconnect() {
		stop?.();
	},
	// 清零最长任务：点击按钮，或在 demo 里调用（如切页前）
	reset() {
		longTask = 0;
		renderPerf();
	}
};

pEl.addEventListener('click', perf.reset);

declare global {
	interface Window {
		$perf: typeof perf;
	}
}
window.$perf = perf;
