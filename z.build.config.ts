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

// 标记可以丢弃的顶层调用，只引入一个组件时不会带上同一入口的其它组件
// @vitejs/plugin-vue-jsx 只标记 .tsx 里的 defineComponent；自定义的工厂函数在定义处写 @__NO_SIDE_EFFECTS__
const pure = () => ({
	name: 'vc-pure',
	enforce: 'pre' as const,
	transform: {
		filter: { id: /\.tsx?$/, code: /\b(?:defineComponent|Object\.assign|new Portal)\b/ },
		handler: (code: string) => ({
			code: code.replace(
				/^((?:export )?const [\w$]+(?:: [^=\n]+)? = )(?=(?:defineComponent|Object\.assign|new Portal)\b)/gm,
				'$1/* @__PURE__ */ '
			),
			map: null
		})
	}
});

// 未命中 --modules-package 的包会忽略 modules()
export default mergeConfig(useVue ? mergeConfig(shared(), vue) : shared(), {
	plugins: [
		pure(),
		modules({
			entry: getEntry(),
			commonStyles: ['style/variables.scss', 'style/reset.scss'],
			legacy: true
		})
	]
});
