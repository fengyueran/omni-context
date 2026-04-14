# Feature Research

**Domain:** 跨 AI 编码工具统一管理系统（统一管理 `skills`、`agents`、`rules / instructions`、`hooks`、`MCP`、插件与模板）
**Researched:** 2026-04-14
**Confidence:** MEDIUM

## Feature Landscape

### Table Stakes（用户会默认应该有）

缺少这些能力，这个产品就不像“统一管理层”，只像一堆脚本集合。

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| 统一能力清单与元数据模型 | 没有统一清单，就无法谈“跨工具统一安装、更新、冲突处理” | HIGH | 必须能表达模块类型、来源、目标运行时、作用域、依赖、拥有的文件路径、版本、兼容范围。`v1` 必做。 |
| 多运行时安装 / 同步引擎 | 用户买单的是“一次声明，落地到 Codex / Cursor”，而不是手工复制文件 | HIGH | 必须支持 `global` / `project` 作用域、幂等安装、重复执行、`dry-run`、差异预览。`v1` 先支持 `Codex CLI` + `Cursor`。 |
| 适配器生成（Adapter Generation） | 各工具原生 surface 不同，统一层必须把抽象模块编译成目标工具可用文件 | HIGH | 至少要能生成 `AGENTS.md`、`.agents/skills/*`、`.codex/config.toml`、`.codex-plugin/plugin.json`、`.cursor/rules/*` 这类目标文件。对无法抽象的能力保留 native passthrough。`v1` 必做。 |
| 外部模块导入与规范化 | 这个品类的核心价值就是复用既有生态，而不是从零重写全部能力包 | HIGH | `v1` 至少支持本地目录与 GitHub 仓库导入；导入后要归一化成内部 manifest，而不是直接散拷。npm/远程 registry 可后置。 |
| 冲突检测与交互式解决 | 多来源模块一组合，最先爆炸的就是命名、路径、优先级、覆盖关系 | HIGH | 必须检测文件路径冲突、skill/agent 名称冲突、MCP server key 冲突、规则优先级冲突、版本不兼容。`v1` 应采用交互式策略：`skip` / `rename` / `override` / `vendor`。 |
| 版本、锁定与兼容性治理 | 用户不会接受“今天能装，明天更新后全坏了” | HIGH | 需要内部 schema version、模块 semver、宿主工具兼容范围、已安装状态清单、lockfile / snapshot。`v1` 必须支持 pin、upgrade、最基本 rollback。 |
| 更新 / 修复 / 卸载 / doctor | 安装只是开始，真正高频的是升级、修复漂移、验证当前环境是否健康 | MEDIUM | 至少提供 `install`、`update`、`repair`、`uninstall`、`doctor`。`doctor` 要检查目标文件存在性、版本漂移、缺失依赖、配置格式错误。 |
| 作用域与启停控制 | 同一个能力不一定该在所有仓库、所有工具、所有机器上启用 | MEDIUM | 必须支持按运行时、按项目、按模块启用/禁用；支持个人层与项目层叠加。没有这层，统一管理很快变成全局污染。 |
| MCP / 连接器安全合并 | MCP 是统一层的核心对象之一，错误合并会直接破坏认证、审批和工具可用性 | HIGH | 不能覆盖用户现有 token/env；必须保留原有 approval、OAuth、enabled/disabled 状态。`v1` 应只管理声明与引用，不代管密钥值本身。 |

### Differentiators（能拉开差距的能力）

这些不是上线门槛，但是真正决定产品是否比“几个安装脚本 + README”更强。

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| 反向导入现有生态包并生成可移植模块骨架 | 把 `GSD`、`ECC`、`oh-my-codex` 这类现成资产转成统一层可管理对象，大幅降低冷启动成本 | HIGH | 输入是现有仓库，输出是内部 manifest + 适配器占位 + 冲突报告。适合 `v1.1+`。 |
| 能力依赖自动连线 | 模块不只是文件集合，经常存在“skill 依赖 MCP”“adapter 依赖 hook”“plugin 依赖 assets / metadata” | HIGH | 统一层若能自动安装并接好依赖，会明显优于手写脚本。`v1` 可先做显式依赖检查，自动 wiring 放到 `v1.x`。 |
| 可移植性 / 降级报告 | 用户最怕“看起来装上了，实际上部分能力 silently degraded” | MEDIUM | 给出每个模块在各运行时的支持级别：`full` / `partial` / `unsupported`，并说明降级原因。 |
| 模块作者 SDK 与验证夹具 | 生态能否长大，取决于第三方是否容易贡献可移植模块 | HIGH | 提供脚手架、schema 校验、适配器测试样例、发布前 doctor。适合 `v1.x`，不必在首发就做完整 marketplace。 |
| 事务化 apply 与快照回滚 | 统一层最值钱的不是“会写文件”，而是“能安全地改很多文件” | MEDIUM | 安装前生成变更计划，失败时回滚，更新后能恢复上一快照。`v1` 做基础 snapshot；更完整事务语义后置。 |
| 个人 / 项目 / 团队配置画像（Profiles） | 同一套模块在不同场景下需要不同启用组合 | MEDIUM | 例如 `solo-codex`、`pairing-cursor`、`strict-review`。这类 profile 会明显提升日常使用效率，但应建立在基础 install/sync 稳定之后。 |

### Anti-Features（v1 常被要求，但不该做）

这些能力表面上诱人，实质会拖慢首版，或者把产品做成另一个更复杂的平台。

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| 本地 Dashboard / Web UI | 看起来更“像产品” | 这会把首版复杂度从配置编排拉到状态同步、前端交互和长期维护，偏离核心价值 | `v1` 坚持 CLI + 清晰的 diff / doctor 输出 |
| 全自动无确认冲突合并 | 用户以为“更智能、更省事” | 跨生态冲突没有稳定语义，黑盒自动合并极易 silently break 用户配置 | `v1` 只做交互式冲突解决 + 明确 diff |
| 一开始支持所有 AI 编码工具 | 听起来更完整 | 适配面一大，抽象会被最弱宿主牵着走，导致核心模型设计错误 | `v1` 聚焦 `Codex CLI` 和 `Cursor`，预留 `Claude Code` 适配位 |
| 统一 DSL 覆盖所有宿主语义 | 方便想象“写一次到处跑” | 现实里各宿主 surface 差异很大，强行 lowest-common-denominator 会丢能力，且难以调试 | 采用“统一 manifest + native passthrough + per-runtime adapter” |
| 后台守护进程持续监控并自动改写配置 | 看起来像“自动同步” | 会引入不可解释的状态漂移、权限问题、文件争用和排障困难 | 使用显式命令式同步：`sync` / `update` / `repair` |
| 团队 SaaS、账号体系、遥测分析 | 容易被当作商业化方向 | 对首版验证统一管理核心价值没有帮助，还会引入隐私、运维和权限复杂度 | 先把 repo-scoped profiles、manifest、可审计变更做扎实 |
| 把产品做成新的执行编排 / 多 agent runtime | 生态里这类诉求很强 | 这会和 `GSD` / `OMX` / `ECC` 正面重叠，丢失“统一管理层”的定位 | 专注“管理、分发、兼容、升级”，不负责替代宿主执行 runtime |

## Feature Dependencies

```text
[统一能力清单与元数据模型]
    └──requires──> [适配器生成]
                       └──requires──> [安装 / 同步引擎]
                                              └──requires──> [版本 / 锁定 / 已安装状态]

[外部模块导入与规范化]
    └──requires──> [统一能力清单与元数据模型]
    └──requires──> [冲突检测与交互式解决]

[MCP / 连接器安全合并]
    └──requires──> [安装 / 同步引擎]
    └──requires──> [版本 / 锁定 / 已安装状态]

[更新 / repair / doctor]
    └──requires──> [版本 / 锁定 / 已安装状态]
    └──requires──> [安装 / 同步引擎]

[能力依赖自动连线] ──enhances──> [外部模块导入与规范化]
[可移植性 / 降级报告] ──enhances──> [适配器生成]
[统一 DSL 覆盖所有宿主语义] ──conflicts──> [native passthrough]
```

### Dependency Notes

- **统一能力清单与元数据模型 requires 适配器生成：** 只有先把“模块是什么、拥有什么、依赖什么”表达清楚，后面才能生成目标文件。
- **适配器生成 requires 安装 / 同步引擎：** 生成出来的文件必须有一致的 apply 流程，否则只是代码生成器，不是管理系统。
- **安装 / 同步引擎 requires 版本 / 锁定 / 已安装状态：** 不记录已安装状态，就无法安全 update、repair、rollback。
- **外部模块导入与规范化 requires 冲突检测：** 跨来源复用一旦没有冲突层，导入就会直接变成覆盖式复制。
- **MCP / 连接器安全合并 requires 安装状态：** 要保留用户已有的认证和启停状态，必须知道什么是系统托管，什么是用户原生配置。
- **统一 DSL 覆盖所有宿主语义 conflicts with native passthrough：** 真正可用的统一层必须允许“不抽象”的部分原样保留，否则会被最弱宿主限制住。

## MVP Definition

### Launch With（v1）

Minimum viable product，要验证的是“统一管理层是否真的比手工维护多份配置更省心、更可控”。

- [ ] 统一能力 manifest + 已安装状态清单 + lockfile —— 没有状态模型，后续所有管理操作都会失真
- [ ] `Codex CLI` / `Cursor` 双运行时适配器生成 —— 首版核心验证面，必须能真实落地目标文件
- [ ] 本地目录 / GitHub 仓库模块导入与规范化 —— 这是复用现有生态的最低门槛
- [ ] 安装 / sync / update / repair / uninstall / doctor —— 必须覆盖真实使用生命周期，而不只是“首次安装”
- [ ] 冲突检测 + 交互式解决 —— 这是该品类最关键的可信度来源
- [ ] 版本 pin / compatibility check / 基础 rollback —— 至少要让升级可控、失败可恢复

### Add After Validation（v1.x）

- [ ] `Claude Code` 适配器 —— 在核心抽象稳定后接入，避免过早为第三宿主扭曲模型
- [ ] 能力依赖自动连线 —— 当前可先靠显式依赖校验，后续再自动 wiring
- [ ] 可移植性 / 降级报告 —— 当模块数上来后，这会明显提升可维护性
- [ ] 基础模块作者 SDK —— 降低外部贡献门槛，但不急于首发同步推出
- [ ] Profile 组合（个人 / 项目 / 团队）—— 适合在基础 install 稳定后做体验增强

### Future Consideration（v2+）

- [ ] 反向导入现有生态仓库并自动生成 portable module —— 很有价值，但实现复杂度高
- [ ] 完整事务化 apply、跨版本迁移计划、细粒度回滚 —— 属于“成熟平台期”能力
- [ ] 本地或托管 marketplace —— 先用 repo/local catalog 验证生态，再考虑公共分发
- [ ] 团队治理、策略下发、组织级审计 —— 这更像后续产品层，不应定义首版

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| 统一能力 manifest / lockfile / 已安装状态 | HIGH | HIGH | P1 |
| `Codex CLI` / `Cursor` 适配器生成 | HIGH | HIGH | P1 |
| 安装 / sync / update / repair / uninstall / doctor | HIGH | MEDIUM | P1 |
| 外部模块导入与规范化 | HIGH | HIGH | P1 |
| 冲突检测与交互式解决 | HIGH | HIGH | P1 |
| 版本 pin 与兼容性检查 | HIGH | MEDIUM | P1 |
| 作用域与启停控制 | MEDIUM | MEDIUM | P2 |
| MCP / 连接器安全合并 | HIGH | HIGH | P2 |
| `Claude Code` 适配器 | MEDIUM | HIGH | P2 |
| 能力依赖自动连线 | MEDIUM | HIGH | P2 |
| 可移植性 / 降级报告 | MEDIUM | MEDIUM | P2 |
| 模块作者 SDK | MEDIUM | HIGH | P3 |
| 反向导入现有生态仓库 | MEDIUM | HIGH | P3 |
| 本地 / 托管 marketplace | LOW | HIGH | P3 |

**Priority key:**
- P1: 首发必须有
- P2: 核心验证通过后应尽快补齐
- P3: 未来增强项

## Competitor Feature Analysis

| Feature | Native Tool Ecosystems | Community Meta-Layers | Our Approach |
|---------|------------------------|-----------------------|--------------|
| 可复用能力打包 | `Codex` / `Claude Code` 已有 skill / plugin 概念，`Cursor` 有 rules / `AGENTS.md`，但都偏单宿主 | `ECC`、`OMX`、`GSD` 都提供能力包或安装器，但仍以各自主宿主为中心 | 以“可移植模块”作为一等对象，再生成各宿主适配物 |
| 多运行时安装 | 原生基本不解决“跨工具同步”问题 | `GSD` 已证明多 runtime 安装有真实需求，但多数仍是 runtime-specific 落地 | 把多运行时安装、局部启用、幂等同步做成核心能力，不是附赠脚本 |
| 冲突处理 | 原生功能几乎不处理跨来源冲突 | 社区项目多数靠 README 约定、人工覆盖或 selective install | 把冲突检测、差异预览、交互式选择做成显式产品能力 |
| 版本与升级 | 原生只保证自身 surface 的升级路径 | 社区项目多靠“重新运行 installer”或手工更新 | 以 manifest + lockfile + compatibility matrix 管理模块升级与回滚 |
| 生态扩展 | `Codex` / `Claude Code` 正在强化 plugin / marketplace 路线 | `ECC`、`OMX` 展示了强生态价值，但生态资产分散 | 先支持导入现有生态资产，再逐步沉淀自己的 module authoring surface |

## Sources

- [OpenAI Codex Customization](https://developers.openai.com/codex/concepts/customization/) `[HIGH]`：明确 `AGENTS.md`、skills、MCP、subagents 是互补层，不是同一概念。
- [OpenAI Codex MCP](https://developers.openai.com/codex/mcp) `[HIGH]`：确认 `Codex CLI` / IDE 共享 `config.toml`，支持 project-scoped MCP 配置与启停控制。
- [OpenAI Codex Plugins](https://developers.openai.com/codex/plugins) `[HIGH]`：确认 plugin 是 skills / apps / MCP 的安装分发单元。
- [OpenAI Codex Build Plugins](https://developers.openai.com/codex/plugins/build) `[HIGH]`：确认本地 marketplace、`.codex-plugin/plugin.json`、per-repo / per-user install 路径与版本缓存机制。
- [OpenAI Codex Agent Skills](https://developers.openai.com/codex/skills/create-skill) `[HIGH]`：确认 skills 基于 open agent skills standard，支持依赖声明与多层级发现。
- [Cursor Rules Docs](https://cursor.com/docs/rules) `[HIGH]`：确认 `Project Rules`、`User Rules`、`Team Rules`、`AGENTS.md`、GitHub remote rule import 与优先级层级。
- [Claude Code Plugins](https://code.claude.com/docs/en/plugins) `[HIGH]`：确认 plugin 的 namespacing、版本化分发、skills / agents / hooks / MCP bundling 能力。
- [Claude Code Hooks](https://code.claude.com/docs/en/hooks) `[HIGH]`：确认 hooks 是一等扩展面，且事件与行为控制语义复杂，不能被粗暴抽象。
- [GSD README](https://github.com/gsd-build/get-shit-done/blob/main/README.md) `[MEDIUM]`：证明多 runtime 安装、更新、project/global 作用域、doctor / update 命令是现实需求。
- [oh-my-codex README](https://github.com/staticpayload/oh-my-codex/blob/master/README.md) `[MEDIUM]`：证明 `Codex` 生态已经出现 plugin、hooks、agents、doctor、setup、repo marketplace 等管理诉求。
- [Everything Claude Code README](https://github.com/affaan-m/everything-claude-code/blob/d85b1ae5/README.md) `[MEDIUM]`：证明大型能力包生态天然会产生 selective install、规则分发限制、包管理检测、hooks / MCP 组合管理需求。

---
*Feature research for: 跨 AI 编码工具统一管理系统*
*Researched: 2026-04-14*
