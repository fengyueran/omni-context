# Roadmap: Omni Context

## Overview

Omni Context 的 `v1` 路线图围绕一条可验证主链展开：先建立统一模块契约与作用域模型，再完成导入、规范化和冲突决策，然后为 `Codex CLI` 与 `Cursor` 生成目标工件，最后补齐安全同步生命周期，并在不扩大 `v1` 范围的前提下完成 MCP 安全合并与 `Claude Code` 扩展缝预留。

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: 统一模块契约与作用域基线** - 先建立统一 manifest、lockfile 与作用域模型，作为后续解析与安装的单一真相源。 (completed 2026-04-16)
- [x] **Phase 2: 导入、规范化与冲突决策** - 把本地和 GitHub 模块归一为内部模型，并在安装前完成冲突检测与决策。 (completed 2026-04-20)
- [x] **Phase 3: Codex/Cursor 适配与工件规划** - 用同一套统一模型生成 `Codex CLI` 与 `Cursor` 所需工件和支持级别报告。 (completed 2026-04-21)
- [x] **Phase 4: 安装、同步与可恢复生命周期** - 让生成结果进入真实环境，并具备 dry-run、回滚、修复和诊断能力。 (completed 2026-04-21)
- [ ] **Phase 5: MCP 安全合并与 Claude 扩展缝** - 收紧受管 MCP 合并边界，同时为未来 `Claude Code` 接入保留明确扩展位。

## Phase Details

### Phase 1: 统一模块契约与作用域基线
**Goal**: 用户可以用统一契约定义模块、锁定解析结果，并控制模块在全局、项目和目标工具上的启用范围。
**Depends on**: Nothing (first phase)
**Requirements**: MODL-01, MODL-03, SCOPE-01, SCOPE-02
**Success Criteria** (what must be TRUE):
  1. 用户可以用统一 manifest 定义模块类型、来源、版本、依赖、作用域和目标工具兼容范围。
  2. 用户可以生成并持久化 lockfile，用于固定一次解析所采用的模块版本和结果。
  3. 用户可以按 `global` 与 `project` 作用域安装或启用模块，而不需要维护两套配置格式。
  4. 用户可以针对 `Codex CLI` 或 `Cursor` 单独启用或禁用某个模块。
**Plans**: 3 plans

Plans:
- [x] `01-01-PLAN.md` — 建立 workspace 与 canonical model 合同，固定能力包、工件图、stable ID、ownership 与 support level 基线
- [x] `01-02-PLAN.md` — 定义统一 manifest / lockfile schema 与 Ajv 校验入口，落实严格可重复与无隐式漂移
- [x] `01-03-PLAN.md` — 建立 scope / target resolution 基线，落实 `global -> project`、target filter、effective config 与降级判定

### Phase 2: 导入、规范化与冲突决策
**Goal**: 用户可以把外部模块导入为统一内部表示，并在写入目标工具前完成校验、冲突检测和决策追踪；首个重点验证对象为 `everything-claude-code`。
**Depends on**: Phase 1
**Requirements**: IMPT-01, IMPT-02, IMPT-03, IMPT-04, CNFL-01, CNFL-02, CNFL-04
**Success Criteria** (what must be TRUE):
  1. 用户可以从本地目录导入模块并转换为系统内部统一表示。
  2. 用户可以从 GitHub 仓库导入模块并转换为系统内部统一表示，且首批实现以 `everything-claude-code` 为验证对象。
  3. 用户可以在导入后看到来源信息、可识别能力、未识别内容诊断，以及 manifest schema 校验结果。
  4. 用户可以在安装前检测命名、路径、版本和目标工具能力冲突。
  5. 用户可以在冲突出现时通过交互式流程选择 `skip`、`rename`、`override` 等策略，并查看最终生效配置的来源说明。
**Plans**: 7 plans

Plans:
- [x] `02-01-PLAN.md` — 固定导入报告、冲突事实与交互式决策 contracts、schema、validator
- [x] `02-06-PLAN.md` — 建立 shared import-pipeline ports、Phase 2 依赖基线与导入报告 contract regression tests
- [x] `02-02-PLAN.md` — 实现本地目录导入 vertical slice，输出 canonical package 与 segmented diagnostics
- [x] `02-03-PLAN.md` — 实现 GitHub archive-first 导入 vertical slice，并用 `everything-claude-code` 样本验证
- [x] `02-04-PLAN.md` — 实现中央 resolution-engine，覆盖四类冲突、推荐动作与 decision ledger
- [x] `02-05-PLAN.md` — 接入 CLI 命令、结构化 report handoff、交互式 conflict prompt、四段式报告 formatter 与中文操作文档
- [x] `02-07-PLAN.md` — 补齐真实 bin、顶层 CLI router 与 smoke verification，关闭 Phase 2 verifier gap

### Phase 3: Codex/Cursor 适配与工件规划
**Goal**: 用户可以从同一套统一模型为 `Codex CLI` 与 `Cursor` 生成目标工件，并明确知道每个模块在各宿主上的支持方式。
**Depends on**: Phase 2
**Requirements**: ADPT-01, ADPT-02, ADPT-03, CNFL-03, MODL-04
**Success Criteria** (what must be TRUE):
  1. 用户可以从同一套统一 manifest 生成 `Codex CLI` 所需的目标工件。
  2. 用户可以从同一套统一 manifest 生成 `Cursor` 所需的目标工件。
  3. 用户可以在无法完整抽象的场景下保留目标工具原生配置或原生工件透传。
  4. 用户可以查看某个模块在目标工具上的支持级别为 `native`、`translated`、`degraded` 或 `unsupported`。
  5. 用户可以查看某个模块实际拥有或声明管理的目标文件路径与工件类型。
**Plans**: 4 plans

Plans:
- [x] `03-01-PLAN.md` — 固定 target-planning contracts、validator、共享 use case skeleton 与中文设计文档
- [x] `03-02-PLAN.md` — 实现 `codex-cli` adapter，规划 `AGENTS.md`、`.codex/config.toml`、skills 与 MCP entries
- [x] `03-03-PLAN.md` — 实现 `cursor` adapter，规划 `.cursor/rules/*.mdc`、root `AGENTS.md` 与 `.cursor/mcp.json`
- [x] `03-04-PLAN.md` — 接入 `generate/report` CLI、格式化 support report、中文文档与回归测试

### Phase 4: 安装、同步与可恢复生命周期
**Goal**: 用户可以把已规划好的工件安全写入目标工具环境，并在后续变更中完成同步、升级、修复、卸载和诊断。
**Depends on**: Phase 3
**Requirements**: SYNC-01, SYNC-02, SYNC-03, SYNC-04, SYNC-05, SYNC-06, SYNC-07, SYNC-08, MODL-02
**Success Criteria** (what must be TRUE):
  1. 用户可以执行安装命令，把解析后的模块安全写入目标工具配置位置，并查看当前已安装模块、来源版本和安装状态。
  2. 用户可以在执行安装或同步前看到 dry-run 结果和文件差异预览。
  3. 用户可以在模块或配置变化后执行同步和更新命令，并让目标工具工件保持最新状态。
  4. 用户可以在安装或同步失败后回滚到上一次成功快照，并通过 repair 命令修复漂移、缺失文件或部分损坏配置。
  5. 用户可以执行 uninstall 和 doctor 命令，分别移除系统托管工件并检查环境、依赖、目标文件和安装状态是否健康。
**Plans**: 5 plans

Plans:
- [x] `04-01-PLAN.md` — 固定 lifecycle state / transaction / diff preview contracts、validator 与中文设计文档
- [x] `04-02-PLAN.md` — 实现 install 与 installed-status vertical slice，接入 state-store、dry-run preview 与 ownership-scoped apply
- [x] `04-03-PLAN.md` — 实现 sync / update vertical slice，复用 planning handoff、managed state rebuild 与 deterministic diff/apply pipeline
- [x] `04-04-PLAN.md` — 实现 rollback / repair / uninstall vertical slice，锚定成功事务快照并严格遵守 ownership / deleteOnUninstall 约束
- [x] `04-05-PLAN.md` — 实现 doctor / lifecycle router / 中文文档与集成验证，输出 drift、trust、dependency 与 support diagnostics

### Phase 5: MCP 安全合并与 Claude 扩展缝
**Goal**: 用户可以安全管理受管 MCP 配置，同时在不扩大 `v1` 宿主范围的前提下保留未来接入 `Claude Code` 的稳定扩展缝。
**Depends on**: Phase 4
**Requirements**: MCP-01, MCP-02, ADPT-04
**Success Criteria** (what must be TRUE):
  1. 用户可以管理由系统声明的 MCP 配置，而不把密钥等敏感值硬编码进共享配置。
  2. 用户可以在不覆盖现有用户凭据的前提下合并系统托管的 MCP 配置。
  3. 用户可以在 CLI 或能力描述中看到 `Claude Code` 的明确适配扩展位，而不会破坏现有 `Codex CLI` 和 `Cursor` 模型。
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. 统一模块契约与作用域基线 | 3/3 | Complete   | 2026-04-16 |
| 2. 导入、规范化与冲突决策 | 7/7 | Complete | 2026-04-20 |
| 3. Codex/Cursor 适配与工件规划 | 4/4 | Complete | 2026-04-21 |
| 4. 安装、同步与可恢复生命周期 | 5/5 | Complete | 2026-04-21 |
| 5. MCP 安全合并与 Claude 扩展缝 | 0/TBD | Not started | - |
