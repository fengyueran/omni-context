---
phase: 02
slug: import-normalization-and-conflict-resolution
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-17
---

# Phase 02 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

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

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 0 | IMPT-01 | integration | `pnpm vitest run tests/import-pipeline/local-source-provider.test.ts -t "imports local directory"` | ❌ W0 | ⬜ pending |
| 02-01-02 | 01 | 0 | IMPT-02 | integration | `pnpm vitest run tests/import-pipeline/github-source-provider.test.ts -t "imports ecc github snapshot"` | ❌ W0 | ⬜ pending |
| 02-02-01 | 02 | 1 | IMPT-03 | unit/integration | `pnpm vitest run tests/import-pipeline/diagnostics-report.test.ts -t "emits mapped partial unmapped summary"` | ❌ W0 | ⬜ pending |
| 02-02-02 | 02 | 1 | IMPT-04 | unit | `pnpm vitest run tests/import-pipeline/schema-diagnostics.test.ts -t "reports instancePath"` | ❌ W0 | ⬜ pending |
| 02-03-01 | 03 | 1 | CNFL-01 | unit | `pnpm vitest run tests/resolution-engine/conflict-detector.test.ts -t "detects all conflict classes"` | ❌ W0 | ⬜ pending |
| 02-03-02 | 03 | 1 | CNFL-02 | unit | `pnpm vitest run tests/resolution-engine/interactive-resolution.test.ts -t "supports skip rename override"` | ❌ W0 | ⬜ pending |
| 02-03-03 | 03 | 1 | CNFL-04 | unit/integration | `pnpm vitest run tests/resolution-engine/effective-config-provenance.test.ts -t "explains selected source"` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `tests/import-pipeline/local-source-provider.test.ts` — stubs for IMPT-01
- [ ] `tests/import-pipeline/github-source-provider.test.ts` — stubs for IMPT-02
- [ ] `tests/import-pipeline/diagnostics-report.test.ts` — stubs for IMPT-03
- [ ] `tests/import-pipeline/schema-diagnostics.test.ts` — stubs for IMPT-04
- [ ] `tests/resolution-engine/conflict-detector.test.ts` — stubs for CNFL-01
- [ ] `tests/resolution-engine/interactive-resolution.test.ts` — stubs for CNFL-02
- [ ] `tests/resolution-engine/effective-config-provenance.test.ts` — stubs for CNFL-04
- [ ] `tests/fixtures/external/ecc/` — shared ECC snapshot or fixture builder
- [ ] `tests/fixtures/prompts/` — prompt abstraction fixtures for non-TTY resolution flow

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| 冲突决策提示文案是否清楚展示推荐动作、来源模块和最终生效名称 | CNFL-02, CNFL-04 | 需要人工检查 CLI 可读性与解释质量，自动化测试只能验证结构和字符串存在 | 运行冲突决策命令的 dry-run 场景，确认输出同时包含 conflict type、recommended action、source ref、final artifact id |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
