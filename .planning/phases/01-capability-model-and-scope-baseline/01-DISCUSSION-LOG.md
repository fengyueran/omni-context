# Phase 1: 统一模块契约与作用域基线 - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-14
**Phase:** 1-统一模块契约与作用域基线
**Areas discussed:** 模块形态, 作用域与优先级, lockfile 路线, 不完整映射行为

---

## 模块形态

| Option | Description | Selected |
|--------|-------------|----------|
| 能力包 | 一个模块代表完整能力单元，内部可包含 `skills / agents / rules / MCP / templates / commands` | |
| 工件包 | 一个模块只代表单一工件类型，例如单独的 `skill` 或 `rule` | |
| 混合模型 | 对外以能力包为主单位，内部允许拆成多个原子工件 | ✓ |

**User's choice:** 混合模型  
**Notes:** 建议被明确接受。对外主概念是能力包，内部 canonical model 解析为可分解工件图。

---

## 作用域与优先级

| Option | Description | Selected |
|--------|-------------|----------|
| 固定顺序 | 先按目标工具过滤，再 `global -> project` 叠加，最后由用户显式决策覆盖默认值 | ✓ |
| 全局优先 | `global` 比 `project` 更强，项目不能轻易覆盖 | |
| 每次交互决定 | 不做固定顺序，安装时每次都让用户选择 | |
| 其他 | 自定义优先级规则 | |

**User's choice:** 固定顺序  
**Notes:** 用户接受推荐方案，要求 effective config 可解释。

---

## lockfile 路线

| Option | Description | Selected |
|--------|-------------|----------|
| 严格可重复 | 同一份 manifest + lockfile 尽可能解析出完全一致结果 | ✓ |
| 半严格 | 默认锁定，但允许部分来源自动跟随小版本或提交 | |
| 宽松 | 每次重新解算，lockfile 仅作参考 | |

**User's choice:** 严格可重复  
**Notes:** 仅允许显式 `update` 刷新 lockfile，不接受隐式漂移。

---

## 不完整映射行为

| Option | Description | Selected |
|--------|-------------|----------|
| degraded with warning | 默认允许继续，但必须给出降级说明与告警 | ✓ |
| hard fail | 只要不能完整映射就拒绝安装 | |
| 每次都问用户 | 每次不兼容都交互决定 | |

**User's choice:** degraded with warning  
**Notes:** 同时补充了一条限制：如果失败会破坏一致性、安全边界或写入正确性，则必须升级为 `hard fail`。

---

## the agent's Discretion

- manifest 字段设计与 schema 分层
- lockfile 格式细节
- effective config 表达形式
- 降级与高风险失败的具体分类

## Deferred Ideas

- `Claude Code` 完整适配属于后续阶段，不纳入 Phase 1
- dashboard / Web UI 不属于 `v1`
