## AI 编码助手

让 Claude Code、Codex、Cursor、Copilot 等 AI 编码助手在写代码前读取 `@deot/vc` 的文档，按文档中的属性、事件和插槽生成代码。

### 为什么需要

模型的训练数据有时效，且很少包含 `@deot/vc`。不提供文档时，助手常按其他组件库的经验推测 API，例如写出不存在的属性、用错事件参数，或混用桌面端与移动端组件。

为此提供了一套遵循 [llms.txt](https://llmstxt.org/) 约定的 Markdown 文档：`llms.txt` 是索引，列出每篇文档及其简介；每个组件对应一篇 Markdown，包含用法示例与 API 表。助手先读索引，再按需读取用到的组件文档。

### 文档地址

| 资源 | 地址 | 适用场景 |
| --- | --- | --- |
| 包内文档（推荐） | `node_modules/@deot/vc/docs/llms.txt` | 能读取项目文件的助手；与安装的版本一致，可离线使用 |
| 指定版本的在线文档 | `https://cdn.jsdelivr.net/npm/@deot/vc@<版本>/docs/llms.txt` | 无法读取 `node_modules` 的在线对话，或引用在线文档的功能 |
| 最新的在线文档 | [https://deot.github.io/vc/llms.txt](https://deot.github.io/vc/llms.txt) | 跟随 main 分支，可能领先于已发布版本 |
| 单个组件 | `https://deot.github.io/vc/components/<组件>.md`，如 [button.md](https://deot.github.io/vc/components/button.md) | 只需要某个组件的文档 |
| 全部文档合并 | [https://deot.github.io/vc/llms-full.txt](https://deot.github.io/vc/llms-full.txt) | 仅供检索、向量化等工具使用，见 [常见问题](#常见问题) |

包内文档随 `@deot/vc` 发布；只安装 `@deot/vc-components` 等子包时没有这份文档，可改用指定版本的在线文档。组件名称与文档站地址一致，如 `/components/date-picker` 对应 `date-picker.md`。

### 配置助手

在项目的规则文件中写入下面的提示词，助手每次对话都会遵循：

```md
本项目使用 @deot/vc（Vue 3 组件库）。编写或修改用到它的代码前，先读 node_modules/@deot/vc/docs/llms.txt，再读其中链接的对应组件文档；属性、事件、插槽和默认值以文档为准，不要按其他组件库的经验推测。
```

无法读取 `node_modules` 时，把路径换成指定版本的在线地址，并将版本号改为项目中安装的版本：

```md
本项目使用 @deot/vc@1.3.0（Vue 3 组件库）。编写或修改用到它的代码前，先读 https://cdn.jsdelivr.net/npm/@deot/vc@1.3.0/docs/llms.txt，再读其中链接的对应组件文档；属性、事件、插槽和默认值以文档为准，不要按其他组件库的经验推测。
```

| 工具 | 规则文件 |
| --- | --- |
| Claude Code | 项目根目录的 `CLAUDE.md`；已有 `AGENTS.md` 时，可在 `CLAUDE.md` 中写 `@AGENTS.md` 引用 |
| Codex | 项目根目录的 `AGENTS.md` |
| Cursor | `.cursor/rules/` 下的规则文件，或项目根目录的 `AGENTS.md`；也可在 `@Docs` 中添加在线 `llms.txt` 地址 |
| GitHub Copilot | `.github/copilot-instructions.md` |
| Gemini CLI | 项目根目录的 `GEMINI.md` |
| Windsurf | `.windsurf/rules/` 下的规则文件 |
| Trae | `.trae/rules/project_rules.md` |

`node_modules` 通常不参与助手的代码索引和搜索，但按路径直接读取不受影响，因此提示词中需要写出完整路径。

### 常见问题

#### 为什么不推荐直接读取 llms-full.txt？

`llms-full.txt` 合并了全部文档，约 1.5MB，超出常见模型的上下文长度，整篇读入会被截断或挤掉项目代码。先读索引、再读用到的组件文档，内容更少也更准确。`llms-full.txt` 适合交给检索工具建立索引。

#### 在线文档与安装的版本不一致怎么办？

文档站和 `https://deot.github.io/vc/llms.txt` 跟随 main 分支，可能包含尚未发布的改动。需要与项目一致时，使用包内文档或带版本号的 CDN 地址。

#### 助手混用了桌面端和移动端组件？

桌面端组件为 `Xxx`，移动端组件为 `MXxx`（如 `Button` 与 `MButton`），二者不会按设备自动切换；各组件文档的「移动端」一节说明两端差异。可在提示词中补充项目面向的端，例如“本项目是移动端 H5，只使用 `M` 前缀的组件”。

#### 如何确认助手读了文档？

让助手说明某个组件的属性及默认值，例如 [Button](../packages/components/button/README.md) 的 `size` 默认值，再与文档对照。回答与文档不符时，检查规则文件是否生效，或在对话中直接要求先读 `llms.txt`。
