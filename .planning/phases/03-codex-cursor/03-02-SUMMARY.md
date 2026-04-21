---
phase: 03-codex-cursor
plan: "02"
subsystem: codex-cli-adapter
tags: [adapter, codex-cli, planning, support-report]
requires:
  - phase: 03-codex-cursor
    provides: target planning contracts, shared orchestration
provides:
  - codex-cli support mapping
  - codex-cli artifact planner
  - codex trust gate diagnostics
affects: [03-04, phase-04-lifecycle]
tech-stack:
  added: []
  patterns: [adapter-splitting, deterministic planning, native-passthrough]
key-files:
  created:
    - src/target-adapters/codex-cli/map-codex-support.ts
    - src/target-adapters/codex-cli/plan-codex-artifacts.ts
    - src/target-adapters/codex-cli/index.ts
    - tests/target-adapters/codex-cli/plan-codex-artifacts.test.ts
  modified:
    - src/domain/contracts/target-artifact-plan.ts
    - schema/target-artifact-plan.schema.json
key-decisions:
  - "Codex surface 固定为 `AGENTS.md`、`.codex/config.toml` 与 `.codex/skills/<slug>/SKILL.md`。"
  - "project-scoped `.codex/config.toml` 必须显式带上 `project-trust-required`，不能只输出路径。"
  - "unsupported artifact 仍进入 planning report，而不是在 adapter 层被过滤。"
patterns-established:
  - "Codex mapping -> planning 两层拆分：先给 support status，再给 final plan。"
  - "AGENTS passthrough 使用 `user-owned-overlay`，skills 使用 `generated-artifact + deleteOnUninstall`。"
requirements-completed: [ADPT-01, ADPT-03, CNFL-03, MODL-04]
completed: 2026-04-21
---

# Phase 3: Codex/Cursor 适配与工件规划 Summary

**`codex-cli` adapter 已能把 canonical artifact 稳定规划到 `AGENTS.md`、`.codex/config.toml` 与 skill bundle surface，并显式保留 trust gate / unsupported 解释。**

## Accomplishments

- 新增 `map-codex-support.ts`，把 `instruction`、`skill`、`mcp-server`、`template`、`command`、`agent` 映射到 Codex 原生 surface。
- 新增 `plan-codex-artifacts.ts`，把 mapping 结果转换为 inspectable `TargetArtifactPlan[]`，补齐 ownership 与 `deleteOnUninstall`。
- 扩展 planning reason codes 和 schema，使 `project-trust-required`、`no-portable-surface-for-agent` 等说明进入 contract 层。
- 补齐 Codex adapter 回归测试，覆盖 native passthrough、translated config、unsupported artifact 和 trust gate。

## Verification

- `pnpm test -- tests/target-adapters/codex-cli/plan-codex-artifacts.test.ts`
- `pnpm typecheck`

## Notes

- 本计划与 `03-03` 同属 Wave 2，在同一执行窗口内完成；后续 `03-04` 直接复用这里固定下来的 Codex planner 输出。

---
*Phase: 03-codex-cursor*
*Completed: 2026-04-21*
