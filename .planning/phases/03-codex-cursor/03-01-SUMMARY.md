---
phase: 03-codex-cursor
plan: "01"
subsystem: contracts
tags: [planning, contracts, schema, validator, use-case]
requires:
  - phase: 02-import-normalization-and-conflict-resolution
    provides: canonical contracts, import report handoff, resolution-engine outputs
provides:
  - shared target planning contracts
  - target planning schema validator
  - deterministic target planning use case
  - Chinese planning layer design doc
affects: [03-02, 03-03, 03-04, phase-04-lifecycle]
tech-stack:
  added: []
  patterns: [contract-first, target-agnostic planning orchestration, deterministic sorting]
key-files:
  created:
    - docs/target-artifact-planning.md
    - schema/target-artifact-plan.schema.json
    - src/domain/contracts/target-planning-input.ts
    - src/domain/contracts/target-artifact-plan.ts
    - src/domain/contracts/validators/validate-target-artifact-plan.ts
    - src/application/use-cases/generate-target-plans.ts
    - tests/contracts/target-artifact-plan.test.ts
    - tests/application/generate-target-plans.test.ts
  modified:
    - src/domain/contracts/index.ts
key-decisions:
  - "Phase 3 先引入 target planning layer，而不是直接把宿主文件格式写进核心层。"
  - "supportStatus 与 renderMode 分离建模，避免把支持质量和落地方式混成一个字段。"
  - "共享 use case 只装配 planning result，不承载任何 target-specific merge 或写盘行为。"
patterns-established:
  - "Target-planning contract: 以 `TargetPlanningInput -> TargetPlanningReport` 作为双宿主共享边界。"
  - "Deterministic planning sort: 统一按 `target -> outputPath -> artifactId` 排序，便于 diff 与 snapshot。"
requirements-completed: [CNFL-03, MODL-04]
duration: 31min
completed: 2026-04-21
---

# Phase 3: Codex/Cursor 适配与工件规划 Summary

**共享 target planning contracts、schema validator 与 deterministic orchestration use case，为双宿主 adapter 固定 inspectable planning layer**

## Performance

- **Duration:** 31 min
- **Started:** 2026-04-21T02:39:00Z
- **Completed:** 2026-04-21T03:10:29Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- 建立了 `TargetPlanningInput`、`TargetArtifactPlan`、`TargetPlanningReport` 等共享 contract，并补齐 JSON Schema + validator。
- 新增了中文设计文档，明确 `supportStatus`、`renderMode`、`ownershipMode` 与 Phase 3 阶段边界。
- 实现了 `generateTargetPlans` 与 `createTargetPlanningInputFromResolvedLockfile`，为 `codex-cli` / `cursor` adapter 提供统一 orchestration 入口。

## Task Commits

Each task was committed atomically:

1. **Task 1: 定义 target-planning contracts、validator 与中文设计文档** - `48cf136` (feat)
2. **Task 2: 实现共享 generateTargetPlans use case skeleton 与确定性排序** - `e785441` (feat)

**Plan metadata:** pending

## Files Created/Modified

- `docs/target-artifact-planning.md` - 说明 Phase 3 planning layer 的共享语义与阶段边界
- `schema/target-artifact-plan.schema.json` - 约束 planning report 结构
- `src/domain/contracts/target-planning-input.ts` - Phase 3 共享 planning input contract
- `src/domain/contracts/target-artifact-plan.ts` - Phase 3 planning report / explanation contract
- `src/domain/contracts/validators/validate-target-artifact-plan.ts` - planning report validator
- `src/domain/contracts/index.ts` - 导出新的 planning contracts
- `src/application/use-cases/generate-target-plans.ts` - target-agnostic orchestration use case
- `tests/contracts/target-artifact-plan.test.ts` - contract / validator 回归测试
- `tests/application/generate-target-plans.test.ts` - use case 回归测试

## Decisions Made

- 共享 planning layer 直接复用 `ResolvedLockfile` 的 ownership 语义，不另起一套 ownership 词汇。
- 共享 use case 通过 planner dependency injection 对接 adapter，避免应用层 import 宿主细节。
- unsupported artifacts 不在 planning 阶段被过滤，而是显式保留到 support report。

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- 子 agent 在当前运行环境中没有及时返回完成信号，但其 Task 1 实际已经落地并提交。后续通过本地 spot-check 识别已完成结果，再继续完成 Task 2。

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `03-02` 与 `03-03` 现在可以并行对接 `codex-cli` / `cursor` adapter，因为共享 planning contracts 和 orchestration 已稳定。
- `03-04` 已可依赖本计划的 planning report contract 接入 `generate/report` CLI。

---
*Phase: 03-codex-cursor*
*Completed: 2026-04-21*
