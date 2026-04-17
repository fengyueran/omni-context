---
phase: 02-import-normalization-and-conflict-resolution
plan: 01
subsystem: infra
tags: [typescript, ajv, json-schema, contracts, import-pipeline, resolution-engine]
requires:
  - phase: 01-capability-model-and-scope-baseline
    provides: capability-package、support-status、resolution-decision 与 schema/validator 基线
provides:
  - Phase 2 导入报告、冲突事实与交互式动作 contracts
  - import-report schema family 与 Ajv 校验入口
  - source snapshot 与 segmented diagnostics 的统一 handoff
affects: [phase-02-02, phase-02-04, phase-02-05, import-pipeline, resolution-engine]
tech-stack:
  added: []
  patterns: [segmented-import-report, schema-family-validation, alias-preserving-resolution-actions]
key-files:
  created:
    - src/domain/contracts/source-snapshot.ts
    - src/domain/contracts/import-report.ts
    - src/domain/contracts/import-conflict.ts
    - src/domain/contracts/interactive-resolution.ts
    - src/domain/contracts/validators/validate-import-report.ts
    - schema/source-snapshot.schema.json
    - schema/import-report.schema.json
    - schema/import-conflict.schema.json
    - schema/interactive-resolution.schema.json
  modified:
    - src/domain/contracts/import-diagnostics.ts
    - src/domain/contracts/index.ts
    - schema/import-diagnostics.schema.json
key-decisions:
  - "ImportReport 固定为 source、recognition、schema、conflicts 四段显式 diagnostics，加 packages 与 provenance 一起作为后续 resolution handoff。"
  - "ImportConflict 与 InteractiveResolutionDecision 分离，保证 rename 保留 originalArtifactId/finalArtifactId，而不是就地改写 ID。"
  - "validateImportReport 直接装载 Phase 1 + Phase 2 schema family，并在错误消息中同时输出 instancePath 与 schemaPath。"
patterns-established:
  - "Pattern 1: source provider 先产出 SourceSnapshot，再由 recognizer/normalizer 消费，避免 ingest 与 canonical modeling 耦合。"
  - "Pattern 2: 导入期 schema 校验必须在 report 级别完成，并把路径级错误放进结构化 diagnostics。"
requirements-completed: [IMPT-03, IMPT-04, CNFL-01, CNFL-04]
duration: 3min
completed: 2026-04-17
---

# Phase 2 Plan 01: 导入 contracts Summary

**Phase 2 现已固定 SourceSnapshot、ImportReport、ImportConflict、InteractiveResolutionDecision 与 report validator，后续 importer 和 resolution-engine 可以围绕同一份 JSON handoff 推进。**

## Performance

- **Duration:** 3 min
- **Started:** 2026-04-17T16:42:33+08:00
- **Completed:** 2026-04-17T16:45:07+08:00
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments
- 建立了 `SourceSnapshot`、`ImportDiagnostics`、`ImportReport` 契约及其 schema，锁定导入报告的四段式结构。
- 建立了 `ImportConflict`、`InteractiveResolutionDecision` 契约，固定 `skip`、`rename`、`override` 动作集。
- 增加了 `validateImportReport()`，让导入期即可获得带 `instancePath` / `schemaPath` 的 schema 错误。

## Task Commits

Each task was committed atomically:

1. **Task 1: 定义导入报告基础 contracts 与 schema** - `c06b23c` (feat)
2. **Task 2: 固定冲突事实、交互式决策与导入报告 validator** - `bb21d10` (feat)

**Plan metadata:** pending

## Files Created/Modified
- `src/domain/contracts/source-snapshot.ts` - 定义 local/github 导入快照及原始 entry 结构。
- `src/domain/contracts/import-diagnostics.ts` - 定义 segmented diagnostics，包括 recognition/schema/conflicts 分段。
- `src/domain/contracts/import-report.ts` - 定义 importer 与 resolution-engine 共享的顶层 handoff。
- `src/domain/contracts/import-conflict.ts` - 定义四类冲突事实与候选来源描述。
- `src/domain/contracts/interactive-resolution.ts` - 定义 `skip` / `rename` / `override` 三种交互式动作。
- `src/domain/contracts/validators/validate-import-report.ts` - 基于 Ajv2020 装载完整 schema family 校验导入报告。
- `schema/*.schema.json` - 提供 Phase 2 对应的 source snapshot、report、conflict、interactive resolution schema。
- `src/domain/contracts/index.ts` - 暴露新增 contracts 与 validator 的统一导出入口。

## Decisions Made
- 采用四段式 diagnostics，而不是把导入问题压缩成单一 message 列表，确保 source/recognition/schema/conflicts 可以分别被 CLI 和 resolution-engine 复用。
- `rename` 决策合同只记录别名映射，不允许原地改写 artifact ID，为后续 ledger、rollback 和 provenance 解释留出稳定锚点。
- report validator 延续现有 schema-family 模式，直接加载 Phase 1 与 Phase 2 schema，避免下游 importer 各自拼接校验规则。

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `gsd-tools` 已正确更新 requirement 勾选，但 `STATE.md` 与 `ROADMAP.md` 的展示字段没有同步刷新；已在完成 Summary 后手工校正计划进度与当前状态。

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- `02-02` 和 `02-03` 可以直接基于 `SourceSnapshot` / `ImportReport` 构建本地与 GitHub importer。
- `02-04` 可以直接消费 `ImportConflict` 与 `InteractiveResolutionDecision` 进入 detector、ledger 和 explanation 实现。

---
*Phase: 02-import-normalization-and-conflict-resolution*
*Completed: 2026-04-17*

## Self-Check: PASSED

- FOUND: `.planning/phases/02-import-normalization-and-conflict-resolution/02-01-SUMMARY.md`
- FOUND: `c06b23c`
- FOUND: `bb21d10`
