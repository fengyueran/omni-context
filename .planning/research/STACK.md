# Stack Research

**Domain:** 跨 AI 编码工具统一管理系统（CLI-first，覆盖共享 `skills`、`agents`、`rules/instructions`、`MCP` 配置、安装/同步/升级/回滚、模板仓库与适配器生成）
**Researched:** 2026-04-14
**Confidence:** MEDIUM

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended | Confidence |
|------------|---------|---------|-----------------|------------|
| Node.js | 24.x LTS | 主运行时 | 这是当前官方 Active LTS 线，适合生产；对 CLI、包分发、跨平台文件/进程操作最稳。`package.json` 的 `type`、`exports`、`imports` 已是成熟标准，正好适合做适配器与插件边界。 | HIGH |
| TypeScript | 6.0.2 | 核心实现语言 | 这个项目本质是“配置编译器 + 适配器工厂 + 安装/同步引擎”，需要强类型约束复杂清单、版本矩阵和目标工具差异。TypeScript 比纯 JS 更适合控制配置演化成本。 | HIGH |
| pnpm | 10.33.0 | 包管理、工作区、运行时钉死 | pnpm 10.x 的 `workspace:`、`sharedWorkspaceLockfile`、`configDependencies`、`devEngines.runtime` 和默认更严格的安全模型，非常贴合“多包 CLI + 模板/适配器 + 一致安装环境”这个场景。 | HIGH |
| oclif | 4.10.5 | CLI 框架与插件扩展层 | 你要做的不是一次性脚本，而是未来带有 `adapter`、`sync`、`import`、`rollback`、`doctor`、`plugins:*` 命令族的可扩展 CLI。oclif 官方就支持插件、JIT 插件、更新插件和命令主题结构，比 `commander` 更适合后续模块导入。 | HIGH |
| JSON Schema Draft 2020-12 | 2020-12 | 统一配置与模块清单契约 | 这是最适合“跨工具、跨文件格式、可校验、可导出”的 canonical contract。你的系统最终要生成 TOML、JSON、Markdown frontmatter、AGENTS 文本，源契约不能绑死在某个 TS-only 验证库上。 | HIGH |
| Ajv | 8.18.0 | 运行时校验引擎 | 直接对接 JSON Schema；TS 支持是现成能力；更适合作为安装前校验、导入前校验、适配器输出校验的统一引擎。对这种“配置型产品”比 Zod-first 更稳。 | HIGH |
| SQLite | 使用 SQLite 文件库；优先 `node:sqlite`，受控环境下落在 Node 24+/25 | 本地状态、安装历史、回滚点、冲突决议、导入索引 | 这是典型的本地优先工具，不需要一开始就引入远程数据库。SQLite 单文件、易备份、易回滚。Node 官方 `node:sqlite` 已提供 changeset、backup、conflict handling API，非常贴合“同步/升级/回滚”。 | MEDIUM |

### Canonical Formats

| Format | Role | Why This Format |
|--------|------|-----------------|
| `package.json` | 包元数据、CLI 入口、依赖与 `packageManager` 钉死 | Node/pnpm 原生中心格式，无法绕开。 |
| `pnpm-workspace.yaml` | monorepo 工作区声明 | pnpm 官方要求；适合拆分 `core`、`adapters`、`templates`、`modules`。 |
| `*.schema.json` | canonical schema 定义 | 让导入、校验、编辑器提示、未来插件市场都围绕统一契约工作。 |
| `*.jsonc` | 系统自有可编辑配置源格式 | 比 YAML 更适合机器改写和冲突处理，又保留注释能力。建议把系统自身 source-of-truth 放在 JSONC，而不是 TOML/YAML。 |
| `config.toml` | Codex 目标配置输出 | Codex 官方配置即 TOML，并提供 JSON schema。不要反过来把 TOML 作为系统内部唯一源。 |
| `.cursor/mcp.json` | Cursor MCP 目标配置输出 | Cursor 官方 MCP 配置就是 JSON，并有项目/全局合并优先级。 |
| `.cursor/rules/*.mdc` + `AGENTS.md` | Cursor/Codex/未来 Claude 的指令层输出 | 这类内容最终是 Markdown/带 frontmatter 的 Markdown，系统内部应把它们视作“目标工件”，不是内部数据库模式。 |

### Supporting Libraries

| Library | Version | Purpose | When to Use | Confidence |
|---------|---------|---------|-------------|------------|
| `jsonc-parser` | 3.3.1 | 精准编辑 JSON/JSONC | 需要保留注释、最小化 diff、避免整文件重写时使用；尤其适合系统自有 `jsonc` 配置和未来 VS Code/Cursor JSON 配置编辑。 | HIGH |
| `@iarna/toml` | 2.2.5 | TOML 解析与输出 | 生成和读取 Codex `config.toml` 时使用。不要自己拼字符串。 | MEDIUM |
| `gray-matter` | 4.0.3 | Markdown frontmatter 读写 | Cursor `.mdc` 规则文件、模板仓库里的模块元数据导入时使用。 | MEDIUM |
| `semver` | 7.7.4 | 版本约束、升级计划、兼容性判断 | 模块导入、适配器兼容矩阵、升级/回滚 eligibility 都离不开它。 | HIGH |
| `@inquirer/prompts` | 8.4.1 | 交互式冲突处理 | `v1` 明确采用安装时交互式冲突决议，这个库足够轻，且 oclif 官方示例也使用 Inquirer 系列。 | HIGH |
| `better-sqlite3` | 12.9.0 | SQLite 备用访问层 | 仅在你不能依赖 Node 24+/25 或需要避开 `node:sqlite` RC 风险时启用。不要把它当首选。 | MEDIUM |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Vitest 4.1.4 | 单元与集成测试 | 用来测 schema 校验、adapter 生成、冲突决议、升级/回滚逻辑最合适。 |
| Playwright 1.59.1 | CLI 安装器与生成结果的端到端验证 | 官方支持 Node 20/22/24；适合做“装完 Cursor/Codex 配置是否真能被工具识别”的黑盒验证。 |
| Biome 2.4.11 | 格式化、lint、JSON/JSONC 一体化治理 | 这类仓库里 JSON/JSONC/Markdown 周边文件很多，Biome 统一度高，且原生理解 `.cursor/*` JSON。 |
| Changesets 2.30.0 | 多包版本发布与 changelog | pnpm 官方 workspace 文档明确推荐与 Changesets 组合使用；适合 `core`、`adapter-*`、`template-*`、`module-*` 多包发布。 |
| `tsx` 4.21.0 | 本地开发执行 TS 脚本 | 用于开发期脚本和迁移脚本；生产构建仍以 `tsc` 输出为主。 |

## Installation

先安装并固定运行时与包管理器：

```bash
# Runtime
# 建议使用 Node 24.x LTS

# Package manager
npm install -g pnpm@10.33.0
```

建议在 `package.json` 固定包管理器和运行时：

```json
{
  "packageManager": "pnpm@10.33.0",
  "devEngines": {
    "runtime": {
      "name": "node",
      "version": "^24.0.0",
      "onFail": "download"
    }
  }
}
```

项目依赖建议：

```bash
# Core
pnpm add @oclif/core ajv jsonc-parser @iarna/toml gray-matter semver @inquirer/prompts

# SQLite fallback only if needed
pnpm add better-sqlite3

# Dev dependencies
pnpm add -D typescript tsx vitest @playwright/test @biomejs/biome @changesets/cli
```

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Node.js 24.x LTS | Bun 1.x | 只在单机自用、极度在意冷启动速度、且不需要最大兼容性的实验版工具里使用。对面向 Codex/Cursor 的统一管理层，不应把 Bun 设为主运行时。 |
| oclif 4.x | `commander` / `clipanion` | 只有在你明确不做插件系统、不做 JIT 模块、不做复杂命令主题时，才值得换。这个项目不符合该条件。 |
| JSON Schema 2020-12 + Ajv | Zod 4 | 仅在单包内部 API 入参校验时可用。跨工具模块清单、导入契约、市场协议不要以 Zod 作为 canonical source。 |
| SQLite | Postgres | 只有在产品升级为多人协作、远程控制平面、云同步中心后再引入；`v1` 本地工具不需要。 |
| pnpm workspaces + Changesets | Nx / Rush / Lerna | 仓库进入大规模多团队、多任务图缓存、复杂发布编排时再考虑。greenfield `v1` 用它们只会抬高心智负担。 |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Bun 作为主运行时 | 目标生态的 CLI、MCP、安装脚本和配置文档仍然明显偏 Node/npm/pnpm；主运行时偏离会增加适配噪音。 | Node.js 24.x LTS |
| Zod-first 作为系统唯一配置契约 | Zod 4 虽支持 `toJSONSchema()`，但 `fromJSONSchema()` 仍是 experimental，且存在不可表达类型；不适合作为跨工具协议的根。 | JSON Schema 2020-12 + Ajv |
| PostgreSQL / 远程状态服务（`v1`） | 会把本地工具做成“先联网再工作”的系统，破坏安装、备份、回滚的简洁性。 | SQLite |
| 把 YAML 作为系统内部唯一 source-of-truth | YAML 对机器改写、冲突最小化、稳定 round-trip 都不友好，尤其不利于 install/sync/merge。 | JSONC 作为内部源，按目标生成 TOML/JSON/Markdown |
| 从 day 1 就引入 Nx/Rush | 你当前痛点是工具统一管理，不是超大型 build graph。过早上重型 monorepo 框架会干扰核心价值验证。 | pnpm workspaces + Changesets |

## Stack Patterns by Variant

**如果你能控制运行时（推荐路径）：**
- 使用 Node 24.x LTS + pnpm 10.x + `devEngines.runtime`
- 使用 `node:sqlite` 作为本地状态层
- 因为这样最利于安装脚本、版本回滚、跨平台一致性和减少原生依赖

**如果你必须运行在不受控环境里：**
- 仍然使用 Node + pnpm + oclif
- 把 SQLite 访问层切到 `better-sqlite3`
- 因为 `node:sqlite` 在 2026-04 仍带有 release-candidate 性质，不受控机器上更应保守

**如果后续引入远程模块市场或团队中心：**
- 继续保留本地 SQLite 作为 cache / install journal / rollback journal
- 在服务端再单独增加 Postgres 控制平面
- 因为“本地执行状态”和“远程分发索引”不是同一个问题，不应共用一套存储决策

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| Node.js 24.x LTS | pnpm 10.x | pnpm 官方支持通过 `devEngines.runtime` 下载并绑定 Node 版本，适合团队一致性。 |
| Node.js 24.x LTS | Playwright 1.59.1 | Playwright 官方当前支持 Node 20.x / 22.x / 24.x；因此选择 Node 24 不会卡住 E2E。 |
| JSON Schema Draft 2020-12 | Ajv 8.18.0 | Ajv 官方明确支持 2020-12，但不能和更早 draft 混在同一个 Ajv instance 中。 |
| `package.json` `exports` / `imports` | oclif 4.x | 适合把 `core`、`adapter-*`、`module-*` 暴露为稳定 public surface；不要靠内部路径导入。 |
| Codex `config.toml` | Cursor `.cursor/mcp.json` / `.cursor/rules/*.mdc` | 两边目标格式不同，必须从 canonical internal model 编译输出，不能互相转抄。 |

## Sources

- Node.js Releases — https://nodejs.org/en/about/previous-releases
  - 核验 Node 24 为 Active LTS、Node 25 为 Current。
- Node.js Packages — https://nodejs.org/api/packages.html
  - 核验 `type`、`exports`、`imports`、ESM 包边界。
- Node.js SQLite — https://nodejs.org/api/sqlite.html
  - 核验 `node:sqlite`、changeset、backup、conflict API 与当前稳定度。
- pnpm Workspace — https://pnpm.io/workspaces
  - 核验 workspace、`workspace:`、shared lockfile、cycles 与发布行为。
- pnpm package.json — https://pnpm.io/package_json
  - 核验 `packageManager`、`devEngines.runtime`、`engines.runtime`。
- pnpm in 2025 — https://pnpm.io/blog/2025/12/29/pnpm-in-2025
  - 核验 pnpm 10 的 security-by-default、runtime management、config dependencies。
- oclif Plugins — https://oclif.io/docs/plugins/
  - 核验插件、更新插件、插件安装能力。
- oclif JIT Plugins — https://oclif.io/docs/jit_plugins/
  - 核验 JIT 插件与交互式安装模式。
- JSON Schema Draft 2020-12 — https://json-schema.org/draft/2020-12
  - 核验 canonical schema 版本。
- Ajv TypeScript Guide — https://ajv.js.org/guide/typescript.html
  - 核验 TS 类型守卫与 schema tooling 能力。
- Ajv JSON Schema — https://ajv.js.org/json-schema.html
  - 核验对 draft 2020-12 的支持与限制。
- Zod JSON Schema — https://zod.dev/json-schema
  - 核验 `toJSONSchema()`、`fromJSONSchema()` 与不可表达类型限制。
- Codex Configuration Reference — https://developers.openai.com/codex/config-reference
  - 核验 `~/.codex/config.toml`、项目级 `.codex/config.toml` 与 schema URL。
- Codex AGENTS.md Guide — https://developers.openai.com/codex/guides/agents-md
  - 核验 `AGENTS.md` 发现与层叠机制。
- OpenAI Docs MCP — https://developers.openai.com/learn/docs-mcp
  - 核验 Codex/Cursor 对 MCP 配置的目标文件格式。
- Cursor MCP integrations — https://cursor.com/help/customization/mcp
  - 核验 `.cursor/mcp.json`、项目/全局合并优先级、手动配置格式。
- Cursor Rules — https://cursor.com/docs/rules
  - 核验 `.cursor/rules/*.mdc`、`AGENTS.md`、远程 rules 导入。
- Changesets — https://github.com/changesets/changesets
  - 核验其面向多包仓库的版本/发布模型。
- Biome Configure — https://biomejs.dev/guides/configure-biome
  - 核验 `biome.json/jsonc`、配置解析和对 `.cursor/*` JSON 的原生处理。
- Playwright Intro — https://playwright.dev/docs/intro
  - 核验 Playwright 当前 Node 版本支持和安装方式。
- Vitest Blog — https://vitest.dev/blog/
  - 核验当前 4.1 版本线。
- npm registry metadata（2026-04-14 查询）
  - 用于确认以下包版本：`typescript`、`@oclif/core`、`pnpm`、`ajv`、`jsonc-parser`、`@iarna/toml`、`gray-matter`、`semver`、`@inquirer/prompts`、`better-sqlite3`、`vitest`、`@playwright/test`、`@biomejs/biome`、`@changesets/cli`、`tsx`。

---
*Stack research for: 跨 AI 编码工具统一管理系统*
*Researched: 2026-04-14*
