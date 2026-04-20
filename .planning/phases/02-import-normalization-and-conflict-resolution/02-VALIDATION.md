---
phase: 02
slug: import-normalization-and-conflict-resolution
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-17
---

# Phase 02 — Validation Strategy

> Per-phase validation contract aligned to the current 7-plan revision set, including the CLI gap-closure lane.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.2.4 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `pnpm test` |
| **Full suite command** | `pnpm test && pnpm typecheck && pnpm lint` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm test`
- **After every plan wave:** Run `pnpm test && pnpm typecheck && pnpm lint`
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Plan And Task Verification Map

| Task ID | Plan | Wave | Requirements | Test Type | Automated Command | Status |
|---------|------|------|--------------|-----------|-------------------|--------|
| 02-01-01 | 01 | 1 | IMPT-03, IMPT-04 | type/schema | `pnpm typecheck` | ⬜ pending |
| 02-01-02 | 01 | 1 | CNFL-01, CNFL-04 | type/schema | `pnpm typecheck` | ⬜ pending |
| 02-06-01 | 06 | 2 | IMPT-03, IMPT-04 | type/contracts | `pnpm typecheck` | ⬜ pending |
| 02-06-02 | 06 | 2 | IMPT-03, IMPT-04 | contract test | `pnpm test -- tests/contracts/import-report.test.ts && pnpm lint` | ⬜ pending |
| 02-04-01 | 04 | 3 | CNFL-01, CNFL-02 | unit/integration | `pnpm test -- tests/resolution-engine/resolve-import-conflicts.test.ts` | ⬜ pending |
| 02-04-02 | 04 | 3 | CNFL-02, CNFL-04 | unit/integration | `pnpm test -- tests/resolution-engine/resolve-import-conflicts.test.ts && pnpm typecheck` | ⬜ pending |
| 02-02-01 | 02 | 3 | IMPT-01, IMPT-03 | integration | `pnpm test -- tests/import-pipeline/import-local-capability-package.test.ts` | ⬜ pending |
| 02-02-02 | 02 | 3 | IMPT-01, IMPT-04 | integration/type | `pnpm test -- tests/import-pipeline/import-local-capability-package.test.ts && pnpm typecheck` | ⬜ pending |
| 02-03-01 | 03 | 4 | IMPT-02, IMPT-03 | integration | `pnpm test -- tests/import-pipeline/import-github-capability-package.test.ts` | ⬜ pending |
| 02-03-02 | 03 | 4 | IMPT-02, IMPT-03 | integration/type | `pnpm test -- tests/import-pipeline/import-github-capability-package.test.ts && pnpm typecheck` | ⬜ pending |
| 02-05-01 | 05 | 5 | IMPT-01, IMPT-02, IMPT-03, IMPT-04 | command integration | `pnpm test -- tests/commands/import-and-resolve.test.ts` | ⬜ pending |
| 02-05-02 | 05 | 5 | CNFL-02, CNFL-04 | command integration | `pnpm test -- tests/commands/import-and-resolve.test.ts && pnpm lint && pnpm typecheck` | ⬜ pending |
| 02-07-01 | 07 | 6 | IMPT-01, IMPT-02, IMPT-03 | cli runner / bin wiring | `pnpm test -- tests/commands/omni-context-cli.test.ts` | ⬜ pending |
| 02-07-02 | 07 | 6 | CNFL-02, CNFL-04 | cli smoke / typecheck | `pnpm test -- tests/commands/omni-context-cli.test.ts && pnpm typecheck` | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave Structure

| Wave | Plans | Validation Focus |
|------|-------|------------------|
| 1 | `02-01` | contracts, schema, validator surface |
| 2 | `02-06` | shared ports, dependency baseline, contract regression |
| 3 | `02-02`, `02-04` | local import, central conflict engine |
| 4 | `02-03` | GitHub import on top of shared local pipeline behavior |
| 5 | `02-05` | command handlers, report handoff, prompt flow |
| 6 | `02-07` | real bin exposure, top-level router, smoke verification |

Wave 0 不再存在。本阶段所有任务都已经具备明确的 `<automated>` 校验命令，因此 `wave_0_complete: true`。

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| 冲突决策提示文案是否清楚展示推荐动作、来源模块和最终生效名称 | CNFL-02, CNFL-04 | 需要人工检查 CLI 可读性与解释质量，自动化测试只能验证结构和字符串存在 | 运行冲突决策命令的 dry-run 场景，确认输出同时包含 conflict type、recommended action、source ref、final artifact id |
| `Recognition` 段是否同时展示 `mapped`、`partial`、`unmapped`、`skipped` 四类摘要 | IMPT-03 | 自动化测试可验证字段存在，但是否足够可读仍需人工确认 | 运行 `omni-context import local ...` 与 `omni-context import github ...`，确认四类计数都按固定名称展示，没有把 `skipped` 合并进其他桶 |
| 真实 GitHub runner 是否能输出固定四段报告并锁定 commit SHA | IMPT-02, IMPT-03 | 自动化 smoke 不接真实网络，仍需人工确认仓库 API 与 tarball 行为 | 运行 `pnpm exec omni-context import github --repo affaan-m/everything-claude-code --ref main`，确认 stdout 包含 `Source`、`Recognition`、`Schema`、`Conflicts` 且 `resolvedRef` 为 40 位 commit SHA |
| 真实交互 prompt 是否能完成 `skip`、`rename`、`override` 三种动作 | CNFL-02, CNFL-04 | 终端 prompt 取消与交互输入在自动化里只覆盖了 DI route，不覆盖真实 TTY | 先生成 report JSON，再运行 `pnpm exec omni-context resolve conflicts --input <report-file>`，分别验证取消、`rename`、`override` 三条路径 |

---

## Validation Sign-Off

- [ ] All tasks have explicit `<automated>` verify commands
- [ ] All 14 tasks in plans `02-01` through `02-07` map to an explicit automated command
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No Wave 0 placeholders remain
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
