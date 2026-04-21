# Phase 4: 安装、同步与可恢复生命周期 - Context

**Gathered:** 2026-04-21
**Status:** Ready for planning

<domain>
## Phase Boundary

本阶段负责把 Phase 3 已生成的目标工件规划结果安全写入真实宿主环境，并补齐 `install`、`sync`、`update`、`repair`、`uninstall`、`doctor` 与已安装状态查看这条完整 lifecycle 闭环。

本阶段必须建立 `plan -> diff -> apply`、快照回滚、drift 检测、事务记录与可诊断状态视图，但不回退去重做 canonical model、导入/冲突解析或 Phase 3 的 target planning contract，也不提前展开 Phase 5 的 MCP 安全合并与 `Claude Code` 扩展缝。

</domain>

<decisions>
## Implementation Decisions

### 写入模型与安全门禁
- **D-01:** 所有 lifecycle 命令都必须消费可序列化的规划结果或其等价解析快照，严格遵循 `plan -> diff -> apply`，禁止直接绕过 planning report 对宿主环境做黑盒写入。
- **D-02:** 任何会改动文件系统的操作都必须先提供 dry-run / diff preview 与 transaction 摘要；交互模式下默认先展示再确认，非交互模式也必须保留结构化变更说明。
- **D-03:** 写入范围必须受 ownership 约束：只允许修改 Omni Context 已声明管理的路径；对共享文件只允许 marker 或结构化 merge，禁止整文件盲覆盖。

### 受管状态与安装状态视图
- **D-04:** `MODL-02` 的“已安装模块、来源版本和安装状态”必须来自中央受管状态，而不是仅靠宿主文件扫描临时推断；状态至少要记录 manifest/source digest、已应用规划、最后一次成功事务与 scope/target 维度。
- **D-05:** `install`、`sync`、`update`、`repair`、`uninstall`、`doctor` 必须共用同一套 state-store 与 transaction log 语义，避免每个命令各自保存不兼容的“局部状态”。

### 回滚、修复与诊断契约
- **D-06:** 每次成功 apply 后都必须生成可回滚锚点，只备份本次触达且受管的路径；rollback 面向“上一条成功事务”恢复，不做不可解释的全盘文件对比回退。
- **D-07:** `repair` 只修复 Omni Context 拥有 ownership 的缺失、漂移或部分损坏工件；对 `user-owned-overlay` 只能给出诊断与建议，不能静默覆盖用户手改内容。
- **D-08:** `doctor` 默认只读，输出环境依赖、trust gate、路径缺失、ownership 冲突、drift 与 unsupported/degraded explain，并给出可执行的 remediation 建议。

### 命令面与作用域呈现
- **D-09:** Phase 4 的 CLI surface 应显式引入 `install`、`sync`、`update`、`repair`、`uninstall`、`doctor` 与已安装状态查看命令，而不是继续把 lifecycle 语义混入 `generate/report`。
- **D-10:** 每条 lifecycle 命令在执行前都必须明确展示作用域（`global` / `project`）、目标宿主（`codex-cli` / `cursor`）和将触达的路径集合，避免 home scope 与 repo scope 被隐式混淆。

### the agent's Discretion
- state-store 最终落在 `SQLite`、文件快照目录还是轻量索引文件的具体实现细节
- diff preview 的终端展示格式，以及 JSON / 文本双输出的组织方式
- 事务编号、快照目录命名与 rollback 指针的具体序列化格式
- `doctor` 输出按 target、path、transaction 还是 drift category 分组的默认呈现方式

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### 项目与阶段边界
- `.planning/PROJECT.md` — 产品定位、`v1` 范围、中央解析层约束与“不允许黑盒写入”的总体原则
- `.planning/REQUIREMENTS.md` — Phase 4 对应需求 `MODL-02`、`SYNC-01` 到 `SYNC-08` 的正式定义
- `.planning/ROADMAP.md` — Phase 4 的目标、成功标准与和 Phase 5 的边界
- `.planning/STATE.md` — 当前项目状态与“Phase 4 context gathered / next step is planning”的会话上下文

### 前序阶段决策与交付
- `.planning/phases/01-capability-model-and-scope-baseline/01-CONTEXT.md` — strict lockfile、ownership 语义、scope precedence 与 support status 的已锁定基线
- `.planning/phases/02-import-normalization-and-conflict-resolution/02-CONTEXT.md` — import handoff、central resolution-engine、decision ledger 与 provenance 约束
- `.planning/phases/03-codex-cursor/03-CONTEXT.md` — Phase 3 与 Phase 4 的边界、planning result 的 inspectable contract、native passthrough 与 lifecycle 输入前提
- `.planning/phases/03-codex-cursor/03-RESEARCH.md` — `Codex CLI` / `Cursor` 目标 surface、ownership planning、support explain 与 Phase 4 生命周期衔接约束
- `.planning/phases/03-codex-cursor/03-01-SUMMARY.md` — target planning layer、deterministic sorting 与 Phase 4 可复用的 shared orchestration
- `.planning/phases/03-codex-cursor/03-02-SUMMARY.md` — Codex planner 的 trust gate、ownershipMode 与 uninstall 语义
- `.planning/phases/03-codex-cursor/03-03-SUMMARY.md` — Cursor planner 的 degraded/unsupported 边界与 root `AGENTS.md` overlay 约束
- `.planning/phases/03-codex-cursor/03-04-SUMMARY.md` — `generate targets` / `report support` 现有 CLI handoff，以及 Phase 4 不应回退到 planning-only 的事实

### 合同、文档与研究约束
- `docs/canonical-contracts.md` — canonical model、ownership claim、effective config 与 resolved snapshot 的基础语义
- `docs/import-and-conflict-resolution.md` — Phase 2 CLI handoff、report/decision 输入输出与不提前写入目标环境的边界
- `docs/target-artifact-planning.md` — `TargetPlanningReport`、`renderMode`、`ownershipMode` 与 Phase 4 `plan -> diff -> apply` 的直接输入语义
- `.planning/research/SUMMARY.md` — Safe Sync Lifecycle 的研究结论、`SQLite` 候选、transaction log、rollback 与 doctor 的总体建议
- `.planning/research/PITFALLS.md` — 黑盒安装、目录 ownership 不清、drift 管理缺失与用户信任风险的规避要求

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/application/use-cases/generate-target-plans.ts`：已经固定 `TargetPlanningInput -> TargetPlanningReport` 的共享编排，可作为 Phase 4 apply pipeline 的上游输入。
- `src/domain/contracts/target-artifact-plan.ts`：已提供 `outputPath`、`ownershipMode`、`deleteOnUninstall`、`reasonCode`、`inputArtifacts`，足够支撑 diff、uninstall、doctor explain。
- `src/domain/contracts/resolved-lockfile.ts`：已定义 `ownershipClaims`、`effectiveConfig`、`supportOutcomes`，适合作为 lifecycle state 与 rollback 基线的 contract 来源。
- `src/target-adapters/codex-cli/plan-codex-artifacts.ts` 与 `src/target-adapters/cursor/plan-cursor-artifacts.ts`：已经把 `AGENTS.md` overlay、skill/rule generated artifact、delete-on-uninstall 语义显式编码，可直接反向约束 apply/uninstall 行为。
- `src/cli/format-target-plan-report.ts`：已有 deterministic report formatter，可复用于 dry-run / doctor 的文本输出骨架。
- `src/cli/run-omni-context.ts`：当前 CLI 仍是薄 router，适合继续按 lifecycle verb 扩展，而不是把执行逻辑塞回入口。

### Established Patterns
- 当前代码库持续采用 `schema + contract + validator + tests` 的 contract-first 模式，Phase 4 的 transaction/state/diff contract 也应延续这一结构。
- Phase 3 已经把 ownership 统一为 `authoritative-state`、`generated-artifact`、`user-owned-overlay`，Phase 4 不应发明另一套写入/删除权限词汇。
- 现有 planning/report 输出强调 deterministic sort 和 reason code explain，说明 Phase 4 的 diff、doctor、rollback 也应保持可序列化、可比较、可诊断。

### Integration Points
- Phase 4 需要把 `generate targets` 产出的 `TargetPlanningReport` 连接到新的 sync/apply engine，而不是重新从 source/provider 再跑一遍不透明逻辑。
- lifecycle state 必须能关联 source digest、planning report、ownership claims 和 transaction history，保证 install/sync/update/rollback 使用同一份 provenance 链路。
- `doctor` 与 `repair` 需要直接复用 Phase 3 的 `reasonCode` / `supportStatus` 解释能力，把“为什么这样写/为什么不能写”暴露给用户。
- 当前仓库还没有任何真实写盘引擎或状态存储实现，说明 Phase 4 的主要新增点就是 sync-engine 与 state-store 本身。

</code_context>

<specifics>
## Specific Ideas

- 生命周期能力必须优先保护用户信任：先看 diff，再 apply；失败可回滚；不要让用户猜系统改了什么。
- Phase 4 应继续沿用 Phase 3 已有的 `generate/report` handoff，而不是重建一条新的黑盒入口。
- `doctor` 不应只是“是否健康”的布尔值，而应能解释 trust gate、ownership、drift 和 unsupported/degraded 的具体原因。
- `repair` 的边界要收紧在受管路径内，尤其不能因为想“修好”就覆盖用户自管的 `AGENTS.md` overlay。

</specifics>

<deferred>
## Deferred Ideas

- MCP 密钥注入、现有用户凭据保留与更细粒度安全 merge 策略 —— 属于 Phase 5
- `Claude Code` 正式 adapter seam 收口与第三宿主 lifecycle 扩展 —— 属于 Phase 5
- profile、registry / marketplace、团队级分发与 SaaS 化能力 —— 超出当前阶段范围

</deferred>

---
*Phase: 04-lifecycle*
*Context gathered: 2026-04-21*
