# Phase 2: 导入、规范化与冲突决策 - Context

**Gathered:** 2026-04-17
**Status:** Ready for planning

<domain>
## Phase Boundary

本阶段负责把本地目录与 GitHub 仓库中的外部生态模块导入为 Omni Context 的统一内部表示，并在任何目标工具写入之前完成 schema 校验、来源追踪、规范化诊断、冲突检测与交互式决策建模。

本阶段的首个 GitHub 验证对象固定为 `everything-claude-code`。本阶段不实现 `Codex CLI` / `Cursor` 的最终目标工件生成，也不进入安装、同步、回滚或 doctor 生命周期。

</domain>

<decisions>
## Implementation Decisions

### 导入源模型
- **D-01:** 导入链路按 `ingest -> normalize` 两段拆分实现；ingest 只负责读取本地目录或 GitHub 仓库原始内容，normalize 只负责转换为 canonical model，禁止把读取逻辑和内部建模耦合在一起。
- **D-02:** 本地目录与 GitHub 仓库统一收敛为同一种 source provider 语义，至少包含 `provider`、`ref`、可选 `subpath`、可复现版本锚点与采集元信息，避免后续解析层再区分“来自磁盘还是来自远端”。
- **D-03:** `everything-claude-code` 作为首个 GitHub 输入源时，应被视为外部 source provider 的验证样本，而不是特殊分支或硬编码例外。

### 规范化与诊断输出
- **D-04:** 导入结果必须同时输出三类信息：来源信息与 provenance、已识别能力摘要、未识别内容/跳过内容诊断；这三类输出缺一不可。
- **D-05:** manifest/schema 校验结果必须在导入阶段显式暴露，不能延迟到安装阶段才报错；错误信息应尽量定位到具体字段或路径。
- **D-06:** 规范化输出应区分“成功映射”“部分映射”“未映射”三种状态，为后续 `degraded` 与 `unsupported` 判断提供前置依据。

### 冲突检测边界
- **D-07:** 冲突检测至少覆盖命名冲突、路径冲突、版本冲突和目标工具能力冲突，并统一进入中央 `resolution-engine`，不能分散到 adapter 或 importer 各自处理。
- **D-08:** 命名冲突默认拒绝静默覆盖，优先要求显式 `rename` 或 namespace 化；路径冲突若会影响 ownership 或写入正确性，应直接升级为 `hard-fail`。
- **D-09:** 目标能力冲突与不完整映射要沿用 Phase 1 已锁定的 `native` / `translated` / `degraded` / `unsupported` 语义，并把风险等级与是否允许继续明确分开建模。

### 交互式决策流程
- **D-10:** `v1` 冲突解决流程以交互式策略为默认，首批必须支持 `skip`、`rename`、`override`；如需扩展 `vendor` 等策略，可作为 planner 的实现裁量，但不能替代这三项最小集合。
- **D-11:** 每个冲突决策都必须能追溯到来源模块、冲突类型、选择动作与最终 effective config 结果，便于后续 diff、rollback 与 doctor 复盘。
- **D-12:** CLI 交互层应提供推荐方案，但最终输出必须保留“为什么是这个结果”的来源说明，不能只给最终值不给 provenance。

### the agent's Discretion
- source provider 的具体 TypeScript 接口拆分方式，以及是否额外引入 fetch/cache 层抽象
- 诊断输出的数据结构是单一 report 还是按 ingest/normalize/conflict 分段 report
- 冲突决策在 CLI 中采用单步 prompt 还是 plan-first 的多步确认形式
- `rename` 策略采用 alias table、namespace 前缀还是目标侧局部重命名的具体实现

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### 项目与阶段边界
- `.planning/PROJECT.md` — 产品定位、`v1` 范围、`everything-claude-code` 的战略地位，以及交互式冲突处理原则
- `.planning/REQUIREMENTS.md` — Phase 2 对应需求 `IMPT-01`、`IMPT-02`、`IMPT-03`、`IMPT-04`、`CNFL-01`、`CNFL-02`、`CNFL-04`
- `.planning/ROADMAP.md` — Phase 2 的目标、成功标准与与后续 Phase 3/4 的边界
- `.planning/STATE.md` — 当前项目状态、已完成 Phase 1、当前焦点已切换到 Phase 2

### 前序阶段决策
- `.planning/phases/01-capability-model-and-scope-baseline/01-CONTEXT.md` — 已锁定的 canonical model、strict lockfile、support status 与 `everything-claude-code` 首个输入源决策
- `.planning/phases/01-capability-model-and-scope-baseline/01-VERIFICATION.md` — Phase 1 已验证通过，可进入 ECC 导入、规范化和冲突决策

### 架构与研究约束
- `docs/canonical-contracts.md` — canonical contracts、scope precedence、strict lockfile 与风险建模入口
- `.planning/research/SUMMARY.md` — 推荐五层架构、central resolution engine、禁止黑盒自动冲突合并
- `.planning/research/ARCHITECTURE.md` — `ingest/normalize` 分层、冲突归口 `resolution-engine`、source provider 与 diagnostics 分工
- `.planning/research/FEATURES.md` — `v1` 必做的外部模块导入、规范化与交互式冲突解决能力
- `.planning/research/PITFALLS.md` — 命名冲突、目录 ownership、导入即落盘、指令链冲突等反模式
- `.planning/research/STACK.md` — Ajv、oclif、`@inquirer/prompts`、`semver` 等与本阶段直接相关的技术选择建议

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/domain/contracts/capability-package.ts`：已经定义 capability package manifest，是导入后目标对象的核心入口。
- `src/domain/contracts/artifact-node.ts`：可作为 normalize 后 artifact graph 节点的直接承载类型。
- `src/domain/contracts/resolution-decision.ts`：已具备 `status`、`risk`、`selectedSource`、`overriddenBy`，适合承载冲突决策输出。
- `src/domain/contracts/resolved-lockfile.ts`：后续可作为导入+解析成功后的快照出口，尤其适合记录 support outcomes 与 ownership claims。
- `src/domain/contracts/validators/validate-capability-package.ts`：可直接复用为导入阶段 manifest 校验入口。
- `src/domain/contracts/validators/validate-resolved-lockfile.ts`：为后续解析快照或 fixture 校验提供现成验证器。
- `src/shared/errors/omni-context-error.ts`：可作为 ingest/normalize/conflict 流程的统一错误基类。

### Established Patterns
- 当前仓库已经采用 `schema/*.schema.json` + TypeScript contract + Ajv validator 的三层契约模式，新导入与规范化模块应延续该结构，而不是只写临时对象。
- 现有测试集中在 `tests/contracts/*`，说明当前代码库更适合先从纯函数和 schema fixture 测试切入，再逐步扩展 importer/integration 测试。
- 项目目前以 canonical model 为核心，尚未出现 target-specific adapter 代码，因此 Phase 2 应继续保持 target-agnostic 的内部接口设计。

### Integration Points
- Phase 2 新增的 importer / normalizer / diagnostics / conflict policy 会直接连接到 `src/domain/contracts/*` 这组契约，而不是绕开它们另建平行模型。
- 冲突决策输出需要与 `ResolutionDecision`、`EffectiveConfigView`、`ResolvedLockfile` 对齐，避免 Phase 3/4 再次重写结果结构。
- `tests/contracts/*.test.ts` 里已经有 `everything-claude-code` 的 source ref 样例，可作为 Phase 2 fixture 命名与测试数据的起点。

</code_context>

<specifics>
## Specific Ideas

- GitHub 导入的首个样本明确使用 `everything-claude-code`，优先验证真实生态仓库而不是手写 toy fixture。
- 用户已经接受“按推荐默认推进”，因此本阶段上下文以稳健、可解释、可复盘为优先，不追求自动化黑盒决策。
- 冲突处理要体现“推荐方案 + 最终来源解释”，而不是只让用户在 `overwrite` 和 `skip` 之间盲选。
- 导入链路要优先证明“外部生态可以被纳入 canonical model”，而不是急着生成宿主文件。

</specifics>

<deferred>
## Deferred Ideas

- `vendor` 作为额外冲突策略可以在规划时评估，但不作为本阶段必须交付的最小能力
- 反向导入整个生态仓库并自动生成完整 portable module skeleton — 价值高，但更适合 `v1.1+`
- 最终目标工件生成与宿主侧文件落盘 — 属于 Phase 3 / Phase 4，不在本阶段展开

</deferred>

---
*Phase: 02-import-normalization-and-conflict-resolution*
*Context gathered: 2026-04-17*
