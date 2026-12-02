import fs from 'node:fs';
import path from 'node:path';
import { mergeConfig } from 'vite';
import vue from '@deot/dev-vue';
import { modules, shared } from '@deot/dev-builder';

const { useVue, packageSourceDir } = JSON.parse(decodeURIComponent(process.env.BUILD_OPTIONS || '{}'));

/**
 * 按需入口唯一来源：components/index.ts 中的 `export * from './x'` 与 `'./x/index.m'`
 * 新增组件只需改 index.ts
 * @returns 入口名 → 源码路径（相对包目录）
 */
const getEntry = () => {
	const entry: Record<string, string> = { index: 'index.ts' };
	const file = path.resolve(packageSourceDir || '', 'index.ts');
	if (!packageSourceDir || !fs.existsSync(file)) return entry;

	const source = fs.readFileSync(file, 'utf-8');
	for (const [, name] of source.matchAll(/^export \* from '\.\/([a-z-]+(?:\/index\.m)?)';$/gm)) {
		const key = name.includes('/') ? name : `${name}/index`;
		entry[key] = `${key}.ts`;
	}
	return entry;
};

// 未命中 --modules-package 的包会忽略 modules()
export default mergeConfig(useVue ? mergeConfig(shared(), vue) : shared(), {
	plugins: [
		modules({
			entry: getEntry(),
			commonStyles: ['style/variables.scss', 'style/reset.scss'],
			legacy: true
		})
	]
});
