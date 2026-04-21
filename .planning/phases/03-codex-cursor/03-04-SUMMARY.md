---
phase: 03-codex-cursor
plan: "04"
subsystem: cli-surface
tags: [cli, formatter, docs, planning-report]
requires:
  - phase: 03-codex-cursor
    provides: codex adapter, cursor adapter, target planning contracts
provides:
  - generate targets command
  - report support command
  - human-readable planning formatter
  - Phase 3 Chinese command docs
affects: [phase-04-lifecycle]
tech-stack:
  added: []
  patterns: [thin-router, command-handoff, deterministic-reporting]
key-files:
  created:
    - src/commands/generate/targets.ts
    - src/commands/report/support.ts
    - src/cli/format-target-plan-report.ts
    - tests/commands/generate-targets.test.ts
    - tests/commands/report-support.test.ts
  modified:
    - src/cli/run-omni-context.ts
    - src/commands/index.ts
    - tests/commands/omni-context-cli.test.ts
    - docs/target-artifact-planning.md
key-decisions:
  - "Phase 3 CLI 直接复用 Phase 2 `ImportReport` handoff，不提前引入 install/sync 语义。"
  - "`report support` 只消费 planning JSON，不读取真实宿主环境。"
  - "router 继续保持 tuple dispatcher，不把 planning 逻辑塞进 `run-omni-context.ts`。"
patterns-established:
  - "`generate targets` 负责 `report -> optional decisions -> planning report` 的整链路装配。"
  - "`report support` 固定按 `target -> supportStatus -> artifactId` 输出 deterministic report。"
requirements-completed: [ADPT-01, ADPT-02, ADPT-03, CNFL-03, MODL-04]
completed: 2026-04-21
---

# Phase 3: Codex/Cursor 适配与工件规划 Summary

**Phase 3 的双宿主 planning result 已经暴露为真实 CLI：用户现在可以生成 target planning JSON，并直接查看 support report。**

## Accomplishments

- 新增 `generate targets` 命令，支持 `--input`、`--decisions`、`--target`、`--output`，把 Phase 2 handoff 接到双宿主 planning。
- 新增 `report support` 命令和 `format-target-plan-report.ts`，可直接查看 `artifactId`、`target`、`supportStatus`、`reason`、`plannedPaths`、`ownershipMode`。
- 更新顶层 CLI router 与命令导出，保持 `run-omni-context.ts` 仍然是薄 tuple dispatcher。
- 扩展中文文档，明确 Phase 3 命令边界、四种 supportStatus 语义，以及“只做 planning、不写真实环境”的阶段限制。

## Verification

- `pnpm test -- tests/commands/generate-targets.test.ts tests/commands/report-support.test.ts tests/commands/omni-context-cli.test.ts`
- `pnpm typecheck`
- `pnpm lint`

## Notes

- `generate targets` 在没有 `--decisions` 时会基于 report 事实和当前默认配置生成 planning input；提供决策文件时则先走 `resolveImportConflicts`。

---
*Phase: 03-codex-cursor*
*Completed: 2026-04-21*
