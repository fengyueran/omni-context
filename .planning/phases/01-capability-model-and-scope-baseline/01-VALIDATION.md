---
phase: 01
slug: capability-model-and-scope-baseline
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-14
---

# Phase 01 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `pnpm test -- --runInBand` |
| **Full suite command** | `pnpm test` |
| **Estimated runtime** | ~20 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm test -- --runInBand`
- **After every plan wave:** Run `pnpm test`
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01 | 1 | MODL-01 | unit | `pnpm test -- tests/contracts/bootstrap.test.ts` | ❌ W0 | ⬜ pending |
| 01-01-02 | 01 | 1 | MODL-01 | unit | `pnpm test -- tests/contracts/bootstrap.test.ts` | ❌ W0 | ⬜ pending |
| 01-01-03 | 01 | 1 | MODL-01 | unit | `pnpm test -- tests/contracts/bootstrap.test.ts` | ❌ W0 | ⬜ pending |
| 01-02-01 | 02 | 2 | MODL-01 | unit | `pnpm test -- tests/contracts/capability-package.test.ts` | ❌ W0 | ⬜ pending |
| 01-02-02 | 02 | 2 | SCOPE-01 | unit | `pnpm test -- tests/contracts/capability-package.test.ts` | ❌ W0 | ⬜ pending |
| 01-02-03 | 02 | 2 | SCOPE-02 | unit | `pnpm test -- tests/contracts/capability-package.test.ts` | ❌ W0 | ⬜ pending |
| 01-03-01 | 03 | 3 | MODL-03 | unit | `pnpm test -- tests/contracts/resolved-lockfile.test.ts` | ❌ W0 | ⬜ pending |
| 01-03-02 | 03 | 3 | SCOPE-01 | unit | `pnpm test -- tests/contracts/effective-config-view.test.ts` | ❌ W0 | ⬜ pending |
| 01-03-03 | 03 | 3 | SCOPE-02 | unit | `pnpm test -- tests/contracts/effective-config-view.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `package.json` — install `vitest`, `typescript`, `@biomejs/biome`, `ajv`, `jsonc-parser`, `semver`
- [ ] `vitest.config.ts` — define test discovery for `tests/contracts/**/*.test.ts`
- [ ] `tests/contracts/bootstrap.test.ts` — baseline test proving Phase 1 test harness works
- [ ] `pnpm test` — executable from repo root without watch mode

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
