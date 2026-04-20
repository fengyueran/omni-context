---
phase: 02-import-normalization-and-conflict-resolution
plan: "05"
subsystem: cli
tags: [typescript, cli, import-report, inquirer, diagnostics]
requires:
  - phase: 02-02
    provides: 本地导入 use case、四段式 ImportReport diagnostics 与 schema 校验输出
  - phase: 02-03
    provides: GitHub archive-first import use case 与 commit-pinned provenance
  - phase: 02-04
    provides: detectAndRecommendImportConflicts、resolveImportConflicts 与 effective config explanation
provides:
  - local import CLI entrypoint 与 report-file handoff
  - github import CLI entrypoint 与四段式 diagnostics formatter
  - resolve conflicts CLI、交互式 prompt 与最终来源说明输出
  - 中文导入与冲突决策操作文档
affects: [phase-03, phase-04, cli-surface, import-report-handoff, conflict-prompt]
tech-stack:
  added: []
  patterns:
    - stable segmented import report rendering
    - raw ImportReport json handoff
    - detect-before-prompt conflict resolution flow
key-files:
  created:
    - src/cli/format-import-report.ts
    - src/cli/prompt-for-conflict-resolution.ts
    - src/commands/resolve/conflicts.ts
    - docs/import-and-conflict-resolution.md
  modified:
    - src/commands/import/local.ts
    - src/commands/import/github.ts
    - src/commands/index.ts
    - tests/commands/import-and-resolve.test.ts
key-decisions:
  - "CLI 的 `--output` / `--input` handoff 直接复用原始 ImportReport JSON，不引入额外包裹层。"
  - "交互式冲突 prompt 固定为 skip、rename、override 三种动作，并把推荐动作放在首位。"
  - "resolve conflicts 必须先 detectAndRecommendImportConflicts(report)，再通过 resolveImportConflicts({ report, userDecisions }) 应用用户决策。"
patterns-established:
  - "Pattern 1: 命令处理函数返回结构化结果与 plain-text output，便于测试与未来 CLI runner 接线。"
  - "Pattern 2: 四段式导入报告固定为 Source、Recognition、Schema、Conflicts，并保持文本稳定。"
requirements-completed: [IMPT-01, IMPT-02, IMPT-03, IMPT-04, CNFL-02, CNFL-04]
duration: 9min
completed: 2026-04-20
---

# Phase 2 Plan 05: CLI 导入与冲突决策 Summary

**Phase 2 现已具备可执行的 local/github import 命令、可复用的 ImportReport handoff、交互式 conflict prompt 和最终来源说明输出。**

## Performance

- **Duration:** 9 min
- **Started:** 2026-04-20T01:38:17Z
- **Completed:** 2026-04-20T01:46:46Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- 交付了 `import local` 和 `import github` 命令处理函数，能够解析计划指定 flag、输出固定四段 diagnostics，并按需落盘原始 `ImportReport` JSON。
- 交付了 `resolve conflicts` 命令和 `@inquirer/prompts` 交互层，固定 `skip`、`rename`、`override` 三种动作，并保证 detect → prompt → apply 的单一路径。
- 补齐了中文操作文档，明确 report handoff、四段报告、三种冲突动作，以及 Phase 2 不做目标文件写入或安装。

## Task Commits

Each task was committed atomically:

1. **Task 1 RED: 为 import local/github 命令与 formatter 增加失败测试** - `2a11b3c` (test)
2. **Task 1 GREEN: 实现 import local/github 命令、四段式 formatter 与 report 输出** - `fe3cf46` (feat)
3. **Task 2 RED: 为 resolve conflicts 命令与 prompt 增加失败测试** - `fe83bf8` (test)
4. **Task 2 GREEN: 实现交互式冲突决策命令、prompt 与中文文档** - `9b24fd6` (feat)

**Plan metadata:** pending

## Files Created/Modified

- `src/cli/format-import-report.ts` - 统一渲染 `Source`、`Recognition`、`Schema`、`Conflicts` 四段稳定文本输出。
- `src/commands/import/local.ts` - 解析 `--path`、`--subpath`、`--output` 并调用本地导入 use case。
- `src/commands/import/github.ts` - 解析 `--repo`、`--ref`、`--subpath`、`--output` 并调用 GitHub 导入 use case。
- `src/cli/prompt-for-conflict-resolution.ts` - 基于 `@inquirer/prompts` 采集三种固定冲突动作与 rename 所需的 `finalArtifactId`。
- `src/commands/resolve/conflicts.ts` - 加载 `ImportReport` JSON、先检测推荐、再 prompt、最后调用统一 resolve use case，并输出最终来源说明。
- `src/commands/index.ts` - 继续保持 barrel-only 导出，汇总 Phase 2 命令入口。
- `tests/commands/import-and-resolve.test.ts` - 覆盖命令输出、report 持久化、prompt 排序、取消行为和 detect/prompt/resolve handoff。
- `docs/import-and-conflict-resolution.md` - 中文说明命令用法、report handoff、四段报告、冲突动作和阶段边界。

## Decisions Made

- 命令层保持为可测试的 handler，而不是在本计划内额外引入完整 CLI runner，便于后续 Phase 3/4 再挂接真实入口。
- `resolve conflicts` 在加载 JSON 后立即做 schema 校验，确保下游 prompt 和 resolve 都只消费合法 `ImportReport`。
- prompt 对冲突候选采用稳定的 preferred/secondary 选择规则，避免在交互层直接改写原始 report。

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `pnpm lint` 仍未全绿，但当前剩余报错均为仓库既有问题，不是本计划新增文件引入：`.planning/config.json`、`src/application/use-cases/resolve-import-conflicts.ts`、`src/domain/contracts/import-conflict.ts`、`src/domain/contracts/import-diagnostics.ts`、`tests/resolution-engine/resolve-import-conflicts.test.ts`、`src/resolution-engine/conflict-detectors/detect-name-conflicts.ts`、`src/resolution-engine/conflict-detectors/detect-target-support-conflicts.ts`、`src/resolution-engine/decision-ledger/apply-resolution-ledger.ts`。
- 命令级集成测试在接入 `resolve conflicts` 时暴露出 fixture 不满足 `ImportReport` schema 的问题，已通过修正测试夹具恢复验证链路。

## User Setup Required

None - no external service configuration required.

## Verification

- `pnpm test -- tests/commands/import-and-resolve.test.ts` - 通过，命令层 8 个测试全部通过。
- `pnpm typecheck` - 通过。
- `pnpm lint` - 未通过；仅剩仓库既有格式/导入排序问题，不属于 02-05 计划范围。

## Next Phase Readiness

- Phase 3 可以直接消费本计划的 CLI handoff 与最终来源说明，把 canonical report 与冲突决策连接到 target artifact planning。
- Phase 4 可以复用 `--output` / `--input` handoff 形式，把安装、dry-run、rollback 与 doctor 建立在同一条可诊断链路上。

---
*Phase: 02-import-normalization-and-conflict-resolution*
*Completed: 2026-04-20*

## Self-Check: PASSED

- FOUND: `.planning/phases/02-import-normalization-and-conflict-resolution/02-05-SUMMARY.md`
- FOUND: `2a11b3c`
- FOUND: `fe3cf46`
- FOUND: `fe83bf8`
- FOUND: `9b24fd6`
