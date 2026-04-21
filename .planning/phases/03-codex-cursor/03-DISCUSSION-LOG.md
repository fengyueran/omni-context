# Phase 3: Codex/Cursor 适配与工件规划 - Discussion Log

> **仅供审计追踪。** 下游 planning / research / execute agent 不应把本文件当作输入源。
> 实际锁定决策以 `03-CONTEXT.md` 为准。

**Date:** 2026-04-21
**Phase:** 03-codex-cursor
**Areas discussed:** 适配器边界、输出形态、支持报告、native passthrough 与降级策略

---

## 适配器边界

| Option | Description | Selected |
|--------|-------------|----------|
| 薄适配器 + 独立 render planner | adapter 只做宿主能力映射，renderer 只产出确定性规划结果，保持 canonical core 干净 | ✓ |
| 把宿主特有逻辑直接并入 `resolution-engine` | 复用现有解析层，但会让 target-specific 逻辑污染 central core | |
| 直接按宿主做两套端到端生成链路 | 开发初期更直观，但会破坏双宿主共享输入与可比性 | |

**User's choice:** `[auto] 选择推荐方案：薄适配器 + 独立 render planner`
**Notes:** 保持 Phase 1/2 的 target-agnostic 核心不被 Phase 3 反向耦合。

---

## 输出形态

| Option | Description | Selected |
|--------|-------------|----------|
| 只生成可检查的规划结果与报告 | 先让用户审阅工件、ownership 与 support，再把真实写入留给 Phase 4 | ✓ |
| Phase 3 同时生成并直接写入目标文件 | 前进更快，但会把 install/sync 生命周期提前混入当前阶段 | |
| 只输出抽象支持矩阵，不生成具体工件规划 | 实现成本低，但无法满足后续 diff/apply 的真实输入需求 | |

**User's choice:** `[auto] 选择推荐方案：只生成可检查的规划结果与报告`
**Notes:** 这与 roadmap 中“Phase 3 停止在适配与工件规划，Phase 4 再进入同步生命周期”的边界一致。

---

## 支持报告

| Option | Description | Selected |
|--------|-------------|----------|
| 按 `artifact x target` 输出显式 support report | 能解释每个 artifact 在 `Codex CLI` / `Cursor` 上的状态与原因，适合后续 diff 与诊断 | ✓ |
| 只按 target 输出汇总结论 | 结构简单，但无法满足 `CNFL-03` 与 `MODL-04` 的可解释要求 | |
| 仅在失败时输出告警 | 输出最少，但会丢失 translated/degraded 的关键上下文 | |

**User's choice:** `[auto] 选择推荐方案：按 \`artifact x target\` 输出显式 support report`
**Notes:** 需要把路径 ownership、artifact kind 与来源解释一起带入报告。

---

## Native Passthrough 与降级策略

| Option | Description | Selected |
|--------|-------------|----------|
| 能原生消费时优先 passthrough，不能完整映射时显式 degraded/unsupported | 保留宿主原生能力，同时避免静默丢弃或错误宣称“完全支持” | ✓ |
| 强制把所有 artifact 统一翻译成同一种内部目标格式 | 看似统一，但会丢掉宿主原生语义，也更容易误判支持边界 | |
| 无法完整映射时直接跳过 artifact | 开发简单，但不满足 provenance、support report 与用户信任要求 | |

**User's choice:** `[auto] 选择推荐方案：优先 passthrough，并显式 degraded/unsupported`
**Notes:** 进入 research / planning 时仍需按最新官方文档复核 `Codex CLI` 与 `Cursor` 的原生文件形态和 merge 语义。

---

## the agent's Discretion

- Phase 3 CLI 的最终命令命名
- planner output 的文件拆分方式
- support report 的默认排序和分组

## Deferred Ideas

- install / sync / rollback / doctor 生命周期命令 —— Phase 4
- `Claude Code` 正式适配 —— Phase 5

