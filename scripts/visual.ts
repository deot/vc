/**
 * 样式回归检查：同一台机器上分别打开改动前后的全部示例，逐页对比亮色与暗色的截图
 *
 * 用法：node scripts/visual.ts [--base <提交>] [--filter <正则>] [--force]
 *
 * --base：改动前的版本，默认 HEAD，即检查工作区未提交的改动
 * --filter：只检查匹配的示例，如 "button|table/index"
 * --force：没有影响样式的改动时也检查
 *
 * 不保存截图基线：字体与渲染随机器变化，基线会经常失效；两个版本在同一环境截图才可比。
 * 有差异不算失败（样式改动多是有意的），由人看报告确认。
 *
 * 输出到 visual/：report.md 与每处差异的对比图（改动前 | 改动后 | 差异位置）；在 GitHub Actions 中同时写入 job summary
 */
import { execFileSync, spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import puppeteer from 'puppeteer';
import type { Browser, Page } from 'puppeteer';

const { values: options } = parseArgs({
	options: {
		base: { type: 'string', default: 'HEAD' },
		filter: { type: 'string', default: '' },
		force: { type: 'boolean', default: false }
	}
});

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.resolve(root, 'visual');
const THEMES = ['light', 'dark'] as const;
// 过长的页面只比较前面一段
const MAX_HEIGHT = 5000;
// 每页最多截几次：加载慢、含定时器的示例一次可能对不上
const ATTEMPTS = 3;

type Theme = typeof THEMES[number];
type Status = 'same' | 'changed' | 'unstable' | 'error';
interface Result {
	name: string;
	theme: Theme;
	status: Status;
	pixels?: number;
	message?: string;
}

const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf-8' }).trim();

// 影响示例外观的文件：组件与依赖，不含测试和文档
const hasRelevantChanges = (base: string) => {
	const scope = ['packages', 'pnpm-lock.yaml', ':!**/__tests__/**', ':!**/*.md', ':!**/package.json'];
	return !!git('diff', '--name-only', base, '--', ...scope)
		|| !!git('ls-files', '--others', '--exclude-standard', '--', ...scope);
};

const getExamples = (cwd: string) => {
	const directory = path.join(cwd, 'packages');
	return new Set(fs.readdirSync(directory, { recursive: true, encoding: 'utf-8' })
		.filter(file => /^[^/]+(\/[^/]+)?\/examples\/[^/]+\.vue$/.test(file))
		.map(file => file.replace('/examples/', '/').replace(/\.vue$/, '')));
};

const startServer = (cwd: string) => new Promise<{ url: string; process: ChildProcess }>((resolve, reject) => {
	const child = spawn('npm', ['run', 'dev'], { cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
	let output = '';
	const handleData = (data: Buffer) => {
		// eslint-disable-next-line no-control-regex
		output += data.toString().replace(/\u001B\[[\d;]*m/g, '');
		const url = output.match(/Local:\s+(http:\S+)/)?.[1];
		url && resolve({ url, process: child });
	};
	child.stdout.on('data', handleData);
	child.stderr.on('data', handleData);
	child.on('exit', () => reject(new Error(`开发服务器启动失败：${cwd}\n${output.slice(-2000)}`)));
});

// npm 会再启动子进程，按进程组结束
const stopServer = (child: ChildProcess) => {
	try {
		process.kill(-child.pid!);
	} catch {
		// 已退出
	}
};

const createPage = async (browser: Browser) => {
	// 各用一个窗口：同一窗口的后台标签页不执行 requestAnimationFrame
	const page = await (await browser.createBrowserContext()).newPage();
	// 随机数与起始时间固定，时间照常流逝
	await page.evaluateOnNewDocument(() => {
		let seed = 7;
		Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
		const offset = new Date(2026, 0, 15, 10).getTime() - Date.now();
		const now = Date.now.bind(Date);
		const NativeDate = Date;
		window.Date = new Proxy(NativeDate, {
			construct: (target, args) => args.length ? Reflect.construct(target, args) : new target(now() + offset),
			apply: () => new NativeDate(now() + offset).toString(),
			get: (target, key) => key === 'now' ? () => now() + offset : Reflect.get(target, key)
		});
	});
	return page;
};

const capture = async (page: Page, url: string, name: string, delay: number) => {
	const isMobile = /(?:^|[/-])mobile/.test(name);
	await page.setViewport(isMobile ? { width: 375, height: 812 } : { width: 1280, height: 900 });
	await page.goto(`${url}${name}.html`, { waitUntil: 'load' });
	await page.waitForNetworkIdle({ idleTime: 200, timeout: 5000 }).catch(() => {});
	await page.addStyleTag({
		content: `
			*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }
			/* packages/preload.ts 的调试设置：性能读数每次不同；body > button 为旧提交里的写法 */
			.demo-toolbar, body > button { display: none !important; }
		`
	});

	await new Promise(resolve => setTimeout(resolve, delay));
	const shots = {} as Record<Theme, string>;
	for (const theme of THEMES) {
		const height = await page.evaluate((value) => {
			document.body.setAttribute('data-vc-theme', value);
			return new Promise<number>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
				resolve(document.documentElement.scrollHeight);
			})));
		}, theme);
		shots[theme] = await page.screenshot({
			encoding: 'base64',
			captureBeyondViewport: true,
			clip: { x: 0, y: 0, width: isMobile ? 375 : 1280, height: Math.min(Math.max(height, 100), MAX_HEIGHT) }
		});
	}
	return shots;
};

// 在页面里解码比较；有差异时拼出「改动前 | 改动后 | 差异位置」
const compare = (page: Page, before: string, after: string) => page.evaluate(async (sources) => {
	// 不用 Image.decode()：页面在后台时可能一直等不到结果
	const images = await Promise.all(sources.map(async source => (
		createImageBitmap(await (await fetch(`data:image/png;base64,${source}`)).blob())
	)));
	const width = Math.max(...images.map(image => image.width));
	const height = Math.max(...images.map(image => image.height));
	const canvas = Object.assign(document.createElement('canvas'), { width: width * 3, height });
	const context = canvas.getContext('2d', { willReadFrequently: true })!;
	context.fillStyle = '#fff';
	context.fillRect(0, 0, width * 3, height);
	images.forEach((image, index) => context.drawImage(image, width * index, 0));
	const [a, b] = [0, 1].map(index => context.getImageData(width * index, 0, width, height).data);
	const mask = context.createImageData(width, height);
	let pixels = 0;
	for (let i = 0; i < a.length; i += 4) {
		const isDifferent = [0, 1, 2].some(channel => Math.abs(a[i + channel] - b[i + channel]) > 2);
		isDifferent && pixels++;
		mask.data.set(isDifferent ? [255, 0, 80, 255] : [a[i], a[i + 1], a[i + 2], 40], i);
	}
	context.putImageData(mask, width * 2, 0);
	return { pixels, image: pixels ? canvas.toDataURL('image/png').split(',')[1] : '' };
}, [before, after]);

const check = async (pages: { base: Page; head: Page; tool: Page }, urls: { base: string; head: string }, name: string) => {
	const shots = {
		base: { light: [] as string[], dark: [] as string[] },
		head: { light: [] as string[], dark: [] as string[] }
	};
	const isMatched = (theme: Theme) => shots.base[theme].some(shot => shots.head[theme].includes(shot));
	for (let attempt = 0; attempt < ATTEMPTS && !THEMES.every(isMatched); attempt++) {
		const [base, head] = await Promise.all([
			capture(pages.base, urls.base, name, 200 + attempt * 600),
			capture(pages.head, urls.head, name, 200 + attempt * 600)
		]);
		for (const theme of THEMES) {
			shots.base[theme].push(base[theme]);
			shots.head[theme].push(head[theme]);
		}
	}
	const results: Result[] = [];
	for (const theme of THEMES) {
		const { [theme]: base } = shots.base;
		const { [theme]: head } = shots.head;
		if (isMatched(theme)) {
			results.push({ name, theme, status: 'same' });
			continue;
		}
		const { pixels, image } = await compare(pages.tool, base.at(-1)!, head.at(-1)!);
		// 同一版本每次截图都不同（时钟、轮播等），无法判断
		const isStable = new Set(base.slice(1)).size === 1 && new Set(head.slice(1)).size === 1;
		const status = !pixels ? 'same' : isStable ? 'changed' : 'unstable';
		if (status === 'changed') {
			fs.writeFileSync(path.join(outDir, `${name.replaceAll('/', '__')}.${theme}.png`), Buffer.from(image, 'base64'));
		}
		results.push({ name, theme, status, pixels });
	}
	return results;
};

const createReport = (base: string, results: Result[], added: string[], removed: string[]) => {
	const byStatus = (status: Status) => results.filter(result => result.status === status);
	const changed = byStatus('changed').sort((a, b) => b.pixels! - a.pixels!);
	const list = (title: string, items: string[]) => items.length
		? [`<details><summary>${title}（${items.length}）</summary>\n`, ...items.map(item => `- ${item}`), '\n</details>\n']
		: [];
	const format = ({ name, theme, message }: Result) => `\`${name}\` ${theme === 'dark' ? '暗色' : '亮色'}${message ? `：${message}` : ''}`;
	return [
		'## 样式回归检查\n',
		`与 \`${base}\` 对比 ${new Set(results.map(result => result.name)).size} 个示例的亮色与暗色：`
		+ `**${new Set(changed.map(result => result.name)).size} 个示例有变化**。\n`,
		...(changed.length
			? [
					'| 示例 | 主题 | 不同的像素 |',
					'| --- | --- | --- |',
					...changed.map(({ name, theme, pixels }) => `| \`${name}\` | ${theme === 'dark' ? '暗色' : '亮色'} | ${pixels} |`),
					'\n对比图（改动前 \\| 改动后 \\| 差异位置）在 `visual` 产物中，请确认是否符合预期。\n'
				]
			: []),
		...list('截图不稳定，未比较', byStatus('unstable').map(format)),
		...list('打开失败', byStatus('error').map(format)),
		...list('新增的示例', added.map(name => `\`${name}\``)),
		...list('移除的示例', removed.map(name => `\`${name}\``))
	].join('\n');
};

const run = async (base: string) => {
	const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-visual-'));
	const baseDir = path.join(workDir, 'base');
	const servers: ChildProcess[] = [];
	let browser: Browser | undefined;
	const cleanup = async () => {
		await browser?.close().catch(() => {});
		servers.splice(0).forEach(stopServer);
		fs.existsSync(baseDir) && git('worktree', 'remove', '--force', baseDir);
		fs.rmSync(workDir, { recursive: true, force: true });
	};
	const handleSignal = () => cleanup().finally(() => process.exit(130));
	process.once('SIGINT', handleSignal);
	process.once('SIGTERM', handleSignal);

	try {
		git('worktree', 'add', '--detach', baseDir, base);
		execFileSync('pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--ignore-scripts'], { cwd: baseDir, stdio: 'inherit' });

		// 依次启动：同时启动会抢同一个端口
		const urls = { base: '', head: '' };
		for (const [key, cwd] of [['base', baseDir], ['head', root]] as const) {
			const server = await startServer(cwd);
			servers.push(server.process);
			urls[key] = server.url;
		}

		const examples = { base: getExamples(baseDir), head: getExamples(root) };
		const filter = new RegExp(options.filter);
		const names = [...examples.head].filter(name => filter.test(name)).sort();
		const queue = names.filter(name => examples.base.has(name));
		const added = names.filter(name => !examples.base.has(name));
		const removed = [...examples.base].filter(name => filter.test(name) && !examples.head.has(name)).sort();

		browser = await puppeteer.launch({
			protocolTimeout: 30_000,
			// 只访问本机：外部图片加载快慢不一，一律失败才可比
			args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost']
		});
		const createPages = async () => {
			const [basePage, headPage, tool] = await Promise.all([createPage(browser!), createPage(browser!), browser!.newPage()]);
			return { base: basePage, head: headPage, tool };
		};
		// 预热：开发服务器首次遇到依赖时会预构建并刷新页面，先打开引用全部组件的示例
		const warmup = await createPages();
		await Promise.all((['base', 'head'] as const).map(async (key) => {
			await warmup[key].goto(`${urls[key]}components/theme/theme-audit.html`, { timeout: 120_000 }).catch(() => {});
			await warmup[key].waitForNetworkIdle({ idleTime: 2000, timeout: 60_000 }).catch(() => {});
		}));
		await Promise.all(Object.values(warmup).map(page => page.close()));

		const results: Result[] = [];
		const total = queue.length;
		await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, async () => {
			const pages = await createPages();
			for (let name = queue.shift(); name; name = queue.shift()) {
				try {
					results.push(...await check(pages, urls, name));
				} catch (error) {
					results.push({ name, theme: 'light', status: 'error', message: (error as Error).message.split('\n')[0] });
				}
				const done = total - queue.length;
				done % 50 === 0 && console.log(`${done} / ${total}`);
			}
		}));
		results.sort((a, b) => a.name.localeCompare(b.name));
		return createReport(options.base, results, added, removed);
	} finally {
		process.off('SIGINT', handleSignal);
		process.off('SIGTERM', handleSignal);
		await cleanup();
	}
};

const base = git('rev-parse', '--verify', `${options.base}^{commit}`);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const report = options.force || hasRelevantChanges(base)
	? await run(base)
	: `## 样式回归检查\n\n与 \`${options.base}\` 相比没有影响样式的改动，已跳过。\n`;
fs.writeFileSync(path.join(outDir, 'report.md'), report);
process.env.GITHUB_STEP_SUMMARY && fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
console.log(`\n${report}\n报告：${path.relative(process.cwd(), outDir) || '.'}/report.md`);
