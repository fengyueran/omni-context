---
phase: 03
slug: codex-cursor
status: ready
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-21
---

# Phase 03 — Validation Strategy

> Phase 3 的验证重点是 contract 稳定性、双宿主 adapter 映射正确性，以及 planning/report CLI 的可检查输出。

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `vitest` |
| **Config file** | `package.json` scripts + `tsconfig.json` |
| **Quick run command** | `pnpm test -- tests/contracts/target-artifact-plan.test.ts tests/target-adapters/codex-cli/plan-codex-artifacts.test.ts tests/target-adapters/cursor/plan-cursor-artifacts.test.ts tests/commands/generate-targets.test.ts` |
| **Full suite command** | `pnpm test && pnpm typecheck && pnpm lint` |
| **Estimated runtime** | ~30-60 seconds |

---

## Sampling Rate

- **After every task commit:** 运行对应计划的局部 Vitest 命令。
- **After every plan wave:** 运行 `pnpm test && pnpm typecheck`。
- **Before `$gsd-verify-work`:** 必须运行 `pnpm test && pnpm typecheck && pnpm lint`。
- **Max feedback latency:** 60 秒内得到 contract / adapter 回归结果。

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 03-01-01 | 01 | 1 | CNFL-03 | unit | `pnpm test -- tests/contracts/target-artifact-plan.test.ts` | ❌ W1 | ⬜ pending |
| 03-01-02 | 01 | 1 | MODL-04 | integration | `pnpm test -- tests/contracts/target-artifact-plan.test.ts tests/application/generate-target-plans.test.ts` | ❌ W1 | ⬜ pending |
| 03-02-01 | 02 | 2 | ADPT-01 | unit | `pnpm test -- tests/target-adapters/codex-cli/plan-codex-artifacts.test.ts` | ❌ W2 | ⬜ pending |
| 03-02-02 | 02 | 2 | ADPT-03 | unit | `pnpm test -- tests/target-adapters/codex-cli/plan-codex-artifacts.test.ts -t "native passthrough"` | ❌ W2 | ⬜ pending |
| 03-03-01 | 03 | 2 | ADPT-02 | unit | `pnpm test -- tests/target-adapters/cursor/plan-cursor-artifacts.test.ts` | ❌ W2 | ⬜ pending |
| 03-03-02 | 03 | 2 | ADPT-03 | unit | `pnpm test -- tests/target-adapters/cursor/plan-cursor-artifacts.test.ts -t "degraded"` | ❌ W2 | ⬜ pending |
| 03-04-01 | 04 | 3 | ADPT-01, ADPT-02 | integration | `pnpm test -- tests/commands/generate-targets.test.ts` | ❌ W3 | ⬜ pending |
| 03-04-02 | 04 | 3 | CNFL-03, MODL-04 | integration | `pnpm test -- tests/commands/generate-targets.test.ts tests/commands/report-support.test.ts` | ❌ W3 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Codex project-scoped `.codex/config.toml` 的 trust gate 说明正确 | ADPT-01, CNFL-03 | 官方行为依赖 Codex 当前 trust 状态，不适合在单元测试里伪造全部宿主环境 | 在一个 trusted 项目和一个 untrusted 项目分别检查 `report support` 输出，确认 `.codex/config.toml` 项带有正确说明 |
| Cursor 生成的 `.cursor/rules/*.mdc` 与 `.cursor/mcp.json` 符合当前官方 surface | ADPT-02, ADPT-03 | 需要真实 Cursor/editor/CLI 行为确认 | 用最小 fixture 生成 planning result，核对路径、格式和 root `AGENTS.md` root-only 限制说明 |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or existing infrastructure coverage
- [x] Sampling continuity: 不存在连续 3 个任务都没有自动验证
- [x] Wave 0 covers all missing references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending 2026-04-21
