# Phase 3: Codex/Cursor 适配与工件规划 - Context

**Gathered:** 2026-04-21
**Status:** Ready for planning

<domain>
## Phase Boundary

本阶段负责基于 Phase 1 的 canonical model 和 Phase 2 的导入/冲突决策结果，为 `Codex CLI` 与 `Cursor` 生成可检查的目标工件规划结果，并输出每个 artifact 在各宿主上的支持级别、ownership 路径与来源说明。

本阶段停止在 adapter/render planning 与 support report generation，不直接写入用户真实环境，也不进入 install、sync、update、rollback、repair 或 doctor 生命周期。

</domain>

<decisions>
## Implementation Decisions

### 适配器边界
- **D-01:** Phase 3 的 target adapter 只能消费 canonical contracts、`ImportReport`、冲突决策和 effective config 结果，目标工具特有的冲突处理逻辑不得回流到 importer 或 `resolution-engine`。
- **D-02:** 每个宿主的适配应拆成 `capability mapping -> render planning` 两层：前者判断 `native` / `translated` / `degraded` / `unsupported`，后者只生成确定性的目标工件规划结果。
- **D-03:** 同一份解析输入必须能在一次流程中同时生成 `Codex CLI` 与 `Cursor` 的规划结果，确保跨宿主差异是显式可比较的，而不是分别运行两套黑盒逻辑。

### 输出形态与支持报告
- **D-04:** Phase 3 的主输出是“可检查的规划结果”，而不是直接写文件；用户必须能在进入 Phase 4 前看到目标工件、ownership claim、support outcome 与来源解释。
- **D-05:** 支持报告必须细化到 `artifact x target` 粒度，并解释某项结果为何是 `native`、`translated`、`degraded` 或 `unsupported`，不能只输出宿主级汇总。
- **D-06:** 工件规划结果必须同时声明目标路径、工件类型和托管模式，为后续 dry-run diff、apply、rollback 与 uninstall 提供稳定输入。

### Native Passthrough 与降级策略
- **D-07:** 当某个 artifact 已经是宿主可直接消费的原生形态，且不会破坏 ownership 或 provenance 时，优先保留 `native passthrough`，不要为了“统一”而重新合成内容。
- **D-08:** 当无法做到完整等价映射时，必须保留显式的 `degraded` / `unsupported` 输出和原因说明，禁止在规划阶段静默丢弃 artifact。
- **D-09:** 具体到 `Codex CLI` 与 `Cursor` 的原生文件形态、合并语义和支持边界，进入 research / planning 时必须按最新官方行为再次复核；Phase 3 context 先锁定“需要显式复核”，不提前假定所有细节已稳定。

### CLI 与阶段边界
- **D-10:** Phase 3 CLI 应围绕 `generate` / `inspect` / `report` 这类规划命令设计，并直接复用 Phase 2 的 report handoff，而不是提前混入 install/sync 语义。
- **D-11:** 规划输出必须保持确定性和可序列化，便于后续进入 lockfile 快照、diff preview 和生命周期命令时复用，而不是生成一次性临时结构。

### the agent's Discretion
- Phase 3 CLI 的具体命令命名与参数组织
- `Codex CLI` / `Cursor` 规划输出是否落为单一 report 还是拆分为 plan + report 双文件
- adapter shared utilities 的目录结构，以及 render planner 与 report builder 的文件拆分
- support report 的展示维度是按 target 分组、按 artifact 分组，还是同时提供两种视图

</decisions>

<specifics>
## Specific Ideas

- 规划结果应让用户一眼看出同一 artifact 在 `Codex CLI` 和 `Cursor` 上分别会生成什么、降级了什么、为什么降级。
- 用户已经接受“先按推荐默认推进”，因此本阶段上下文优先锁定稳健、可解释、可复盘的路径，而不是追求最激进的自动写入。
- `native passthrough` 应作为一等策略保留，避免把宿主原生能力错误地压扁成统一 DSL。
- 在进入实现前，需要重新核对 `Codex CLI` 与 `Cursor` 最新官方文档，确认目标文件形态和 merge 行为没有漂移。

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### 项目与阶段边界
- `.planning/PROJECT.md` — 产品定位、`v1` 双宿主优先级、中央解析层约束与非目标范围
- `.planning/REQUIREMENTS.md` — Phase 3 对应需求 `ADPT-01`、`ADPT-02`、`ADPT-03`、`CNFL-03`、`MODL-04`
- `.planning/ROADMAP.md` — Phase 3 的目标、成功标准与和 Phase 4 的边界
- `.planning/STATE.md` — 当前项目状态与“Phase 3 ready to plan”的上下文

### 前序阶段决策与交付
- `.planning/phases/01-capability-model-and-scope-baseline/01-CONTEXT.md` — canonical model、support status、ownership 与 strict lockfile 的已锁定决策
- `.planning/phases/02-import-normalization-and-conflict-resolution/02-CONTEXT.md` — import pipeline、central resolution-engine、交互式冲突决策与 provenance 的已锁定边界
- `docs/canonical-contracts.md` — `CapabilityPackage`、`ArtifactNode`、`SupportStatus`、`ResolvedLockfile`、`EffectiveConfigView` 的统一语义
- `docs/import-and-conflict-resolution.md` — Phase 2 CLI handoff、report 结构与当前停止边界

### 架构与研究约束
- `.planning/research/SUMMARY.md` — Phase 3 推荐交付面、双宿主适配原则与需再次复核的官方行为
- `.planning/research/STACK.md` — `config.toml`、`.cursor/mcp.json`、`.cursor/rules/*.mdc` 等目标工件方向与相关技术栈建议
- `.planning/research/PITFALLS.md` — ownership 冲突、配置层级盲区、黑盒写入和能力误判等必须规避的风险

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/domain/contracts/artifact-node.ts`：已经固定 `targetIds`、artifact kinds 与 per-target support 结构，可直接作为 adapter 输入边界。
- `src/domain/contracts/support-status.ts`：已锁定 `native`、`translated`、`degraded`、`unsupported`，Phase 3 不应重新发明支持级别语义。
- `src/domain/contracts/effective-config-view.ts`：已提供可解释的 effective config 行结构，适合作为 support / provenance 报告的基础视图。
- `src/domain/contracts/resolved-lockfile.ts`：已经定义 `effectiveConfig`、`supportOutcomes`、`ownershipClaims`，可直接反向约束 Phase 3 规划输出。
- `src/import-pipeline/*`：已能把本地/GitHub 来源规范化为 canonical packages，为 Phase 3 提供稳定输入。
- `src/resolution-engine/*`：已能检测冲突、应用决策并构建来源解释，避免 adapter 再做一遍 conflict logic。
- `src/commands/import/*`、`src/commands/resolve/conflicts.ts`、`src/cli/run-omni-context.ts`：现有 CLI handoff 已经打通，可作为新增规划命令的接入面。

### Established Patterns
- 当前代码库已经稳定使用 `schema/*.schema.json + contract + validator + tests` 的模式，新 adapter/planner contract 应继续沿用。
- 当前核心层保持 target-agnostic，所有宿主差异都还没有写进 `src/`，这正适合在 Phase 3 引入薄适配器层，而不是回改前两阶段。
- Phase 2 已经把 `ImportReport -> detect/recommend -> resolve` 这条 handoff 固定下来，Phase 3 最稳的接法是消费这条结果链路，而不是重新解析 source snapshot。

### Integration Points
- Phase 3 需要把 `ImportReport`、`ResolveImportConflictsResult` 或后续 lockfile 快照连接到 target adapter / render planner。
- Phase 3 输出的工件规划、support report 和 ownership plan 会成为 Phase 4 install/sync/diff/rollback 的直接输入。
- 测试层已经覆盖 contracts、import pipeline、resolution engine 与 CLI router，Phase 3 可以沿着同样的 unit/integration 分层补 adapter 与 planner coverage。

</code_context>

<deferred>
## Deferred Ideas

- 真实写入 `Codex CLI` / `Cursor` 环境、dry-run diff、rollback、repair、doctor —— 属于 Phase 4
- `Claude Code` 正式适配与第三宿主扩展缝收口 —— 属于 Phase 5
- 自动 profile 精简、全自动冲突合并与团队级 marketplace —— 超出当前阶段范围

</deferred>

---
*Phase: 03-codex-cursor*
*Context gathered: 2026-04-21*
