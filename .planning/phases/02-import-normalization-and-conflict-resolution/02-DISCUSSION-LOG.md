# Phase 2: 导入、规范化与冲突决策 - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-17T14:32:14+0800
**Phase:** 02-import-normalization-and-conflict-resolution
**Areas discussed:** 导入源模型、规范化与诊断输出、冲突检测边界、交互式决策流程

---

## 导入源模型

| Option | Description | Selected |
|--------|-------------|----------|
| 分离式导入模型 | `ingest -> normalize` 两段拆分；本地和 GitHub 共享 source provider 抽象 | ✓ |
| 单体导入器 | 每种来源各自读取并直接产出最终内部对象 | |
| GitHub 优先特化 | 先为 `everything-claude-code` 做特例导入，再回头抽象通用模型 | |

**User's choice:** 按推荐，采用分离式导入模型。
**Notes:** 用户明确回复“按推荐”，因此固化推荐默认：先做 source-agnostic ingest/normalize 分层，不为 `everything-claude-code` 增加硬编码特例。

---

## 规范化与诊断输出

| Option | Description | Selected |
|--------|-------------|----------|
| 全量诊断报告 | 同时输出 provenance、已识别能力、未识别内容与 schema 校验结果 | ✓ |
| 最小成功输出 | 只展示导入成功的模块摘要，错误放到后续命令再看 | |
| 安装期再校验 | 规范化阶段只做 best-effort，安装前再统一抛出错误 | |

**User's choice:** 按推荐，采用全量诊断报告。
**Notes:** 推荐原因是导入阶段就是可解释性的第一触点，若延迟到安装阶段才暴露 schema 或未识别问题，会破坏 Phase 2 的目标边界。

---

## 冲突检测边界

| Option | Description | Selected |
|--------|-------------|----------|
| 中央冲突引擎 | 命名、路径、版本、目标能力冲突统一进入 `resolution-engine`，并区分 warning / hard-fail | ✓ |
| 分散式处理 | importer 只报局部冲突，adapter 再各自补充宿主侧冲突 | |
| 宽松覆盖 | 默认允许覆盖，只有明显写入失败时才报错 | |

**User's choice:** 按推荐，采用中央冲突引擎。
**Notes:** 这与前序研究和 Phase 1 约束一致，尤其要避免 adapter 私自决定冲突结果。

---

## 交互式决策流程

| Option | Description | Selected |
|--------|-------------|----------|
| 推荐式交互决策 | 默认提供 `skip` / `rename` / `override` 三类动作，并保留来源解释与最终 effective config | ✓ |
| 极简决策 | 只给 `overwrite` / `skip` 两个动作，减少交互成本 | |
| 全自动合并 | 系统自行决定最佳策略，只在失败时通知用户 | |

**User's choice:** 按推荐，采用推荐式交互决策。
**Notes:** 用户没有要求压缩交互或追求自动化，因此维持 `v1` 的可控与可解释优先级。

---

## the agent's Discretion

- 冲突交互在 CLI 中采用一步一问还是先汇总为 plan diff 再统一确认
- `rename` 的内部数据结构与 alias/namespace 的表达方式
- diagnostics report 的对象模型与 formatter 分层

## Deferred Ideas

- 增补 `vendor` 作为可选冲突策略
- 反向导入整个生态仓库并自动生成 portable module skeleton
- 在 Phase 2 里直接落地目标工具工件生成
