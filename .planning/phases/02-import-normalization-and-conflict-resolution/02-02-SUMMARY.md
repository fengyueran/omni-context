---
phase: 02-import-normalization-and-conflict-resolution
plan: "02"
subsystem: import-pipeline
tags: [typescript, local-import, capability-package, diagnostics, source-snapshot]
requires:
  - phase: 02-01
    provides: ImportReport、SourceSnapshot、segmented diagnostics 与 report validator 基线
  - phase: 02-06
    provides: SourceProvider、SourceRecognizer、SourceNormalizer 端口与 contract 回归测试基线
provides:
  - 本地目录到 SourceSnapshot 的 provider 与 sha256 指纹
  - manifest-first recognizer 与 unmapped/skipped 保留策略
  - 本地导入 use case、canonical package 规范化与 segmented ImportReport
affects: [phase-02-03, phase-02-04, phase-02-05, import-pipeline, local-import]
tech-stack:
  added: []
  patterns: [local-source-snapshot, manifest-first-recognition, segmented-import-report]
key-files:
  created:
    - src/import-pipeline/source-providers/local-source-provider.ts
    - src/application/use-cases/import-local-capability-package.ts
    - tests/import-pipeline/import-local-capability-package.test.ts
    - tests/fixtures/local-import/ecc-sample/AGENTS.md
    - tests/fixtures/local-import/ecc-sample/manifests/install-modules.json
    - tests/fixtures/local-import/ecc-sample/skills/react-patterns/SKILL.md
    - tests/fixtures/local-import/ecc-sample/unknown-notes.txt
  modified:
    - src/import-pipeline/recognizers/recognize-source-snapshot.ts
    - src/import-pipeline/normalizers/normalize-recognized-artifacts.ts
    - src/import-pipeline/diagnostics/build-import-report.ts
key-decisions:
  - "本地导入沿用 shared import-pipeline 端口，严格执行 local provider -> recognizer -> normalizer -> schema validation -> report builder。"
  - "recognizer 先消费显式 manifest，再回退到约定式 surface 识别，并把未识别与跳过项保留在显式 bucket。"
  - "normalizer 只负责 canonical package 与 recognition diagnostics，source/schema/conflicts 统一由 buildImportReport 组装。"
patterns-established:
  - "Pattern 1: 本地目录通过 sha256 指纹和 fetchedAt 固定为可复现 SourceSnapshot。"
  - "Pattern 2: 本地导入报告必须完整暴露 mapped、partial、unmapped、skipped 四个 recognition bucket。"
requirements-completed: [IMPT-01, IMPT-03, IMPT-04]
duration: 7min
completed: 2026-04-20
---

# Phase 2 Plan 02: 本地导入 vertical slice Summary

**本地目录现可被读取为带 sha256 指纹的 SourceSnapshot，经 manifest-first 识别与规范化后输出 canonical package 和四段式 ImportReport。**

## Performance

- **Duration:** 7 min
- **Started:** 2026-04-20T01:10:40Z
- **Completed:** 2026-04-20T01:17:40Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- 交付了 `loadLocalSourceSnapshot()`，可遍历本地目录、识别文本/二进制、生成 `sha256:` 形式的 `resolvedRef`，并保留 `fetchedAt` 与元信息。
- 交付了 manifest-first 的 `recognizeSourceSnapshot()`，按计划顺序识别本地 surface，同时显式保留 `unmapped` 与 `skipped`。
- 交付了 `importLocalCapabilityPackage()`，把本地快照串联到 canonical package、schema 校验与 segmented import report。

## Task Commits

Each task was committed atomically:

1. **Task 1 RED: 为本地 source provider / recognizer 增加失败测试** - `be72152` (test)
2. **Task 1 GREEN: 实现本地 source provider 与 manifest-first recognizer** - `7af234b` (feat)
3. **Task 2 RED: 为本地 import report/use case 增加失败测试** - `9fbe46d` (test)
4. **Task 2 GREEN: 实现本地导入 use case、规范化与 diagnostics 汇总** - `a6a0c9b` (feat)

**Plan metadata:** pending

## Files Created/Modified

- `src/import-pipeline/source-providers/local-source-provider.ts` - 把本地目录转成 `provider="local"` 的 `SourceSnapshot`。
- `src/import-pipeline/recognizers/recognize-source-snapshot.ts` - 按 manifest 优先顺序识别本地导入 surface，并保留 unmapped/skipped。
- `src/import-pipeline/normalizers/normalize-recognized-artifacts.ts` - 把识别结果转换为 canonical package 与 recognition diagnostics。
- `src/import-pipeline/diagnostics/build-import-report.ts` - 汇总 source、recognition、schema、conflicts 四段 diagnostics。
- `src/application/use-cases/import-local-capability-package.ts` - 串联 local import pipeline 并返回 `Promise<ImportReport>`。
- `tests/import-pipeline/import-local-capability-package.test.ts` - 覆盖本地 provider、recognizer、use case 与 schema diagnostics。
- `tests/fixtures/local-import/ecc-sample/*` - 提供本地导入样本与真实 unmapped fixture。

## Decisions Made

- 本地导入不直接生成 target-specific 工件，只输出 canonical package 与 diagnostics handoff，保持对 Phase 3/4 的边界清晰。
- manifest、instructions、skills、commands、config、cursor、mcp-configs 按显式优先顺序识别，避免纯目录 heuristics 漂移。
- schema 校验错误以 report segment 暴露，而不是在 use case 内抛弃或吞掉无效 package。

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- 本次续跑前 4 个 TDD 提交已经存在，因此未重复生成代码提交，只补做验证、summary 和状态同步。
- `pnpm lint` 仍因仓库内既有的格式/导入排序问题失败，主要涉及 `.planning/config.json` 与 02-04 相关文件，不属于 02-02 计划范围。
- `gsd-tools` 已推进 machine-readable 状态，但没有同步刷新 `STATE.md` / `ROADMAP.md` 的展示字段；本次已在文档提交前手工校正。

## User Setup Required

None - no external service configuration required.

## Verification

- `pnpm test -- tests/import-pipeline/import-local-capability-package.test.ts` - 通过；Vitest 运行 7 个测试文件、26 个测试，包含 `tests/import-pipeline/import-local-capability-package.test.ts` 5 个测试全部通过。
- `pnpm typecheck` - 通过。
- `pnpm audit --audit-level high` - 通过，未发现高危漏洞。
- `pnpm lint` - 未通过，仅剩既有格式/导入排序问题，未纳入本计划修复范围。

## Next Phase Readiness

- `02-03` 可直接复用本地 recognizer/normalizer 口径，实现 GitHub archive-first importer。
- `02-04` 可直接消费本计划产出的 `ImportReport` 事实，继续推进冲突检测与推荐动作。

---
*Phase: 02-import-normalization-and-conflict-resolution*
*Completed: 2026-04-20*

## Self-Check: PASSED

- FOUND: `.planning/phases/02-import-normalization-and-conflict-resolution/02-02-SUMMARY.md`
- FOUND: `be72152`
- FOUND: `7af234b`
- FOUND: `9fbe46d`
- FOUND: `a6a0c9b`
