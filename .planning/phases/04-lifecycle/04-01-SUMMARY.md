---
phase: 04-lifecycle
plan: "01"
subsystem: lifecycle-foundation
tags: [contracts, schema, validator, preview, lifecycle]
requires:
  - phase: 03-codex-cursor
    provides: target planning contracts, ownershipMode, reasonCode, deterministic planning input
provides:
  - managed installation state contract
  - lifecycle transaction contract
  - managed state and transaction validators
  - deterministic transaction preview builder
  - Chinese lifecycle design doc
affects: [04-02, 04-03, 04-04, 04-05]
tech-stack:
  added: []
  patterns: [contract-first, deterministic-preview, ownership-aware-lifecycle]
key-files:
  created:
    - docs/sync-lifecycle.md
    - schema/managed-installation-state.schema.json
    - schema/lifecycle-transaction.schema.json
    - src/domain/contracts/managed-installation-state.ts
    - src/domain/contracts/lifecycle-transaction.ts
    - src/domain/contracts/validators/validate-managed-installation-state.ts
    - src/domain/contracts/validators/validate-lifecycle-transaction.ts
    - src/application/use-cases/build-transaction-preview.ts
    - tests/contracts/managed-installation-state.test.ts
    - tests/contracts/lifecycle-transaction.test.ts
    - tests/application/build-transaction-preview.test.ts
  modified:
    - src/domain/contracts/index.ts
key-decisions:
  - "Phase 4 生命周期从 `TargetPlanningReport` 出发，而不是重新从 source/provider 推断 desired state。"
  - "preview / apply / rollback / repair / uninstall / doctor 共用 `ManagedInstallationState` 与 `LifecycleTransaction`。"
  - "delete preview 必须遵守 ownership 约束；不可安全删除的 overlay 只产出 diagnostic，不生成 delete row。"
patterns-established:
  - "Lifecycle preview rows 固定按 `target -> outputPath -> artifactId` 排序。"
  - "状态快照记录 module 视图与 artifact 视图两层信息，为 install status 与 path diff 同时服务。"
requirements-completed: []
duration: 12min
completed: 2026-04-21
---

# Phase 4: 安装、同步与可恢复生命周期 Summary

**建立 Phase 4 的 lifecycle foundation：managed state、transaction contract、preview builder，以及中文生命周期设计文档。**

## Performance

- **Duration:** 12 min
- **Completed:** 2026-04-21
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments

- 新增 `ManagedInstallationState` 与 `LifecycleTransaction` 两组 contract，固定已安装状态、事务预览、backup pointer 与 diagnostics 的共享语义。
- 新增对应的 JSON Schema 与 Ajv validator，保证 lifecycle state / transaction 可以在命令复用前先被强校验。
- 实现 `buildTransactionPreview(...)`，把 `TargetPlanningReport` 和 prior managed state 组装为 deterministic preview。
- 新增中文文档 `docs/sync-lifecycle.md`，明确 `plan -> diff -> apply`、rollback anchor、ownership-aware merge 与 Phase 4 边界。

## Task Commits

当前回合以内联方式执行，尚未拆成逐 task 原子提交；本计划结果会在本次执行收口时统一提交。

## Files Created/Modified

- `docs/sync-lifecycle.md` - 说明 Phase 4 生命周期 contract、preview/apply/rollback 关系与 ownership 边界。
- `schema/managed-installation-state.schema.json` - 约束受管安装状态结构。
- `schema/lifecycle-transaction.schema.json` - 约束 preview / apply / rollback 共用事务结构。
- `src/domain/contracts/managed-installation-state.ts` - 定义受管模块与受管 artifact 状态 contract。
- `src/domain/contracts/lifecycle-transaction.ts` - 定义 transaction row、backup pointer 与 diagnostics contract。
- `src/domain/contracts/validators/validate-managed-installation-state.ts` - managed state validator。
- `src/domain/contracts/validators/validate-lifecycle-transaction.ts` - lifecycle transaction validator。
- `src/domain/contracts/index.ts` - 导出新增 contract 与 validator。
- `src/application/use-cases/build-transaction-preview.ts` - 从 planning report 构造 deterministic preview。
- `tests/contracts/managed-installation-state.test.ts` - managed state contract regression tests。
- `tests/contracts/lifecycle-transaction.test.ts` - lifecycle transaction contract regression tests。
- `tests/application/build-transaction-preview.test.ts` - preview builder regression tests。

## Decisions Made

- `ManagedInstallationState` 同时保存 module 级状态和 artifact 级状态，避免后续 install status 与 path diff 各自维护一套真相源。
- `LifecycleTransaction` 不只记录 rows，还固定 `touchedPaths`、`backupPointers`、`status` 与 `diagnostics`，为 rollback 和 doctor 直接复用。
- preview builder 对不可安全删除的 `user-owned-overlay` 仅输出 warning diagnostic，避免把 overlay 误当成 generated artifact 删除。

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `pnpm test -- <file>` 在当前 Vitest 配置下会扩大为全量测试运行，而不是只运行目标测试文件；本次结果仍然全部通过。

## User Setup Required

无。

## Verification

- `pnpm test -- tests/contracts/managed-installation-state.test.ts tests/contracts/lifecycle-transaction.test.ts tests/application/build-transaction-preview.test.ts` - 通过（Vitest 实际执行全量测试，84/84 通过）。
- `pnpm typecheck` - 通过。

## Next Phase Readiness

- `04-02` 现在可以在这些 contract 之上实现 install / list installed。
- `04-03` 到 `04-05` 可以复用 preview builder，不必各自重新发明 diff 模型。

---
*Phase: 04-lifecycle*
*Completed: 2026-04-21*
