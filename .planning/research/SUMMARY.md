# Project Research Summary

**Project:** Omni Context
**Domain:** 多 AI 编码工具统一管理系统
**Researched:** 2026-04-14
**Confidence:** MEDIUM

## Executive Summary

Omni Context 本质上不是新的 AI 编辑器，也不是新的多 agent runtime，而是位于 `Codex CLI`、`Cursor` 之上的统一管理层。业内可行做法不是“把所有生态压成一个通用配置文件”，而是先建立一套与宿主解耦的 canonical model，再通过 adapter 分别生成 `AGENTS.md`、规则文件、MCP 配置、插件描述和安装动作。`v1` 应聚焦个人高频使用场景，用 `CLI + 安装/同步引擎 + 模板/模块导入` 验证核心价值：同一套能力能否被安全地跨工具安装、更新、冲突处理和回滚。

推荐路线很明确：以 `Node.js 24.x LTS + TypeScript + pnpm + oclif + JSON Schema 2020-12 + Ajv + SQLite` 为技术底座，先做统一能力清单、来源归一化、冲突解析和双目标适配器，再补同步、诊断、回滚。架构上必须坚持 “canonical graph first”“plan then apply”“central resolution engine” 三条原则，否则一旦引入第三宿主或更复杂模块，内部抽象会立刻崩掉。

最大风险不是性能，而是错误抽象和不透明写入。若系统过早追求“全工具统一 DSL”“自动黑盒合并”或“默认全量启用”，很快会遇到目录所有权冲突、配置层级失效、命名漂移、hooks 兼容性失真和用户信任崩塌。缓解方式是把支持级别、路径 ownership、effective config、diff preview、transaction log 和 rollback 从第一版就作为一等能力，而不是事后补救。

## Key Findings

### Recommended Stack

`v1` 最稳妥的实现栈是 Node 生态下的强类型 CLI 编排方案，而不是 Bun、远程控制平面或重型 monorepo 框架。这个产品的难点是多来源模块归一化、目标工具差异建模、跨文件安全写入和版本治理，TypeScript 与 JSON Schema 的组合比任何单宿主脚本体系都更适合承载长期演化。

状态管理应保持本地优先。`v1` 不需要 Postgres，也不该引入 SaaS 控制面；本地 SQLite 足以保存 lockfile、安装历史、快照、drift 基线和 rollback 指针。内部 source-of-truth 建议使用 JSONC 和 schema，而不是直接把 TOML/JSON/Markdown 目标文件当内部数据库。

**Core technologies:**
- `Node.js 24.x LTS`：主运行时，适合跨平台 CLI、文件系统与进程编排，兼容当前验证链路。
- `TypeScript 6.0.2`：统一领域模型、适配器契约和版本矩阵需要强类型约束。
- `pnpm 10.33.0`：适合工作区、依赖锁定和一致运行时管理，能降低多人环境漂移。
- `oclif 4.10.5`：适合长期扩展成多命令族 CLI，而不是一次性脚本。
- `JSON Schema 2020-12 + Ajv 8.18.0`：作为跨工具 canonical contract 与运行时校验中心。
- `SQLite`：保存安装状态、回滚点、来源校验和与 drift 快照，满足本地优先场景。

### Expected Features

`v1` 必须证明“统一管理层”成立，而不是只做一个 installer。必须覆盖完整生命周期：导入、归一化、冲突处理、安装、同步、升级、修复、卸载和诊断。只做首次生成文件，没有 lock/state/doctor/rollback，就还不具备产品可信度。

差异化空间主要在可解释性和可移植性，而不是表面功能数量。比起快速支持所有工具，更重要的是明确告诉用户某个能力是 `native`、`translated`、`degraded` 还是 `unsupported`，并且能解释为什么。

**Must have (table stakes):**
- 统一能力 manifest、已安装状态和 lockfile：没有状态模型，更新、repair 和 rollback 都不可靠。
- `Codex CLI` / `Cursor` 双适配器生成：`v1` 的核心验证面，必须真实写出目标工具可消费的工件。
- 本地目录 / GitHub 模块导入与规范化：要复用现有生态，不能靠手工复制。
- 安装 / sync / update / repair / uninstall / doctor：必须覆盖真实使用周期。
- 冲突检测与交互式解决：这是跨生态组合场景里最关键的可信度来源。
- 版本 pin、兼容性检查和基础 rollback：升级必须可控，失败必须可恢复。

**Should have (competitive):**
- MCP / 连接器安全合并：保留用户现有 token、approval 和启停状态，避免破坏现有环境。
- 作用域与启停控制：支持 `global` / `project` 分层启用，避免全局污染。
- 可移植性 / 降级报告：明确每个模块在每个宿主上的支持级别与降级原因。
- 为 `Claude Code` 预留 adapter seam：不在 `v1` 完整支持，但必须避免未来返工。

**Defer (v2+):**
- 本地 Dashboard / Web UI：会显著抬高首版复杂度，偏离核心价值。
- 全自动无确认冲突合并：高风险黑盒行为，不适合首版。
- 一开始支持所有 AI 编码工具：会让抽象被最弱宿主拖坏。
- 完整统一 DSL 覆盖所有宿主语义：会牺牲 native passthrough 和真实能力表达。
- 团队 SaaS、账号体系、遥测分析、托管 marketplace：与 `v1` 核心验证无关。
- 反向导入整个生态仓库并自动生成完整 portable module：价值高，但实现复杂度过大。

### Architecture Approach

推荐架构是五层式：`ingest/normalize -> canonical graph -> resolution/policy -> target adapters/render -> sync/state`。关键不在“能不能生成文件”，而在“先把不同生态的原始能力抽成统一语义，再在中央解析层处理 scope、ownership、冲突、能力缺失与 secret overlay，最后生成 plan 并原子应用”。冲突绝不能留给 adapter 各自处理；adapter 只负责声明 capability 和渲染结果。

**Non-negotiable constraints:**
- 内部真相必须是 canonical model，不能把 `.codex/config.toml`、`.cursor/mcp.json` 或任一宿主目录结构当核心数据模型。
- 冲突解析必须集中在 `resolution-engine`，不能散在各个 adapter 中各自决定。
- 所有写入都必须 `plan -> diff -> apply`，并具备 dry-run、backup、rollback 与 transaction log。
- 必须定义路径 ownership，区分 `authoritative-state`、`generated-artifact`、`user-owned-overlay`。
- secrets 只能通过环境变量或本地 override 注入，不能写入可提交的共享 manifest。
- 从第一天就要有 capability matrix、stable ID / alias 体系和 provenance 追踪。

**Major components:**
1. `ingest + normalize` — 读取本地/Git 模块与现有工具配置，统一成 canonical artifact graph。
2. `resolution-engine` — 处理 scope、优先级、冲突、命名规范化、能力降级和 diagnostics。
3. `target adapters + renderers` — 为 `Codex CLI` 与 `Cursor` 生成目标文件、安装计划和 capability report。
4. `sync-engine` — 执行 atomic write、diff preview、repair、rollback 和 drift detection。
5. `state-store` — 保存 lock、快照、source checksum、已安装状态和 provenance。

### Critical Pitfalls

1. **伪统一抽象** — 不要试图把 hooks、skills、rules、planning、runtime state 压成一个“万能模块”；先做 capability matrix，并对每个能力标明 `native / translated / degraded / unsupported`。
2. **目录所有权不清** — 必须给 `.planning/`、`.codex/`、`.cursor/`、用户全局目录等路径定义 owner、merge policy 和 rollback 策略，禁止整文件覆盖共享文件。
3. **配置层级与 trust gate 被忽略** — 必须提供 `effective-config` / provenance 视图，解释某条配置为什么生效或被 shadow 掉。
4. **命名冲突没有 canonical ID** — display name 不能做主键；要有 stable ID、alias table 和 collision lint。
5. **黑盒安装伤害信任** — 安装与同步默认先 dry-run，显示 scope、diff、transaction log 和 rollback command，再允许 apply。

## Implications for Roadmap

Based on research, suggested phase structure:

### Phase 1: Capability Model And Ownership
**Rationale:** 这是所有后续工作基础；若先写 adapter 或 installer，内部抽象会立刻被宿主格式反向定义。  
**Delivers:** canonical artifact schema、capability matrix、stable ID/alias 规则、路径 ownership manifest、基础 state model。  
**Addresses:** 统一能力清单、版本治理、作用域模型、冲突基础设施。  
**Avoids:** 伪统一抽象、目录所有权冲突、命名漂移。

### Phase 2: Import, Normalize, Resolve
**Rationale:** 先打通“导入后如何变成统一语义”，再谈目标渲染与安装，能把复杂度锁在中央解析层。  
**Delivers:** 本地目录 / GitHub source provider、normalizer、resolution-engine、diagnostics、effective-config/provenance 报告。  
**Uses:** `TypeScript`、`JSON Schema`、`Ajv`、`jsonc-parser`、`semver`。  
**Implements:** `ingest`、`normalize`、`resolve`、`security` 这几个核心边界。

### Phase 3: Codex And Cursor Adapters
**Rationale:** `v1` 只验证两个最高优先级宿主，避免抽象被第三宿主拖偏。  
**Delivers:** `Codex CLI` / `Cursor` capability-driven adapter、render plan、degraded/unsupported report、native passthrough 机制。  
**Addresses:** 双运行时适配生成、MCP 配置输出、规则/指令生成。  
**Avoids:** 适配器泄漏、错误宣称“已支持”。

### Phase 4: Safe Sync Lifecycle
**Rationale:** 有了正确渲染结果后，才值得做写入、升级、卸载和回滚；否则只是在自动扩大错误。  
**Delivers:** install/sync/update/repair/uninstall/doctor、dry-run diff、atomic write、snapshot rollback、drift detection、transaction log。  
**Uses:** `SQLite`、`oclif`、文件系统原子写入策略。  
**Implements:** `sync-engine` 与 `state-store` 的完整闭环。

### Phase 5: V1 Hardening And Post-V1 Seams
**Rationale:** 在核心链路跑通后再补风险较高的能力，可以避免把 `v1` 范围拉爆。  
**Delivers:** `Claude Code` adapter seam、MCP 安全合并增强、profile-based selective install、compatibility smoke tests。  
**Addresses:** 扩展性、最小启用集、未来第三宿主接入准备。  
**Avoids:** 默认全量启用、hooks 兼容性误判、未来返工。

### Phase Ordering Rationale

- 顺序必须遵守 `canonical model -> import/resolve -> adapter -> sync` 依赖链，否则会把格式差异和写入逻辑提前固化。
- `Codex CLI` 与 `Cursor` 应作为同一阶段交付，因为 `v1` 的核心价值就是跨两个真实宿主复用同一套能力。
- 回滚、doctor、drift detection 必须与 install/sync 同期进入 `v1`，不能被当作后补优化；否则用户不会信任自动写入。
- `Claude Code` 完整支持、自动 wiring、团队分发和 marketplace 都应晚于 `v1` 核心链路验证。

### Recommended V1 Scope

- 完整交付 `manifest + lock/state + source import + conflict resolution + Codex/Cursor adapters + install/sync/update/repair/uninstall/doctor + rollback`。
- 交付形式限定为 `CLI + 安装/同步引擎 + 模板/模块仓库`。
- 显式支持能力分级、路径 ownership、effective config 和 dry-run diff。

### Explicitly Defer Beyond V1

- `Claude Code` 完整适配，只保留 seam 与 capability 占位。
- 自动依赖连线、反向导入整生态仓库、完整事务语义和细粒度迁移计划。
- Web UI、托管 marketplace、账号体系、遥测、组织级治理。
- 所有宿主的统一 DSL 与全自动冲突合并。

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 3:** `Codex` / `Cursor` 的 MCP、插件、规则与指令层细节仍在持续演化，适配边界需要按最新官方行为复核。
- **Phase 5:** `Claude Code` 接入、hooks 支持级别和 plugin/managed settings 语义复杂，必须单独研究，不应凭当前推断直接实现。
- **Phase 5:** MCP 安全合并与全局/项目 trust gate 需要结合真实工具行为做进一步验证。

Phases with standard patterns (skip research-phase):
- **Phase 1:** canonical schema、stable ID、ownership manifest、state model 都是明确的系统建模工作，资料已足够。
- **Phase 2:** source provider、normalizer、central resolution engine 是常规架构实现，已有充分研究支撑。
- **Phase 4:** dry-run、atomic write、snapshot rollback、doctor 属于成熟 CLI 生命周期模式，重点在执行，不在未知技术。

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | 主要依赖官方 Node/pnpm/oclif/JSON Schema/Ajv/Codex/Cursor 文档，技术选择稳定。 |
| Features | MEDIUM | 官方与社区需求信号一致，但部分差异化功能仍基于生态观察与产品判断。 |
| Architecture | MEDIUM | 方向清晰，但 `Claude Code` 预留位与未来 plugin/marketplace 扩展仍需在实施前细化。 |
| Pitfalls | HIGH | 风险模式来自多个真实生态的现有痛点，且交叉验证充分。 |

**Overall confidence:** MEDIUM

### Gaps to Address

- `Claude Code` 的完整接入策略仍未收敛：规划时只保留 seam，不把完整支持塞入 `v1`。
- `node:sqlite` 在不受控环境下的稳定性边界需要验证：实现时应保留 `better-sqlite3` 备用方案。
- `Codex` hooks 与部分宿主扩展面仍在演化：关键能力进入实现前要做最新官方文档复核与 smoke test。
- 外部模块导入的最小 manifest 细节仍需在 Phase 1/2 过程中边做边定：先定义最小必需字段，不提前设计大而全 schema。

## Sources

### Primary (HIGH confidence)
- Node.js Releases / Packages / SQLite — 运行时版本、包边界与本地状态存储能力
- pnpm Workspace / package.json / 2025 更新说明 — 工作区、runtime pinning、lock 与安全模型
- oclif Plugins / JIT Plugins — CLI 命令族与插件扩展方式
- JSON Schema Draft 2020-12 / Ajv 官方文档 — canonical schema 与运行时校验能力
- OpenAI Codex 官方文档：Customization、MCP、Plugins、AGENTS.md、Config Reference
- Cursor 官方文档：Rules、MCP、Plugins、Skills
- Anthropic Claude Code 官方文档：Settings、MCP、Hooks、Subagents、Plugins

### Secondary (MEDIUM confidence)
- `everything-claude-code` — 跨工具同步、全局配置 merge、生态打包需求
- `oh-my-codex` — Codex 侧 hooks、runtime fallback 和安装器边界
- `GSD` — `.planning/` 驱动工作流、project/global 作用域和 doctor/update 需求

### Tertiary (LOW confidence)
- 其他社区仓库与 issue 线程 — 用于佐证 hooks、命名迁移、兼容性漂移等风险模式，实施前需再验证最新状态

---
*Research completed: 2026-04-14*
*Ready for roadmap: yes*
