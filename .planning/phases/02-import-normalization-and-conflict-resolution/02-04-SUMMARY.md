---
phase: 02-import-normalization-and-conflict-resolution
plan: "04"
subsystem: resolution-engine
tags: [import-conflicts, decision-ledger, effective-config, semver]

requires:
  - phase: 01-capability-model-and-scope-baseline
    provides: canonical capability package、artifact、support status、effective config 与 lockfile contracts
  - phase: 02-import-normalization-and-conflict-resolution
    provides: ImportReport、ImportConflict 与 InteractiveResolutionDecision contracts
provides:
  - 中央 resolution-engine 四类冲突检测
  - skip / rename / override 决策 ledger
  - resolveImportConflicts 与 detectAndRecommendImportConflicts use case
  - 可解释 effective config 冲突说明
affects: [phase-02, phase-03, phase-04, cli-conflict-resolution]

tech-stack:
  added: []
  patterns:
    - 中央 detector + recommendation policy
    - alias-based rename ledger
    - conflict explanation effective config view

key-files:
  created:
    - src/resolution-engine/conflict-detectors/detect-name-conflicts.ts
    - src/resolution-engine/conflict-detectors/detect-path-conflicts.ts
    - src/resolution-engine/conflict-detectors/detect-version-conflicts.ts
    - src/resolution-engine/conflict-detectors/detect-target-support-conflicts.ts
    - src/resolution-engine/decision-policies/recommend-resolution-action.ts
    - src/resolution-engine/decision-ledger/apply-resolution-ledger.ts
    - src/resolution-engine/effective-config/build-conflict-explanations.ts
    - src/resolution-engine/index.ts
    - src/application/use-cases/resolve-import-conflicts.ts
    - tests/resolution-engine/resolve-import-conflicts.test.ts
  modified: []

key-decisions:
  - "冲突检测集中在 resolution-engine，importer 和 adapter 不承载冲突决策逻辑。"
  - "rename 使用 ledger 记录 originalArtifactId 与 finalArtifactId，不直接改写原始 artifact id。"
  - "detectAndRecommendImportConflicts 只基于 ImportReport 事实给出推荐，显式 override 仍由 resolveImportConflicts 的 userDecisions 应用。"

patterns-established:
  - "Detector 输出事实，recommendation policy 统一附加推荐动作。"
  - "Decision ledger 将 skip、rename、override 投影为可追踪记录，再生成 ResolutionDecision 与 EffectiveConfigView。"

requirements-completed: [CNFL-01, CNFL-02, CNFL-04]

duration: 8min
completed: 2026-04-17
---

# Phase 02 Plan 04: 中央冲突解析引擎 Summary

**安装前冲突检测、推荐动作、结构化决策 ledger 与 effective config 来源解释已经集中到 resolution-engine。**

## Performance

- **Duration:** 8min
- **Started:** 2026-04-17T09:55:53Z
- **Completed:** 2026-04-17T10:03:35Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments

- 实现 `name`、`path`、`version`、`target-support` 四类冲突 detector，并在写入 adapter 之前完成检测。
- 实现推荐策略：命名冲突推荐 `rename`，hard-fail 路径冲突推荐 `skip`，版本冲突默认推荐 `skip`，目标能力冲突推荐 `override`。
- 实现 `applyResolutionLedger`，为 `skip`、`rename`、`override` 保留可追踪 provenance。
- 实现 `resolveImportConflicts({ report, userDecisions })` 与 `detectAndRecommendImportConflicts(report)` 两个 use case 入口。
- 生成包含 `selectedSource`、`overriddenBy`、冲突类型、动作和原因的 effective config 解释视图。

## Task Commits

1. **Task 1 RED: 四类冲突检测测试** - `0cf54ed` (test)
2. **Task 1 GREEN: 四类 detector 与推荐策略** - `b798026` (feat)
3. **Task 2 RED: ledger 与 resolve use case 测试** - `0941b53` (test)
4. **Task 2 GREEN: decision ledger、解释视图与统一 use case** - `a3711e7` (feat)

**Plan metadata:** 本 SUMMARY、STATE 与 ROADMAP 更新将在最终 docs commit 中提交。

## Files Created/Modified

- `src/resolution-engine/conflict-detectors/detect-name-conflicts.ts` - 检测同一 target 下 final artifact id 碰撞。
- `src/resolution-engine/conflict-detectors/detect-path-conflicts.ts` - 检测同一路径 ownership claim，并升级为 `hard-fail`。
- `src/resolution-engine/conflict-detectors/detect-version-conflicts.ts` - 使用 `semver.intersects()` 判断依赖范围是否不相交。
- `src/resolution-engine/conflict-detectors/detect-target-support-conflicts.ts` - 检测同一 target 下 `unsupported` / `degraded` 与更高支持级别的竞争。
- `src/resolution-engine/decision-policies/recommend-resolution-action.ts` - 集中给冲突事实附加推荐动作。
- `src/resolution-engine/decision-ledger/apply-resolution-ledger.ts` - 应用 `skip`、`rename`、`override` 用户决策并生成 ledger 与 `ResolutionDecision`。
- `src/resolution-engine/effective-config/build-conflict-explanations.ts` - 从 ledger 生成最终来源说明。
- `src/resolution-engine/index.ts` - 保持 barrel-only 导出。
- `src/application/use-cases/resolve-import-conflicts.ts` - 暴露检测推荐与最终 resolve 两个 use case。
- `tests/resolution-engine/resolve-import-conflicts.test.ts` - 覆盖冲突检测、推荐、ledger、解释视图和非法 action 拒绝。

## Decisions Made

- `detectAndRecommendImportConflicts(report)` 只消费 `ImportReport` 事实，不推断用户尚未做出的选择。
- `rename` 通过 ledger 保留 `originalArtifactId` 与 `finalArtifactId`，避免污染原始 artifact identity。
- `resolveImportConflicts` 在进入 ledger 前使用现有 interactive resolution schema validator 拒绝非法 action。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 避免缺失 `semver` 类型声明阻断 typecheck**
- **Found during:** Task 2
- **Issue:** `semver` 当前依赖没有可用 TypeScript 声明，静态 import 会触发 `TS7016`。
- **Fix:** 在 detector 内使用 `createRequire` 并给 `intersects` 入口加最小结构类型，保留计划要求的 `semver.intersects()` 调用。
- **Files modified:** `src/resolution-engine/conflict-detectors/detect-version-conflicts.ts`
- **Verification:** `pnpm typecheck` 最终退出 0。
- **Committed in:** `a3711e7`

---

**Total deviations:** 1 auto-fixed (Rule 3)
**Impact on plan:** 该修复只解决类型检查阻塞，没有扩大功能范围。

## Issues Encountered

- 并行 Plan 02-02 曾短暂留下未完成 import-pipeline 文件，导致 `pnpm test -- tests/resolution-engine/resolve-import-conflicts.test.ts` 和 `pnpm typecheck` 出现本计划外失败；等待并行提交补齐后重新运行，两个命令均退出 0。

## Verification

- `pnpm vitest run tests/resolution-engine/resolve-import-conflicts.test.ts` - 1 file, 8 tests passed。
- `pnpm test -- tests/resolution-engine/resolve-import-conflicts.test.ts` - 7 files, 26 tests passed。
- `pnpm typecheck` - exited 0。

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 02-05 可以直接调用 `detectAndRecommendImportConflicts(report)` 构建 prompt 前 handoff。
- CLI 决策层可以把用户选择转换为 `InteractiveResolutionDecision[]`，再交给 `resolveImportConflicts` 渲染最终解释。
- Phase 3/4 可以复用 `ledger`、`selectedSource` 与 `overriddenBy` 做 diff、rollback 和 doctor 说明。

## Self-Check: PASSED

- 已确认 SUMMARY、use case、ledger、解释视图和测试文件存在。
- 已确认任务提交 `0cf54ed`、`b798026`、`0941b53`、`a3711e7` 存在。

---
*Phase: 02-import-normalization-and-conflict-resolution*
*Completed: 2026-04-17*
