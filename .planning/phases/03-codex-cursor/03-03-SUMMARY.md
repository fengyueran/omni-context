---
phase: 03-codex-cursor
plan: "03"
subsystem: cursor-adapter
tags: [adapter, cursor, planning, degraded-support]
requires:
  - phase: 03-codex-cursor
    provides: target planning contracts, shared orchestration
provides:
  - cursor support mapping
  - cursor artifact planner
  - explicit degraded and unsupported diagnostics
affects: [03-04, phase-04-lifecycle]
tech-stack:
  added: []
  patterns: [adapter-splitting, deterministic planning, explicit-degraded]
key-files:
  created:
    - src/target-adapters/cursor/map-cursor-support.ts
    - src/target-adapters/cursor/plan-cursor-artifacts.ts
    - src/target-adapters/cursor/index.ts
    - tests/target-adapters/cursor/plan-cursor-artifacts.test.ts
  modified:
    - src/domain/contracts/target-artifact-plan.ts
    - schema/target-artifact-plan.schema.json
key-decisions:
  - "Cursor 默认 surface 固定为 `.cursor/rules/*.mdc` 与 `.cursor/mcp.json`。"
  - "root `AGENTS.md` 只允许 passthrough / overlay，并显式标注 `cursor-root-agents-is-unscoped`。"
  - "text-only skill 可以 degraded 到 Cursor rule；带 scripts/assets/agents 的 skill 必须 unsupported。"
patterns-established:
  - "Cursor mapping -> planning 两层拆分：规则面和 MCP 面分别处理。"
  - "degraded / unsupported 项和 supported 项一样进入 final planning report。"
requirements-completed: [ADPT-02, ADPT-03, CNFL-03, MODL-04]
completed: 2026-04-21
---

# Phase 3: Codex/Cursor 适配与工件规划 Summary

**`cursor` adapter 已能把 canonical artifact 规划到 `.cursor/rules/*.mdc`、`.cursor/mcp.json` 与 root `AGENTS.md`，并明确区分 translated、degraded 和 unsupported。**

## Accomplishments

- 新增 `map-cursor-support.ts`，固定 instruction、skill、mcp-server、template、command、agent 的 Cursor 支持策略。
- 新增 `plan-cursor-artifacts.ts`，输出带 ownership 与 `deleteOnUninstall` 的 inspectable planning result。
- 把 `cursor-rules-primary-surface`、`mcp-entry-rendered-into-json` 等 reason code 固定到 contract/schema。
- 补齐 Cursor adapter 回归测试，覆盖 root `AGENTS.md` passthrough、text-only skill degraded、non-portable skill unsupported 和 MCP 映射。

## Verification

- `pnpm test -- tests/target-adapters/cursor/plan-cursor-artifacts.test.ts`
- `pnpm typecheck`

## Notes

- 本计划显式禁止 `.cursorrules` 进入 Phase 3 规划输出，避免把已弃用 surface 重新带回主路径。

---
*Phase: 03-codex-cursor*
*Completed: 2026-04-21*
