---
phase: 02-import-normalization-and-conflict-resolution
plan: "03"
subsystem: import-pipeline
tags: [typescript, github-import, archive, diagnostics, source-snapshot]
requires:
  - phase: 02-02
    provides: 本地 source provider、manifest-first recognizer、normalizer 与 import report builder
  - phase: 02-06
    provides: shared import-pipeline ports、GitHub/local 统一 diagnostics vocabulary 与 Phase 2 依赖基线
provides:
  - GitHub source ref parser，支持 `owner/repo[#ref][:subpath]`
  - archive-first GitHub source provider，固定 `resolvedRef` 为 40 位 commit SHA
  - GitHub import use case，输出与本地导入一致的 segmented ImportReport
affects: [phase-02-05, import-pipeline, github-import, diagnostics]
tech-stack:
  added: []
  patterns: [archive-first-github-snapshot, commit-pinned-provenance, github-import-report]
key-files:
  created:
    - src/shared/github/parse-github-source-ref.ts
    - src/shared/archive/extract-tarball.ts
    - src/import-pipeline/source-providers/github-source-provider.ts
    - src/application/use-cases/import-github-capability-package.ts
    - tests/fixtures/github/everything-claude-code-api/repo.json
    - tests/fixtures/github/everything-claude-code-api/commit.json
    - tests/fixtures/github/everything-claude-code-api/archive-tree.json
  modified:
    - tests/import-pipeline/import-github-capability-package.test.ts
key-decisions:
  - "GitHub 导入先解析 ref 到 commit SHA，再下载 tarball 并复用本地快照 walker，避免走递归 Contents API。"
  - "`report.source.snapshot.ref` 保留用户输入，`report.source.snapshot.resolvedRef` 固定为可复现的 commit 锚点。"
  - "`everything-claude-code` 只作为录制 fixture 样本验证，不在 provider 或 use case 内写 repo 名特判。"
patterns-established:
  - "Pattern 1: GitHub provider 通过 archive snapshot 与 local provider 对齐 SourceSnapshot 结构。"
  - "Pattern 2: GitHub import report 与 local import report 共享 mapped/partial/unmapped/skipped 四段 recognition diagnostics。"
requirements-completed: [IMPT-02, IMPT-03]
duration: 8min
completed: 2026-04-20
---

# Phase 2 Plan 03: GitHub 导入 vertical slice Summary

**GitHub 仓库现可被解析为 commit-pinned archive snapshot，并经 shared import pipeline 输出带 provenance、recognition diagnostics 与 schema diagnostics 的 canonical import report。**

## Performance

- **Duration:** 8 min
- **Started:** 2026-04-20T01:24:00Z
- **Completed:** 2026-04-20T01:31:59Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- 交付了 `parseGithubSourceRef()`，统一解析 `owner/repo`、`owner/repo#ref` 与 `owner/repo#ref:subpath` 三种输入，并在缺省时落到 `HEAD`。
- 交付了 archive-first 的 `loadGithubSourceSnapshot()`，会把 GitHub ref 固定到 40 位 commit SHA，再下载 tarball、解压并生成与本地一致的 `SourceSnapshot`。
- 交付了 `importGithubCapabilityPackage()`，把 GitHub source 接入 Phase 2 既有 recognizer、normalizer、schema validation 与 report builder，输出 ECC-shaped 的 segmented diagnostics。

## Task Commits

Each task was committed atomically:

1. **Task 1 RED: 为 GitHub ref 解析与 archive-first provider 增加失败测试** - `4e8b01a` (test)
2. **Task 1 GREEN: 实现 GitHub parser、tarball extractor 与 archive-first provider** - `bef6986` (feat)
3. **Task 2 RED: 为 GitHub import use case 增加失败测试** - `c4569c3` (test)
4. **Task 2 GREEN: 实现 GitHub import use case** - `8885260` (feat)
5. **Task 2 REFACTOR: 清理 GitHub 导入文件格式与导入顺序** - `5865f9f` (refactor)

**Plan metadata:** pending

## Files Created/Modified

- `src/shared/github/parse-github-source-ref.ts` - 解析 GitHub source ref 并输出 owner/repo/ref/subpath。
- `src/shared/archive/extract-tarball.ts` - 负责 tarball 解压，供 GitHub provider 复用。
- `src/import-pipeline/source-providers/github-source-provider.ts` - 解析 ref、请求 GitHub API、下载 archive、生成 `provider="github"` 的 `SourceSnapshot`。
- `src/application/use-cases/import-github-capability-package.ts` - 串联 GitHub provider、recognizer、normalizer、schema validation 与 import report builder。
- `tests/import-pipeline/import-github-capability-package.test.ts` - 覆盖 parser、provider、GitHub import use case 与 ECC-shaped diagnostics。
- `tests/fixtures/github/everything-claude-code-api/*.json` - 录制 GitHub repo/commit/archive-tree fixture，驱动无网络回归测试。

## Decisions Made

- GitHub 导入沿用 local import 的 pipeline shape，不新增 GitHub-only report model，确保 Phase 2 handoff 结构一致。
- provider 复用本地 snapshot walker，而不是重复实现目录遍历与文本/二进制判定，减少两种 source 的行为漂移。
- 录制 fixture 仅模拟 GitHub API 响应和 archive 树，不依赖真实网络，也不在实现中对 `everything-claude-code` 做仓库名分支。

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] 修复 GitHub tarball extractor 的 ESM 导入类型错误**
- **Found during:** Task 2 GREEN 验证
- **Issue:** `pnpm typecheck` 报错 `tar` 没有 default export，导致新建的 `extract-tarball.ts` 不能通过编译。
- **Fix:** 将 `tar` 改为命名空间导入，并重新跑 GitHub import 测试与 `typecheck`。
- **Files modified:** `src/shared/archive/extract-tarball.ts`
- **Verification:** `pnpm test -- tests/import-pipeline/import-github-capability-package.test.ts` 通过；`pnpm typecheck` 通过。
- **Committed in:** `8885260`

**2. [Rule 3 - Blocking] 修复测试里 `Response` body 的 TypeScript 类型不兼容**
- **Found during:** Task 2 GREEN 验证
- **Issue:** GitHub fixture fetch helper 用 `Uint8Array`/`ArrayBuffer` 构造 `Response` 时触发类型错误，阻塞 `typecheck`。
- **Fix:** 将响应体归一化为 `Buffer`，保证 Node fetch typings 可接受。
- **Files modified:** `tests/import-pipeline/import-github-capability-package.test.ts`
- **Verification:** `pnpm test -- tests/import-pipeline/import-github-capability-package.test.ts` 通过；`pnpm typecheck` 通过。
- **Committed in:** `8885260`

**3. [Rule 1 - Bug] 清理本计划引入的 Biome 导入顺序与格式漂移**
- **Found during:** Plan-level verification
- **Issue:** 新增的 GitHub import 文件触发了本地 `lint` 的导入排序和格式检查，属于本计划引入的风格回归。
- **Fix:** 对 GitHub parser/provider/use case/test 运行 Biome safe fixes，消除本计划新增文件上的 lint 报错。
- **Files modified:** `src/application/use-cases/import-github-capability-package.ts`, `src/import-pipeline/source-providers/github-source-provider.ts`, `src/shared/github/parse-github-source-ref.ts`, `tests/import-pipeline/import-github-capability-package.test.ts`
- **Verification:** `pnpm test -- tests/import-pipeline/import-github-capability-package.test.ts` 通过；`pnpm typecheck` 通过；`pnpm lint` 仅剩仓库既有问题。
- **Committed in:** `5865f9f`

---

**Total deviations:** 3 auto-fixed（2 blocking, 1 bug）
**Impact on plan:** 所有偏差修复都用于恢复编译/验证链路或消除本计划引入的 lint 回归，没有扩大架构范围。

## Issues Encountered

- 并行 `git add` 触发了短暂的 `.git/index.lock` 争用，后续改回单进程串行暂存后恢复正常。
- `pnpm lint` 仍未全绿，但当前剩余报错都来自仓库既有文件：`.planning/config.json`、`src/domain/contracts/import-conflict.ts`、`src/application/use-cases/resolve-import-conflicts.ts`、`src/domain/contracts/import-diagnostics.ts`、`tests/resolution-engine/resolve-import-conflicts.test.ts`、`src/resolution-engine/conflict-detectors/detect-target-support-conflicts.ts`、`src/resolution-engine/conflict-detectors/detect-name-conflicts.ts`、`src/resolution-engine/decision-ledger/apply-resolution-ledger.ts`。

## Known Stubs

None - 本计划修改文件中未发现会阻断 GitHub 导入目标的 placeholder 或未接线 stub。

## User Setup Required

None - no external service configuration required.

## Verification

- `pnpm test -- tests/import-pipeline/import-github-capability-package.test.ts` - 通过，8 个测试文件、32 个测试，GitHub import 用例 6 个测试全部通过。
- `pnpm typecheck` - 通过。
- `pnpm audit --audit-level high` - 通过，未发现已知高危漏洞。
- `pnpm lint` - 未通过；仅剩仓库既有格式/导入排序问题，不属于 02-03 计划范围。

## Next Phase Readiness

- `02-05` 现在可以直接消费 GitHub import report，把 CLI handoff、formatter 与交互式 prompt 接到真实的 GitHub provenance/diagnostics 上。
- GitHub 与本地导入已经共享同一套 `ImportReport` 结构，为后续 CLI 输出和 conflict prompt 复用打平了输入边界。

---
*Phase: 02-import-normalization-and-conflict-resolution*
*Completed: 2026-04-20*

## Self-Check: PASSED

- FOUND: `.planning/phases/02-import-normalization-and-conflict-resolution/02-03-SUMMARY.md`
- FOUND: `4e8b01a`
- FOUND: `bef6986`
- FOUND: `c4569c3`
- FOUND: `8885260`
- FOUND: `5865f9f`
