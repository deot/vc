/**
 * 生成给 LLM 读取的文档（llms.txt 约定）
 *
 * 用法：node scripts/llms.ts [输出目录，默认 llms] [--package]
 *
 * --package：生成随 `@deot/vc` 发布的副本（npm prepack 使用），不含 llms-full.txt，索引标注为发布版本；
 * 默认生成文档站使用的版本，索引标注为跟随 main 分支
 *
 * 输出：
 * - llms.txt：索引，按文档站分组列出每篇文档
 * - packages/<name>.md、components/<name>.md：清洗后的 README（去掉 playground 包裹、配置注释和演示样式）
 * - llms-full.txt：全部文档拼接（体量大，只适合 RAG / 检索工具；--package 时不生成）
 *
 * 文档清单唯一来源是 index.html 内联脚本中的 packageDocuments / componentGroups
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

interface Group {
	label: { zh: string; en: string };
	documents?: { label: { zh: string; en: string }; value: string }[];
	items: string[];
}

interface Doc {
	title: string;
	source: string; // 仓库内 README 路径
	output: string; // 相对输出目录的 md 路径
	description: string;
}

const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const outDir = path.resolve(root, args.find(arg => !arg.startsWith('--')) || 'llms');
const packaged = args.includes('--package');
const full = !packaged;
const { version } = JSON.parse(fs.readFileSync(path.resolve(root, 'packages/index/package.json'), 'utf-8'));
const repositoryBlob = 'https://github.com/deot/vc/blob/main/';

const fail = (message: string): never => {
	console.error(`[llms] ${message}`);
	process.exit(1);
};

const html = fs.readFileSync(path.resolve(root, 'index.html'), 'utf-8');

const loadManifest = () => {
	const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] || '';
	const end = script.indexOf('const componentName');
	if (end === -1) fail('index.html 中找不到 componentGroups 定义的结束位置（const componentName）');
	const context: Record<string, any> = {};
	vm.runInNewContext(
		`${script.slice(0, end)}\nthis.result = { packageDocuments, componentGroups };`,
		context
	);
	const { packageDocuments, componentGroups } = context.result || {};
	if (!packageDocuments?.length || !componentGroups?.length) fail('index.html 中 packageDocuments / componentGroups 为空');
	return { packageDocuments, componentGroups } as {
		packageDocuments: { label: string; value: string; source: string }[];
		componentGroups: Group[];
	};
};

const toPascal = (value: string) => value
	.split('-')
	.map(part => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
	.join('');

const read = (source: string) => {
	const file = path.resolve(root, source);
	if (!fs.existsSync(file)) fail(`文档不存在：${source}`);
	return fs.readFileSync(file, 'utf-8');
};

// 标题后的第一段正文作为描述
const getDescription = (markdown: string) => {
	const lines = markdown.split('\n');
	const start = lines.findIndex(line => /^#{1,2} /.test(line));
	const paragraph: string[] = [];
	for (const line of lines.slice(start + 1)) {
		if (!line.trim()) {
			if (paragraph.length) break;
			continue;
		}
		if (/^(#|```|:::|\||<)/.test(line)) break;
		paragraph.push(line.trim());
	}
	return paragraph.join(' ');
};

const clean = (markdown: string) => markdown
	// playground 配置注释
	.replace(/<!--\s*<config[\s\S]*?<\/config>\s*-->\n?/g, '')
	// playground 包裹
	.replace(/^:::playground.*\n/gm, '')
	.replace(/^:::\s*$\n?/gm, '')
	// 演示中的样式对理解用法没有帮助
	.replace(/\n*<style[^>]*>[\s\S]*?<\/style>\n*/g, '\n')
	.replace(/\n{3,}/g, '\n\n');

const main = () => {
	const { packageDocuments, componentGroups } = loadManifest();

	const docs = new Map<string, Doc>();
	const add = (title: string, source: string, output: string) => {
		const markdown = read(source);
		docs.set(source, { title, source, output, description: getDescription(markdown) });
	};

	packageDocuments.forEach(item => add(item.label, item.source, `packages/${item.value}.md`));
	componentGroups.forEach((group) => {
		group.documents?.forEach((item) => {
			const name = item.value.split('/').pop()!;
			add(item.label.zh, `packages/components/${name}/README.md`, `components/${name}.md`);
		});
		group.items.forEach(name => add(toPascal(name), `packages/components/${name}/README.md`, `components/${name}.md`));
	});

	// README 间链接改为输出文件间的相对链接；其他相对链接（示例文件等）改为仓库地址
	const rewriteLinks = (markdown: string, doc: Doc) => markdown.replace(
		/\]\(((?:\.\.?\/)[^)#\s]*)(#[^)\s]*)?\)/g,
		(_, href: string, hash = '') => {
			const target = path.posix.normalize(path.posix.join(path.posix.dirname(doc.source), href));
			const readme = target.endsWith('README.md') ? target : `${target.replace(/\/$/, '')}/README.md`;
			const linked = docs.get(readme);
			if (linked) {
				return `](${path.posix.relative(path.posix.dirname(doc.output), linked.output)}${hash})`;
			}
			return `](${repositoryBlob}${target}${hash})`;
		}
	);

	// 输出目录会被整体清空：不能是仓库根、它的上级或任何包目录
	if (!path.relative(outDir, root).startsWith('..') || fs.existsSync(path.resolve(outDir, 'package.json'))) {
		fail(`输出目录不安全：${outDir}`);
	}
	fs.rmSync(outDir, { recursive: true, force: true });

	const contents = new Map<string, string>();
	docs.forEach((doc) => {
		const content = `${rewriteLinks(clean(read(doc.source)), doc).trim()}\n`;
		contents.set(doc.output, content);
		const file = path.resolve(outDir, doc.output);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
	});

	const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] || '';
	const entry = (doc: Doc) => {
		// 索引里的页内锚点无意义，只保留文字
		const text = rewriteLinks(doc.description, { ...doc, output: 'llms.txt' }).replace(/\[([^\]]+)\]\(#[^)]*\)/g, '$1');
		return `- [${doc.title}](${doc.output})${text ? `: ${text}` : ''}`;
	};
	const componentDoc = (name: string) => docs.get(`packages/components/${name}/README.md`)!;

	const index = [
		'# @deot/vc',
		'',
		`> ${description}`,
		'',
		packaged
			? `版本：@deot/vc@${version}，与安装的包一致。`
			: `文档跟随 main 分支（最近发布 @deot/vc@${version}），可能包含未发布的改动；与安装版本一致的文档见 \`node_modules/@deot/vc/docs/llms.txt\``
				+ ` 或 \`https://cdn.jsdelivr.net/npm/@deot/vc@<版本>/docs/llms.txt\`。`,
		'',
		'文档语言为简体中文。每篇文档包含用法示例与 API（属性、事件、插槽、方法）表；写代码前先读对应组件的文档，不要凭其他组件库的经验猜测 API。',
		'',
		'使用约定：',
		'',
		'- 从 `@deot/vc` 按需具名导入组件（如 `import { Button } from \'@deot/vc\';`），样式随组件自动引入；'
		+ '全局注册用 `defineVcPlugin()` 或 `@deot/vc/full`、`@deot/vc/desktop`、`@deot/vc/mobile` 的 `createVcPlugin()`，见 [@deot/vc](packages/index.md)。',
		'- 桌面端组件为 `Xxx`，移动端组件为 `MXxx`（如 `Button` / `MButton`），各组件文档的「移动端」一节说明两端差异；移动端尺寸按 750 设计稿随 `--vc-rem` 缩放。',
		'- 语言、上传、文件预览等全局行为通过 `VcInstance` 配置，见 [全局配置](components/vc.md)；主题变量见各组件文档的「主题与局部覆盖」一节。',
		'',
		'## 包',
		'',
		...packageDocuments.map(item => entry(docs.get(item.source)!)),
		'',
		...componentGroups.flatMap(group => [
			`## ${group.label.zh}`,
			'',
			...(group.documents || []).map(item => entry(componentDoc(item.value.split('/').pop()!))),
			...group.items.map(name => entry(componentDoc(name))),
			''
		]),
		...(full
			? [
					'## Optional',
					'',
					'- [llms-full.txt](llms-full.txt): 以上全部文档拼接为单个文件，体量很大，只适合检索工具使用'
				]
			: [])
	].join('\n').trim();

	fs.writeFileSync(path.resolve(outDir, 'llms.txt'), `${index}\n`);
	full && fs.writeFileSync(
		path.resolve(outDir, 'llms-full.txt'),
		[...contents.values()].join('\n---\n\n')
	);

	// 自检：索引中的相对链接都要存在，清洗后不应残留 playground 语法
	const missing = [...index.matchAll(/\]\(([^)#]+)\)/g)]
		.map(match => match[1])
		.filter(href => !/^https?:/.test(href) && !fs.existsSync(path.resolve(outDir, href)));
	if (missing.length) fail(`llms.txt 链接的文件不存在：${missing.join(', ')}`);
	contents.forEach((content, output) => {
		if (/^:::|<config/m.test(content)) fail(`${output} 清洗后仍有 playground 语法`);
		const broken = [...content.matchAll(/\]\(((?:\.\.?\/)?[\w-]+(?:\/[\w-]+)*\.md)(#[^)]*)?\)/g)]
			.map(match => match[1])
			.filter(href => !fs.existsSync(path.resolve(outDir, path.dirname(output), href)));
		if (broken.length) fail(`${output} 中的文档链接不存在：${broken.join(', ')}`);
	});

	const size = (file: string) => `${(fs.statSync(path.resolve(outDir, file)).size / 1024).toFixed(0)}KB`;
	const sizes = [`llms.txt ${size('llms.txt')}`, full && `llms-full.txt ${size('llms-full.txt')}`].filter(Boolean).join('，');
	console.log(`[llms] ${docs.size} 篇文档 → ${path.relative(root, outDir)}（${sizes}）`);
};

main();
