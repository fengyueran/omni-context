# Omni Context Agent Guide

## 项目定位

Omni Context 是一个面向多 AI 编码工具的统一管理层，用来统一管理 `skills`、`agents`、`rules / instructions`、`MCP` 配置、安装更新、版本控制、模板仓库、命令封装与文档发现能力。

`v1` 聚焦：
- `Codex CLI`
- `Cursor`

`Claude Code` 在 `v1` 中仅预留扩展缝，不做完整适配。

## 当前阶段

- 当前阶段：`Phase 1`
- 阶段名称：`统一模块契约与作用域基线`
- 当前目标：先建立统一 manifest、lockfile 与作用域模型，作为后续解析与安装的单一真相源

## 核心价值

让一套可复用的 AI 工程能力能够在多个 AI 编码工具之间被统一安装、统一管理、统一更新，并在冲突出现时可控地解决。

## 技术方向

当前推荐技术路线：
- `Node.js 24.x LTS`
- `TypeScript`
- `pnpm`
- `oclif`
- `JSON Schema 2020-12 + Ajv`
- `SQLite`

内部 source-of-truth 以统一 schema 和可机器改写配置为核心，不以任何单一宿主工具的原生配置格式作为内部真相源。

## 架构约束

- 必须先建立 `canonical model`，再为不同工具渲染目标工件
- 冲突解析必须集中在中央解析层，不能散落在各适配器中
- 所有写入必须遵循 `plan -> diff -> apply`
- 必须保留 `dry-run`、`rollback`、`doctor`、`effective config` 能力
- 必须明确路径 ownership，禁止粗暴整文件覆盖用户已有配置

## 工作流要求

在修改代码或文档前，优先通过 GSD 工作流推进，保持 `.planning/` 与实现状态同步。

推荐入口：
- `$gsd-discuss-phase 1`
- `$gsd-plan-phase 1`
- `$gsd-execute-phase 1`
- `$gsd-quick`
- `$gsd-debug`

除非用户明确要求跳过，否则不要绕过 GSD 直接开始大规模实现。

## 文档索引

项目规划文档位于：
- `.planning/PROJECT.md`
- `.planning/config.json`
- `.planning/research/`
- `.planning/REQUIREMENTS.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`

在进入实现前，先读取上述文档，特别是当前阶段对应的 roadmap 和 requirements 映射。
