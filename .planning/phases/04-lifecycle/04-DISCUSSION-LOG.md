# Phase 4: 安装、同步与可恢复生命周期 - Discussion Log

> **仅供审计追踪。** 下游 planning / research / execute agent 不应把本文件当作输入源。
> 实际锁定决策以 `04-CONTEXT.md` 为准。

**Date:** 2026-04-21T13:35:51+0800
**Phase:** 04-lifecycle
**Areas discussed:** 写入模型与安全门禁、受管状态与安装状态视图、回滚/修复/doctor 契约、命令面与作用域呈现

---

## 写入模型与安全门禁

| Option | Description | Selected |
|--------|-------------|----------|
| `plan -> diff -> apply` + 默认 dry-run / confirm | 先展示即将改动的目标路径、ownership 和 transaction 摘要，再执行真实写入，最符合用户信任与 Phase 4 边界 | ✓ |
| 直接 apply，必要时再用 `--dry-run` 查看 | 命令更短，但会把黑盒修改作为默认路径，违背研究里“先预览再执行”的原则 | |
| 每个宿主各自直接写盘，不经过统一 planning input | 实现看似更快，但会让 rollback、doctor 与 provenance 难以统一 | |

**User's choice:** `[auto] 选择推荐方案：plan -> diff -> apply + 默认 dry-run / confirm`
**Notes:** 直接延续 `.planning/research/SUMMARY.md` 和 `docs/target-artifact-planning.md` 已经固定的 lifecycle 方向。

---

## 受管状态与安装状态视图

| Option | Description | Selected |
|--------|-------------|----------|
| 中央 state-store + transaction log 统一记录已安装状态 | 能稳定回答 “装了什么、从哪来、当前状态如何”，也为 sync/update/rollback/doctor 提供统一基线 | ✓ |
| 只在运行时扫描宿主文件推断状态 | 不需要持久状态，但无法可靠区分用户手改、历史事务和 partial failure | |
| 每个命令各自维护自己的状态文件 | 短期拆分简单，但会让 install/sync/update/repair 之间出现状态漂移 | |

**User's choice:** `[auto] 选择推荐方案：中央 state-store + transaction log`
**Notes:** 这同时覆盖 `MODL-02` 与 Phase 4 roadmap 里对 rollback / doctor 的要求。

---

## 回滚 / 修复 / doctor 契约

| Option | Description | Selected |
|--------|-------------|----------|
| snapshot-backed rollback + ownership-scoped repair + read-only doctor | 回滚可解释、repair 不越权、doctor 输出可诊断原因，是最稳的可信路径 | ✓ |
| repair 允许覆盖所有发现的问题文件 | 恢复速度快，但会误伤 `user-owned-overlay` 与用户手改内容 | |
| doctor 只输出 pass/fail，不保留 explain 细节 | 实现更轻，但无法支撑 trust gate / degraded / drift 的排障需求 | |

**User's choice:** `[auto] 选择推荐方案：snapshot-backed rollback + ownership-scoped repair + read-only doctor`
**Notes:** Phase 3 已经把 `ownershipMode`、`reasonCode`、`deleteOnUninstall` 固定下来，Phase 4 应直接复用。

---

## 命令面与作用域呈现

| Option | Description | Selected |
|--------|-------------|----------|
| 显式 lifecycle verbs，并在执行前展示 scope / target / paths | `install`、`sync`、`update`、`rollback`、`repair`、`uninstall`、`doctor` 各自职责清晰，且不会把 home/project 作用域藏起来 | ✓ |
| 继续复用 `generate/report`，通过 flag 混入 apply 行为 | 表面上少命令，但 planning 与 lifecycle 边界会重新混淆 | |
| 默认自动同步所有 scope 和 target，不额外展示路径 | 交互最少，但对真实环境改动过于隐式，不符合用户信任要求 | |

**User's choice:** `[auto] 选择推荐方案：显式 lifecycle verbs，并在执行前展示 scope / target / paths`
**Notes:** 与当前 `run-omni-context.ts` 的薄 router 风格兼容，也更容易在后续计划里做可测试拆分。

---

## the agent's Discretion

- state-store 的底层载体与 schema 拆分
- diff/doctor 的文本与 JSON 双输出格式
- transaction id / snapshot id 的命名策略

## Deferred Ideas

- MCP 安全 merge、凭据保留与 secret overlay 收紧 —— Phase 5
- `Claude Code` 正式 lifecycle 支持 —— Phase 5
