---
phase: 02-import-normalization-and-conflict-resolution
plan: "07"
subsystem: cli
tags: [typescript, cli, vitest, import-report, bin]

requires:
  - phase: 02-05
    provides: Phase 2 import、github import 与 resolve handlers，以及四段式 report formatter
provides:
  - 真实 `omni-context` bin 入口与 package metadata
  - 顶层 argv router，对接 `import local`、`import github`、`resolve conflicts`
  - router DI 覆盖与真实 bin smoke tests
affects: [phase-2-verification, cli-entrypoint, import-local, import-github, conflict-resolution]

tech-stack:
  added: []
  patterns: [thin-cli-router, in-place-typescript-runtime-bridge, subprocess-smoke-tests]

key-files:
  created:
    - bin/omni-context.js
    - src/cli/run-omni-context.ts
    - tests/commands/omni-context-cli.test.ts
  modified:
    - package.json

key-decisions:
  - "02-07 继续沿用现有 handler 合同，只补一层薄 router，不在 Phase 2 内重写成 oclif class tree。"
  - "真实 bin 通过临时编译 TypeScript 到 `node_modules/.cache` 运行，避免为本阶段额外引入构建发布链路。"

patterns-established:
  - "顶层 CLI 只识别命令元组并转发剩余 flags，handler 契约保持不变。"
  - "未构建仓库下的 Node bin 可通过临时 emit + schema 复制获得可执行 surface，并用子进程 smoke test 固定。"

requirements-completed: [IMPT-01, IMPT-02, IMPT-03, CNFL-02, CNFL-04]

duration: 5min
completed: 2026-04-20
---

# Phase 02 Plan 07: CLI gap closure Summary

**真实 `omni-context` bin、薄顶层 router，以及覆盖本地导入与用法失败路径的 smoke tests**

## Performance

- **Duration:** 5 min
- **Started:** 2026-04-20T02:31:36Z
- **Completed:** 2026-04-20T02:36:46Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- 为 `package.json` 增加真实 `bin` 映射，并创建 `bin/omni-context.js` 可执行入口。
- 新增 `src/cli/run-omni-context.ts`，把 `import local`、`import github`、`resolve conflicts` 三个命令元组路由到既有 Phase 2 handlers。
- 新增 `tests/commands/omni-context-cli.test.ts`，同时覆盖 router DI 和真实 bin 子进程冒烟。

## Task Commits

1. **Task 1 RED: 新增真实 CLI router 覆盖测试** - `c81419d` (test)
2. **Task 1 GREEN: 新增真实可执行入口与顶层 argv router** - `d6470d6` (feat)
3. **Task 2 RED: 补齐 bin 与命令元组的 smoke tests** - `511af5e` (test)
4. **Task 2 GREEN: 修正真实 bin 运行时桥接** - `2600ab6` (fix)

## Files Created/Modified

- `package.json` - 暴露 `omni-context` bin metadata。
- `bin/omni-context.js` - 作为真实 CLI 入口，负责编译 TypeScript runtime 后调用 router。
- `src/cli/run-omni-context.ts` - 实现薄 router、usage 输出、依赖注入与稳定 exit code。
- `tests/commands/omni-context-cli.test.ts` - 覆盖 router DI、真实本地导入子进程和 usage 失败路径。

## Decisions Made

- 保持 `runImportLocalCommand`、`runImportGithubCommand`、`runResolveConflictsCommand` 现有合同不变；顶层 router 仅解析前两个位置参数并转发剩余 flags。
- 为了让未构建仓库中的 `node ./bin/omni-context.js ...` 可运行，bin 采用“临时 emit 到 `node_modules/.cache` + 复制 `schema/`”的运行时桥接，而不是为 Phase 2 引入新构建链路。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 修正真实 bin 的未构建运行时桥接**
- **Found during:** Task 2（补齐 bin 与命令元组的最小 smoke tests）
- **Issue:** 直接从 bin 调用 TypeScript 源时，Node 无法在系统临时目录中解析项目依赖与 `schema/` 相对路径，导致真实子进程 smoke test 失败。
- **Fix:** 把临时编译输出放到仓库内的 `node_modules/.cache`，保留 `src/` 层级并复制 `schema/` 目录，同时把 `writeStdout` 继续透传给既有 handlers。
- **Files modified:** `bin/omni-context.js`, `src/cli/run-omni-context.ts`
- **Verification:** `pnpm test -- tests/commands/omni-context-cli.test.ts` 通过；`pnpm typecheck` 通过。
- **Committed in:** `2600ab6`

---

**Total deviations:** 1 auto-fixed（Rule 3 blocking）
**Impact on plan:** 仅补足真实 bin 可执行所需的运行时桥接，没有扩大 Phase 2 的 CLI 架构范围。

## Issues Encountered

- 工作区存在既有未提交改动：`.planning/STATE.md` 与 `.planning/config.json`。本计划未覆盖这些文件，执行期间保持原样，直到最后状态同步步骤再按 GSD 工具更新。

## Known Stubs

无。本计划新增/修改文件未发现会阻断目标的 stub 或 placeholder。

## User Setup Required

无外部服务配置要求。

## Verification

- `pnpm test -- tests/commands/omni-context-cli.test.ts` - 通过，`10` 个测试文件、`47` 个测试全部通过。
- `pnpm typecheck` - 通过。
- `rg -n 'runOmniContextCli|runImportLocalCommand|runImportGithubCommand|runResolveConflictsCommand|import local|import github|resolve conflicts|/\*\*|node ./bin/omni-context.js import local|Source|Recognition|Schema|Conflicts' ...` - 通过，命中 package/bin/router/test 四类接受标准关键字。

## Next Phase Readiness

Phase 2 verifier 的唯一 gap 已被关闭：终端用户现在可以通过真实 `omni-context` 命令触发 local import、GitHub import 和冲突解决流程，后续只需要按验证报告执行 re-verification。

## Self-Check: PASSED

- `02-07-SUMMARY.md` 文件存在。
- 任务提交 `c81419d`、`d6470d6`、`511af5e`、`2600ab6` 均存在于 git 历史。

---
*Phase: 02-import-normalization-and-conflict-resolution*
*Completed: 2026-04-20*
